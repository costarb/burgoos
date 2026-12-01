import { Injectable, Logger, OnModuleInit, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { BackgroundJob, Prisma } from "@prisma/client";
import { Cron, CronExpression } from "@nestjs/schedule";

import { BackgroundJobRegistry } from "../../common/background-jobs/background-job.registry";
import { BackgroundJobService } from "../../common/background-jobs/background-job.service";
import { PrismaService } from "../../platform/database/prisma.service";
import { RuntimeRoleService } from "../../config/runtime-role.service";

interface RetentionBatchResult {
  deleted: number;
  redacted: number;
  hasMore: boolean;
}

/**
 * Marks a raw provider payload as redacted without touching the canonical amounts,
 * statuses or payment/installment rows derived from it at persistence time.
 */
const REDACTED_RAW_PAYLOAD = (now: Date): Prisma.InputJsonObject => ({
  redacted: true,
  redactedAt: now.toISOString(),
});
const NOT_YET_REDACTED: Prisma.JsonFilter = { path: ["redacted"], equals: true };

/** Rows per statement for the sales import compaction (spec 030). */
const SALES_IMPORT_BATCH = 2000;
/** Automatic runs without new sales are kept this long for diagnosis. */
const AUTOMATIC_RUN_RETENTION_DAYS = 2;
/** Raw provider payloads of sales movements are redacted after this many days. */
const RAW_PAYLOAD_RETENTION_DAYS = 30;
/** Finished automatic import jobs: their outcome is already on the integration and in the logs. */
const AUTO_IMPORT_JOB_RETENTION_DAYS = 2;
/** Other finished background jobs (fiscal emission, recovery, migrations). */
const BACKGROUND_JOB_RETENTION_DAYS = 90;

@Injectable()
export class SalesImportRetentionService implements OnModuleInit {
  private readonly logger = new Logger("SalesImportRetention");
  private totals = { compactedMovements: 0, deletedRuns: 0, redactedPayloads: 0, strippedRawCopies: 0, deletedJobs: 0 };
  private readonly batchSize: number;
  private readonly deadlineMs: number;
  private readonly ifoodRawPayloadRetentionDays: number;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly jobs?: BackgroundJobService,
    @Optional() private readonly registry?: BackgroundJobRegistry,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly runtimeRole?: RuntimeRoleService
  ) {
    this.batchSize = this.config?.get<number>("RETENTION_BATCH_SIZE") ?? 250;
    this.deadlineMs = this.config?.get<number>("RETENTION_DEADLINE_MS") ?? 5_000;
    this.ifoodRawPayloadRetentionDays =
      this.config?.get<number>("IFOOD_FINANCIAL_RAW_PAYLOAD_RETENTION_DAYS") ?? 180;
  }

  onModuleInit(): void {
    if (!this.consumerRoleEnabled()) return;
    if (!this.durableEnabled()) return;
    if (!this.jobs || !this.registry)
      throw new Error("Durable retention requires BackgroundJobsModule");
    this.registry.register({
      type: "RETENTION",
      policy: { leaseMs: 120_000, retryBaseDelayMs: 30_000, retryMaxDelayMs: 900_000 },
      execute: (job) => this.execute(job),
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async schedule(now = new Date()): Promise<number> {
    if (!this.consumerRoleEnabled()) return 0;
    if (!this.durableEnabled()) return this.purgeExpired(now);
    await this.enqueue(`scheduled:${now.toISOString().slice(0, 10)}`);
    return 0;
  }

  async execute(job: BackgroundJob): Promise<{ processedCount: number }> {
    const result = await this.runUntilDeadline(new Date());
    if (result.hasMore) await this.enqueue(`continuation:${job.id}`);
    return { processedCount: result.deleted + result.redacted };
  }

  async purgeExpired(now = new Date()): Promise<number> {
    return (await this.runUntilDeadline(now)).deleted;
  }

  private async runUntilDeadline(now: Date): Promise<RetentionBatchResult> {
    const startedAt = Date.now();
    const deadline = startedAt + this.deadlineMs;
    let deleted = 0;
    let redacted = 0;
    let hasMore = false;
    this.totals = { compactedMovements: 0, deletedRuns: 0, redactedPayloads: 0, strippedRawCopies: 0, deletedJobs: 0 };
    do {
      const batch = await this.purgeBatch(now);
      deleted += batch.deleted;
      redacted += batch.redacted;
      hasMore = batch.hasMore;
      if (!hasMore) break;
    } while (Date.now() < deadline);
    this.logger.log(
      JSON.stringify({
        event: "sales.retention.completed",
        ...this.totals,
        durationMs: Date.now() - startedAt,
        hasMore,
      })
    );
    return { deleted, redacted, hasMore };
  }

  /**
   * Sales import retention (spec 030), in batches by id so no long transaction blocks the automatic
   * import:
   * 1. duplicate movements of finished automatic runs (legacy cycles stored every sale of the day
   *    again; they were already reconciled when the run was confirmed);
   * 2. automatic runs without new sales older than 2 days (days and movements cascade);
   * 3. raw provider payloads older than 30 days (amounts, statuses and links are kept);
   * 4. the copy of the payload left inside `normalized_data` by older versions;
   * 5. finished background jobs: automatic import after 2 days, the others after 90 days.
   * Orders, sale identities and provider transaction states are never touched.
   */
  private async compactSalesImports(now: Date): Promise<{
    compactedMovements: number;
    deletedRuns: number;
    redactedPayloads: number;
    strippedRawCopies: number;
    deletedJobs: number;
    hasMore: boolean;
  }> {
    const limit = SALES_IMPORT_BATCH;
    const runCutoff = new Date(now.getTime() - AUTOMATIC_RUN_RETENTION_DAYS * 86_400_000);
    const payloadCutoff = new Date(now.getTime() - RAW_PAYLOAD_RETENTION_DAYS * 86_400_000);
    const compactedMovements = await this.prisma.$executeRaw`
      DELETE FROM external_sales_movements
      WHERE id IN (
        SELECT m.id FROM external_sales_movements m
        JOIN sales_import_runs r ON r.id = m.run_id
        WHERE m.status = 'DUPLICATE'
          AND r."trigger" = 'AUTOMATIC'
          AND r.status IN ('COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED')
        LIMIT ${limit}
      )`;
    const deletedRuns = await this.prisma.$executeRaw`
      DELETE FROM sales_import_runs
      WHERE id IN (
        SELECT id FROM sales_import_runs
        WHERE "trigger" = 'AUTOMATIC'
          AND status IN ('COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED')
          AND created_at < ${runCutoff}
          AND COALESCE(counts->>'new', '0') = '0'
        LIMIT ${limit}
      )`;
    const redactedPayloads = await this.prisma.$executeRaw`
      UPDATE external_sales_movements
      SET raw_payload = jsonb_build_object('redacted', true, 'redactedAt', ${now.toISOString()}::text)
      WHERE id IN (
        SELECT id FROM external_sales_movements
        WHERE created_at < ${payloadCutoff}
          AND NOT (raw_payload @> '{"redacted": true}'::jsonb)
        LIMIT ${limit}
      )`;
    // Rows written before the fix kept a second, never redacted copy of the payload inside the
    // normalized sale. iFood still needs it until the payload retention (its confirmation reads it).
    const strippedMovements = await this.prisma.$executeRaw`
      UPDATE external_sales_movements
      SET normalized_data = normalized_data - 'raw'
      WHERE id IN (
        SELECT id FROM external_sales_movements
        WHERE normalized_data ? 'raw'
          AND (provider <> 'IFOOD' OR created_at < ${payloadCutoff})
        LIMIT ${limit}
      )`;
    const strippedStates = await this.prisma.$executeRaw`
      UPDATE provider_transaction_states
      SET normalized_data = normalized_data - 'raw'
      WHERE id IN (
        SELECT id FROM provider_transaction_states WHERE normalized_data ? 'raw' LIMIT ${limit}
      )`;
    // Finished background jobs (attempts cascade). The automatic import alone adds ~1,440 per day.
    const autoImportJobCutoff = new Date(now.getTime() - AUTO_IMPORT_JOB_RETENTION_DAYS * 86_400_000);
    const jobCutoff = new Date(now.getTime() - BACKGROUND_JOB_RETENTION_DAYS * 86_400_000);
    const deletedJobs = await this.prisma.$executeRaw`
      DELETE FROM background_jobs
      WHERE id IN (
        SELECT id FROM background_jobs
        WHERE status IN ('SUCCEEDED', 'FAILED', 'CANCELLED')
          AND (
            (type = 'SALES_AUTO_IMPORT' AND updated_at < ${autoImportJobCutoff})
            OR updated_at < ${jobCutoff}
          )
        LIMIT ${limit}
      )`;
    return {
      compactedMovements,
      deletedRuns,
      redactedPayloads,
      strippedRawCopies: strippedMovements + strippedStates,
      deletedJobs,
      hasMore: [
        compactedMovements,
        deletedRuns,
        redactedPayloads,
        strippedMovements,
        strippedStates,
        deletedJobs,
      ].some((count) => count === limit),
    };
  }

  private async purgeBatch(now: Date): Promise<RetentionBatchResult> {
    const historicalCutoff = new Date(now.getTime() - 180 * 86_400_000);
    const oauthCutoff = new Date(now.getTime() - 24 * 60 * 60_000);
    const notificationCutoff = new Date(now.getTime() - 90 * 86_400_000);
    const runIds = await this.prisma.salesImportRun.findMany({
      where: {
        createdAt: { lt: historicalCutoff },
        status: { in: ["COMPLETED", "COMPLETED_WITH_ERRORS", "FAILED", "CANCELLED"] },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });
    const attemptIds = await this.prisma.oAuthAuthorizationAttempt.findMany({
      where: {
        expiresAt: { lt: oauthCutoff },
        status: { in: ["COMPLETED", "EXPIRED", "FAILED"] },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });
    const notificationIds = await this.prisma.providerNotification.findMany({
      where: {
        receivedAt: { lt: notificationCutoff },
        status: { in: ["PROCESSED", "IGNORED"] },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });
    const ifoodCutoff = new Date(now.getTime() - this.ifoodRawPayloadRetentionDays * 86_400_000);
    const ifoodSaleIds = await this.prisma.externalFinancialSale.findMany({
      where: {
        provider: "IFOOD",
        occurredAt: { lt: ifoodCutoff },
        NOT: { rawPayload: NOT_YET_REDACTED },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });
    const ifoodEventIds = await this.prisma.externalFinancialEvent.findMany({
      where: {
        integration: { provider: "IFOOD" },
        occurredAt: { lt: ifoodCutoff },
        NOT: { rawPayload: NOT_YET_REDACTED },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });
    const ifoodSettlementIds = await this.prisma.externalSettlement.findMany({
      where: {
        integration: { provider: "IFOOD" },
        lastSyncedAt: { lt: ifoodCutoff },
        NOT: { rawPayload: NOT_YET_REDACTED },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: this.batchSize,
    });

    const imports = await this.compactSalesImports(now);
    const [runs, attempts, notifications] = await Promise.all([
      this.deleteIds(this.prisma.salesImportRun, runIds),
      this.deleteIds(this.prisma.oAuthAuthorizationAttempt, attemptIds),
      this.deleteIds(this.prisma.providerNotification, notificationIds),
    ]);
    const [redactedSales, redactedEvents, redactedSettlements] = await Promise.all([
      this.redactRawPayloads(this.prisma.externalFinancialSale, ifoodSaleIds, now),
      this.redactRawPayloads(this.prisma.externalFinancialEvent, ifoodEventIds, now),
      this.redactRawPayloads(this.prisma.externalSettlement, ifoodSettlementIds, now),
    ]);
    this.totals.compactedMovements += imports.compactedMovements;
    this.totals.deletedRuns += imports.deletedRuns;
    this.totals.redactedPayloads += imports.redactedPayloads;
    this.totals.strippedRawCopies += imports.strippedRawCopies;
    this.totals.deletedJobs += imports.deletedJobs;
    return {
      deleted: runs + attempts + notifications + imports.compactedMovements + imports.deletedRuns,
      redacted: redactedSales + redactedEvents + redactedSettlements + imports.redactedPayloads,
      hasMore:
        imports.hasMore ||
        runIds.length === this.batchSize ||
        attemptIds.length === this.batchSize ||
        notificationIds.length === this.batchSize ||
        ifoodSaleIds.length === this.batchSize ||
        ifoodEventIds.length === this.batchSize ||
        ifoodSettlementIds.length === this.batchSize,
    };
  }

  private async deleteIds(
    delegate: {
      deleteMany(input: { where: { id: { in: string[] } } }): Promise<{ count: number }>;
    },
    records: Array<{ id: string }>
  ): Promise<number> {
    if (records.length === 0) return 0;
    return (await delegate.deleteMany({ where: { id: { in: records.map(({ id }) => id) } } }))
      .count;
  }

  /**
   * Overwrites `rawPayload` with a redaction marker for the given ids without touching any
   * other column, so canonical amounts, statuses, payments and installments stay intact.
   */
  private async redactRawPayloads(
    delegate: {
      updateMany(input: {
        where: { id: { in: string[] } };
        data: { rawPayload: Prisma.InputJsonObject };
      }): Promise<{ count: number }>;
    },
    records: Array<{ id: string }>,
    now: Date
  ): Promise<number> {
    if (records.length === 0) return 0;
    return (
      await delegate.updateMany({
        where: { id: { in: records.map(({ id }) => id) } },
        data: { rawPayload: REDACTED_RAW_PAYLOAD(now) },
      })
    ).count;
  }

  private async enqueue(dedupeKey: string): Promise<void> {
    if (!this.jobs) throw new Error("Background jobs are unavailable");
    await this.jobs.enqueue({
      type: "RETENTION",
      priority: "LOW",
      targetType: "SalesIntegrationRetention",
      targetId: "global",
      dedupeKey,
      payload: {},
    });
  }

  private durableEnabled(): boolean {
    return this.config?.get<string>("RETENTION_DURABLE_JOBS_ENABLED") === "true";
  }

  private consumerRoleEnabled(): boolean {
    return this.runtimeRole?.consumesBackgroundJobs ?? true;
  }
}
