import { Inject, Injectable, Logger, OnModuleInit, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetStorageProvider,
  BackgroundJob,
  ExportJobStatus,
  OperationalNotificationSeverity,
  Prisma,
} from "@prisma/client";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { BackgroundJobRegistry, RuntimeBackgroundJobHandler } from "../../../common/background-jobs/background-job.registry";
import { BackgroundJobService } from "../../../common/background-jobs/background-job.service";
import { exportKey } from "../../../common/storage/asset-keys";
import { ASSET_STORAGE, AssetStorage } from "../../../common/storage/asset-storage";
import { PrismaService } from "../../../platform/database/prisma.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { assertExportPeriod, FiscalXmlExportQuery, FiscalXmlExportService } from "./fiscal-xml-export.service";

const JOB_TYPE = "FISCAL_XML_EXPORT" as const;
const MAX_ZIP_BYTES = 512 * 1024 * 1024;
const ACTIVE = [ExportJobStatus.PENDING, ExportJobStatus.PROCESSING];

export interface FiscalXmlExportRequest {
  id: string;
  status: ExportJobStatus;
  /** False when an export of the same period was already running and is reused. */
  created: boolean;
}

/**
 * The accountant ZIP used to be built inside the HTTP request: with hundreds of notes the screen
 * waited with no feedback. Now the request only queues an export job; the background worker builds
 * the ZIP, stores it with the other exports (7 days) and notifies the user with the download link.
 */
@Injectable()
export class FiscalXmlExportJobService implements OnModuleInit, RuntimeBackgroundJobHandler {
  readonly type = JOB_TYPE;
  readonly policy = { leaseMs: 10 * 60_000, retryBaseDelayMs: 30_000, retryMaxDelayMs: 10 * 60_000 };
  private readonly logger = new Logger(FiscalXmlExportJobService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(FiscalXmlExportService) private readonly exporter: FiscalXmlExportService,
    @Inject(BackgroundJobService) private readonly jobs: BackgroundJobService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(ASSET_STORAGE) private readonly storage: AssetStorage,
    @Optional() @Inject(BackgroundJobRegistry) private readonly jobRegistry?: BackgroundJobRegistry,
    @Optional() @Inject(ConfigService) private readonly config?: ConfigService
  ) {}

  onModuleInit(): void {
    if (this.jobRegistry?.consumerEnabled) this.jobRegistry.register(this);
  }

  /** Idempotent per user and period: while the same export runs, it is returned instead of a new one. */
  async request(tenantId: string, userId: string, query: FiscalXmlExportQuery): Promise<FiscalXmlExportRequest> {
    assertExportPeriod(query);
    const filters = { from: query.from, to: query.to, environment: query.environment ?? "PRODUCTION" };
    const fingerprint = createHash("sha256")
      .update(`fiscal-xml:${tenantId}:${userId}:${filters.from}:${filters.to}:${filters.environment}`)
      .digest("hex");

    const active = await this.prisma.exportJob.findFirst({
      where: { tenantId, requestedByUserId: userId, fingerprint, status: { in: ACTIVE } },
      orderBy: { requestedAt: "desc" },
    });
    if (active) return { id: active.id, status: active.status, created: false };

    const exportJob = await this.prisma.exportJob.create({
      data: {
        tenantId,
        requestedByUserId: userId,
        context: "FISCAL_XML",
        format: "ZIP",
        filtersSnapshot: filters as Prisma.InputJsonObject,
        columnsSnapshot: Prisma.JsonNull,
        fingerprint,
      },
    });
    const backgroundJob = await this.jobs.enqueue({
      tenantId,
      type: JOB_TYPE,
      priority: "LOW",
      targetType: "ExportJob",
      targetId: exportJob.id,
      dedupeKey: `fiscal-xml-export:${fingerprint}`,
      maxAttempts: 3,
      payload: {},
    });
    if (backgroundJob.targetId !== exportJob.id) {
      // A concurrent request won the dedupe: keep only its export.
      await this.prisma.exportJob.delete({ where: { id: exportJob.id } });
      const existing = await this.prisma.exportJob.findUnique({ where: { id: backgroundJob.targetId } });
      return { id: backgroundJob.targetId, status: existing?.status ?? ExportJobStatus.PENDING, created: false };
    }
    await this.prisma.exportJob.update({ where: { id: exportJob.id }, data: { backgroundJobId: backgroundJob.id } });
    return { id: exportJob.id, status: exportJob.status, created: true };
  }

  async execute(job: Pick<BackgroundJob, "targetId" | "attempts" | "maxAttempts">): Promise<{ processedCount: number }> {
    const count = await this.process(job.targetId, job.attempts >= job.maxAttempts);
    return { processedCount: count };
  }

  /** Builds and stores the ZIP; the failure notification goes out only on the last attempt. */
  async process(exportId: string, lastAttempt = true): Promise<number> {
    const exportJob = await this.prisma.exportJob.findUnique({ where: { id: exportId } });
    if (!exportJob || exportJob.context !== "FISCAL_XML" || !ACTIVE.includes(exportJob.status as never)) return 0;
    const filters = exportJob.filtersSnapshot as unknown as FiscalXmlExportQuery;

    try {
      await this.prisma.exportJob.update({
        where: { id: exportJob.id },
        data: { status: ExportJobStatus.PROCESSING, startedAt: new Date(), errorMessage: null },
      });
      const file = await this.exporter.build(exportJob.tenantId, filters);
      const storageKey = exportKey(exportJob.tenantId, exportJob.id, file.fileName);
      const stored = await this.storage.write({
        key: storageKey,
        body: Readable.from([file.content]),
        contentType: "application/zip",
        maxBytes: MAX_ZIP_BYTES,
      });
      await this.prisma.exportJob.update({
        where: { id: exportJob.id },
        data: {
          status: ExportJobStatus.COMPLETED,
          completedAt: new Date(),
          fileName: file.fileName,
          fileMimeType: "application/zip",
          fileStorageKey: storageKey,
          fileSizeBytes: stored.sizeBytes,
          processedRows: file.count,
          totalRows: file.count,
          storageProvider:
            this.config?.get<string>("ASSET_STORAGE_PROVIDER") === "s3"
              ? AssetStorageProvider.OBJECT_STORAGE
              : AssetStorageProvider.LOCAL,
          expiresAt: new Date(Date.now() + 7 * 86_400_000),
        },
      });
      await this.notifications.create({
        tenantId: exportJob.tenantId,
        recipientUserId: exportJob.requestedByUserId,
        type: "FISCAL_XML_EXPORT_COMPLETED",
        severity: OperationalNotificationSeverity.SUCCESS,
        title: "XMLs das notas prontos",
        message: `${file.count} ${file.count === 1 ? "nota" : "notas"} de ${period(filters)} em ${file.fileName}.`,
        actionLabel: "Baixar ZIP",
        actionUrl: `/api/admin/exports/${exportJob.id}/download`,
        relatedEntityType: "export_job",
        relatedEntityId: exportJob.id,
        exportJobId: exportJob.id,
      });
      return file.count;
    } catch (error) {
      const message = errorMessage(error);
      await this.prisma.exportJob.update({
        where: { id: exportJob.id },
        data: {
          status: lastAttempt ? ExportJobStatus.FAILED : ExportJobStatus.PENDING,
          failedAt: lastAttempt ? new Date() : null,
          errorMessage: message,
        },
      });
      if (lastAttempt) {
        await this.notifications.create({
          tenantId: exportJob.tenantId,
          recipientUserId: exportJob.requestedByUserId,
          type: "FISCAL_XML_EXPORT_FAILED",
          severity: OperationalNotificationSeverity.ERROR,
          title: "Exportacao dos XMLs nao concluida",
          message: `${message.endsWith(".") ? message : `${message}.`} Periodo: ${period(filters)}.`,
          actionLabel: "Abrir notas",
          actionUrl: "/admin/fiscal?tab=notas",
          relatedEntityType: "export_job",
          relatedEntityId: exportJob.id,
          exportJobId: exportJob.id,
        });
      }
      this.logger.error(`Fiscal XML export ${exportJob.id} failed`, error instanceof Error ? error.stack : undefined);
      throw error;
    }
  }
}

function period(filters: FiscalXmlExportQuery): string {
  const format = (value: string) => value.split("-").reverse().join("/");
  return `${format(filters.from)} a ${format(filters.to)}`;
}

/** Business errors (too many notes, invalid period) reach the user; anything else stays generic. */
function errorMessage(error: unknown): string {
  const response = (error as { response?: { message?: unknown } } | null)?.response;
  return typeof response?.message === "string" ? response.message : "Nao foi possivel gerar o arquivo com os XMLs.";
}
