import { Injectable } from "@nestjs/common";
import { CashMovementType, OrderStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../../../platform/database/prisma.service";
import { toMoneyString } from "../money";
import { calculateRemainingAmount } from "../accounts-payable/payable-rules";
import { InstitutionAccountMap, mapOrderReceipts, OrderReceiptEntry } from "./order-receipt-source";

/** Realized events listed one by one in the position; older ones are summed per account. */
const LEDGER_DETAIL_DAYS = 31;
/** Orders read per query when building the position. */
const ORDER_PAGE_SIZE = 1000;

interface LedgerAccumulatorEntry {
  sourceType: "OPENING_BALANCE" | "ORDER_RECEIPT" | "PAYABLE_PAYMENT" | "CASH_MOVEMENT";
  sourceId: string;
  financialAccountId: string | null;
  financialAccountName: string;
  occurredAt: Date;
  description: string;
  inflowAmount: Prisma.Decimal;
  outflowAmount: Prisma.Decimal;
  realizationStatus: "REALIZED" | "PROJECTED";
}

interface ProjectionAccumulatorEntry {
  sourceType: "ORDER_RECEIPT" | "PAYABLE";
  sourceId: string;
  financialAccountId: string | null;
  financialAccountName: string;
  occurredAt: Date;
  description: string;
  inflowAmount: Prisma.Decimal;
  outflowAmount: Prisma.Decimal;
}

@Injectable()
export class CashFlowService {
  constructor(private readonly prisma: PrismaService) {}

  async getAuditHistory(tenantId: string, entityType: "cash_movement", entityId: string) {
    const records = await this.prisma.financialAudit.findMany({
      where: { tenantId, entityType, entityId },
      include: { actorUser: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    return records.map((record) => ({
      id: record.id,
      entityType: record.entityType,
      entityId: record.entityId,
      action: record.action,
      actorName: record.actorUser.name,
      actorEmail: record.actorUser.email,
      createdAt: record.createdAt.toISOString(),
    }));
  }

  /**
   * Balance up to `asOf` and projection up to `projectionEnd`.
   *
   * The balance needs every realized event since the store opened, but only the recent ones are
   * listed: events dated before `ledgerFrom` (default: 31 days before `asOf`) are summed into one
   * "saldo anterior" entry per account. Orders are read in pages and each page goes through the same
   * receipt rules (`mapOrderReceipts`), so the whole order history is never held in memory and no
   * business rule moves to the database.
   */
  async getPosition(
    tenantId: string,
    asOf: Date,
    projectionEnd: Date,
    financialAccountIds: string[] | string = [],
    options: { ledgerFrom?: Date } = {}
  ) {
    const requestedAccountIds = Array.isArray(financialAccountIds)
      ? financialAccountIds
      : [financialAccountIds];
    const selectedAccountIds = [...new Set(requestedAccountIds.filter(Boolean))];
    const hasAccountFilter = selectedAccountIds.length > 0;
    const ledgerFromKey = toDateOnly(
      options.ledgerFrom ?? new Date(asOf.getTime() - LEDGER_DETAIL_DAYS * 86_400_000)
    );
    const carried = new Map<string | null, Prisma.Decimal>();
    const carry = (accountId: string | null, amount: Prisma.Decimal) =>
      carried.set(accountId, (carried.get(accountId) ?? new Prisma.Decimal(0)).plus(amount));
    const accounts = await this.prisma.financialAccount.findMany({
      where: { tenantId, ...(hasAccountFilter ? { id: { in: selectedAccountIds } } : {}) },
      orderBy: { name: "asc" },
    });
    const accountMap = {
      byInstitutionId: new Map(
        accounts
          .filter((account) => account.paymentInstitutionId)
          .map((account) => [account.paymentInstitutionId!, account.id])
      ),
      byLegacyInstitution: new Map(
        accounts
          .filter((account) => account.paymentInstitution)
          .map((account) => [account.paymentInstitution!, account.id])
      ),
    };
    const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
    const [orderReceipts, payables, payments, movements] = await Promise.all([
      this.loadOrderReceipts(tenantId, asOf, projectionEnd, accountMap, (receipt) => {
        if (
          hasAccountFilter &&
          !(receipt.financialAccountId && selectedAccountIds.includes(receipt.financialAccountId))
        )
          return false;
        if (receipt.realizationStatus === "REALIZED" && toDateOnly(receipt.occurredAt) < ledgerFromKey) {
          carry(receipt.financialAccountId, receipt.amount);
          return false;
        }
        return true;
      }),
      this.prisma.payable.findMany({
        where: {
          tenantId,
          cancelledAt: null,
          dueDate: { lte: projectionEnd },
        },
        include: {
          category: { select: { name: true } },
          supplier: { select: { name: true } },
          payments: true,
        },
      }),
      this.prisma.payablePayment.findMany({
        where: {
          tenantId,
          reversedAt: null,
          paidAt: { lte: asOf },
          ...(hasAccountFilter ? { financialAccountId: { in: selectedAccountIds } } : {}),
        },
        include: {
          payable: { select: { description: true } },
          financialAccount: { select: { name: true } },
        },
      }),
      this.prisma.cashMovement.findMany({
        where: {
          tenantId,
          reversedAt: null,
          occurredAt: { lte: asOf },
          ...(hasAccountFilter
            ? {
                OR: [
                  { financialAccountId: { in: selectedAccountIds } },
                  { destinationAccountId: { in: selectedAccountIds } },
                ],
              }
            : {}),
        },
        include: {
          financialAccount: { select: { name: true } },
          destinationAccount: { select: { name: true } },
        },
      }),
    ]);

    const movementEntries = movementLedgerEntries(movements).filter(
      (entry) =>
        !hasAccountFilter ||
        (entry.financialAccountId !== null && selectedAccountIds.includes(entry.financialAccountId))
    );

    const realized = [
      ...accounts.map(
        (account): LedgerAccumulatorEntry => ({
          sourceType: "OPENING_BALANCE",
          sourceId: account.id,
          financialAccountId: account.id,
          financialAccountName: account.name,
          occurredAt: account.openingBalanceAt,
          description: `Saldo inicial ${account.name}`,
          inflowAmount: account.openingBalance,
          outflowAmount: new Prisma.Decimal(0),
          realizationStatus: "REALIZED",
        })
      ),
      ...orderReceipts
        .filter((receipt) => receipt.realizationStatus === "REALIZED")
        .map(
          (receipt): LedgerAccumulatorEntry => ({
            sourceType: "ORDER_RECEIPT",
            sourceId: receipt.sourceId,
            financialAccountId: receipt.financialAccountId,
            financialAccountName: accountNameFor(receipt.financialAccountId, accountNames),
            occurredAt: receipt.occurredAt,
            description: receipt.description,
            inflowAmount: receipt.amount,
            outflowAmount: new Prisma.Decimal(0),
            realizationStatus: "REALIZED",
          })
        ),
      ...payments.map(
        (payment): LedgerAccumulatorEntry => ({
          sourceType: "PAYABLE_PAYMENT",
          sourceId: payment.id,
          financialAccountId: payment.financialAccountId,
          financialAccountName: payment.financialAccount.name,
          occurredAt: payment.paidAt,
          description: `Pagamento ${payment.payable.description}`,
          inflowAmount: new Prisma.Decimal(0),
          outflowAmount: payment.amount,
          realizationStatus: "REALIZED",
        })
      ),
      ...movementEntries,
    ].filter((entry) => {
      if (entry.occurredAt > asOf) return false;
      if (toDateOnly(entry.occurredAt) >= ledgerFromKey) return true;
      carry(entry.financialAccountId, entry.inflowAmount.minus(entry.outflowAmount));
      return false;
    });
    const ledger = [
      ...carriedBalanceEntries(carried, ledgerFromKey, accountNames),
      ...realized,
    ].sort((left, right) => left.occurredAt.getTime() - right.occurredAt.getTime());

    const projection = [
      ...orderReceipts
        .filter((receipt) => receipt.realizationStatus === "PROJECTED")
        .map(
          (receipt): ProjectionAccumulatorEntry => ({
            sourceType: "ORDER_RECEIPT",
            sourceId: receipt.sourceId,
            financialAccountId: receipt.financialAccountId,
            financialAccountName: accountNameFor(receipt.financialAccountId, accountNames),
            occurredAt: receipt.occurredAt,
            description: receipt.description,
            inflowAmount: receipt.amount,
            outflowAmount: new Prisma.Decimal(0),
          })
        ),
      ...payables
        .map((payable): ProjectionAccumulatorEntry | null => {
          const paidAmount = payable.payments
            .filter((payment) => !payment.reversedAt)
            .reduce((total, payment) => total.plus(payment.amount), new Prisma.Decimal(0));
          const remainingAmount = calculateRemainingAmount(payable.expectedAmount, paidAmount);

          if (remainingAmount.isZero()) {
            return null;
          }

          const occurredAt = payable.dueDate <= asOf ? asOf : payable.dueDate;

          return {
            sourceType: "PAYABLE",
            sourceId: payable.id,
            financialAccountId: null,
            financialAccountName: "A definir",
            occurredAt,
            description: payable.supplier?.name
              ? `${payable.description} - ${payable.supplier.name}`
              : payable.description,
            inflowAmount: new Prisma.Decimal(0),
            outflowAmount: remainingAmount,
          };
        })
        .filter((entry): entry is ProjectionAccumulatorEntry => Boolean(entry)),
    ].sort((left, right) => left.occurredAt.getTime() - right.occurredAt.getTime());

    const currentBalance = ledger.reduce(
      (total, entry) => total.plus(entry.inflowAmount).minus(entry.outflowAmount),
      new Prisma.Decimal(0)
    );
    const receivableAmount = projection.reduce(
      (total, entry) => total.plus(entry.inflowAmount),
      new Prisma.Decimal(0)
    );
    const payableAmount = projection.reduce(
      (total, entry) => total.plus(entry.outflowAmount),
      new Prisma.Decimal(0)
    );
    const projectedBalance = currentBalance.plus(receivableAmount).minus(payableAmount);
    const projectedEntries = formatProjection(projection, currentBalance);

    return {
      asOf: toDateOnly(asOf),
      projectionEnd: toDateOnly(projectionEnd),
      currentBalance: toMoneyString(currentBalance),
      receivableAmount: toMoneyString(receivableAmount),
      payableAmount: toMoneyString(payableAmount),
      projectedBalance: toMoneyString(projectedBalance),
      negativeBalanceDetected: projectedEntries.some((entry) =>
        new Prisma.Decimal(entry.projectedBalance).lessThan(0)
      ),
      accounts: formatAccountBalances(accounts, ledger),
      ledger: formatLedger(ledger),
      projection: projectedEntries,
      timeline: formatTimeline(projection),
    };
  }

  /**
   * Delivered orders mapped to receipts by `mapOrderReceipts`, read in pages so the whole history is
   * never loaded at once. `keep` decides, per receipt, whether it is returned (it may sum the
   * receipt into a carried balance instead).
   */
  private async loadOrderReceipts(
    tenantId: string,
    asOf: Date,
    projectionEnd: Date,
    accountMap: InstitutionAccountMap,
    keep: (receipt: OrderReceiptEntry) => boolean
  ): Promise<OrderReceiptEntry[]> {
    const kept: OrderReceiptEntry[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.order.findMany({
        where: {
          tenantId,
          status: OrderStatus.DELIVERED,
          deletedAt: null,
          OR: [
            { paymentReleaseExpectedAt: null },
            { paymentReleaseExpectedAt: { lte: projectionEnd } },
          ],
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        select: {
          id: true,
          status: true,
          customerName: true,
          total: true,
          paymentInstitution: true,
          paymentInstitutionId: true,
          paymentGrossAmount: true,
          paymentNetAmount: true,
          paymentReleaseExpectedAt: true,
          createdAt: true,
          deletedAt: true,
        },
        orderBy: { id: "asc" },
        take: ORDER_PAGE_SIZE,
      });
      for (const receipt of mapOrderReceipts(page, accountMap, asOf)) {
        if (keep(receipt)) kept.push(receipt);
      }
      if (page.length < ORDER_PAGE_SIZE) return kept;
      cursor = page[page.length - 1].id;
    }
  }

  async getStatement(
    tenantId: string,
    start: Date,
    end: Date,
    financialAccountIds: string[] | string = []
  ) {
    const selectedAccountIds = [
      ...new Set(
        (Array.isArray(financialAccountIds) ? financialAccountIds : [financialAccountIds]).filter(
          Boolean
        )
      ),
    ];
    // Everything before the period only matters as the opening balance.
    const position = await this.getPosition(tenantId, end, end, selectedAccountIds, {
      ledgerFrom: start,
    });
    const startKey = toDateOnly(start);
    const endKey = toDateOnly(end);
    const priorEntries = position.ledger.filter((entry) => entry.occurredAt < startKey);
    const periodEntries = position.ledger.filter(
      (entry) => entry.occurredAt >= startKey && entry.occurredAt <= endKey
    );
    const openingBalance = priorEntries[priorEntries.length - 1]?.runningBalance ?? "0.00";

    return formatStatement({
      start: startKey,
      end: endKey,
      financialAccountId: selectedAccountIds.length === 1 ? selectedAccountIds[0] : null,
      financialAccountIds: selectedAccountIds,
      openingBalance: new Prisma.Decimal(openingBalance),
      entries: periodEntries,
    });
  }
}

type FormattedLedgerEntry = ReturnType<typeof formatLedger>[number];

function movementLedgerEntries(
  movements: Array<
    Prisma.CashMovementGetPayload<{
      include: {
        financialAccount: { select: { name: true } };
        destinationAccount: { select: { name: true } };
      };
    }>
  >
): LedgerAccumulatorEntry[] {
  return movements.flatMap((movement) => {
    if (movement.type === CashMovementType.TRANSFER) {
      return [
        {
          sourceType: "CASH_MOVEMENT" as const,
          sourceId: `${movement.id}:out`,
          financialAccountId: movement.financialAccountId,
          financialAccountName: movement.financialAccount.name,
          occurredAt: movement.occurredAt,
          description: movement.description,
          inflowAmount: new Prisma.Decimal(0),
          outflowAmount: movement.amount,
          realizationStatus: "REALIZED" as const,
        },
        {
          sourceType: "CASH_MOVEMENT" as const,
          sourceId: `${movement.id}:in`,
          financialAccountId: movement.destinationAccountId,
          financialAccountName: movement.destinationAccount?.name ?? "Conta destino",
          occurredAt: movement.occurredAt,
          description: movement.description,
          inflowAmount: movement.amount,
          outflowAmount: new Prisma.Decimal(0),
          realizationStatus: "REALIZED" as const,
        },
      ];
    }

    const isInflow =
      movement.type === CashMovementType.MANUAL_INFLOW ||
      movement.type === CashMovementType.ADJUSTMENT;

    return [
      {
        sourceType: "CASH_MOVEMENT" as const,
        sourceId: movement.id,
        financialAccountId: movement.financialAccountId,
        financialAccountName: movement.financialAccount.name,
        occurredAt: movement.occurredAt,
        description: movement.description,
        inflowAmount: isInflow ? movement.amount : new Prisma.Decimal(0),
        outflowAmount: isInflow ? new Prisma.Decimal(0) : movement.amount,
        realizationStatus: "REALIZED" as const,
      },
    ];
  });
}

function formatLedger(entries: LedgerAccumulatorEntry[]) {
  let runningBalance = new Prisma.Decimal(0);

  return entries.map((entry) => {
    runningBalance = runningBalance.plus(entry.inflowAmount).minus(entry.outflowAmount);

    return {
      sourceType: entry.sourceType,
      sourceId: entry.sourceId,
      financialAccountId: entry.financialAccountId,
      financialAccountName: entry.financialAccountName,
      occurredAt: toDateOnly(entry.occurredAt),
      description: entry.description,
      inflowAmount: toMoneyString(entry.inflowAmount),
      outflowAmount: toMoneyString(entry.outflowAmount),
      runningBalance: toMoneyString(runningBalance),
      realizationStatus: entry.realizationStatus,
    };
  });
}

function formatStatement({
  start,
  end,
  financialAccountId,
  financialAccountIds,
  openingBalance,
  entries,
}: {
  start: string;
  end: string;
  financialAccountId: string | null;
  financialAccountIds: string[];
  openingBalance: Prisma.Decimal;
  entries: FormattedLedgerEntry[];
}) {
  const buckets = new Map<
    string,
    {
      creditAmount: Prisma.Decimal;
      debitAmount: Prisma.Decimal;
      entries: Array<FormattedLedgerEntry & { entryType: "CREDIT" | "DEBIT"; amount: string }>;
    }
  >();
  let totalCredit = new Prisma.Decimal(0);
  let totalDebit = new Prisma.Decimal(0);
  let runningBalance = openingBalance;

  entries.forEach((entry) => {
    const creditAmount = new Prisma.Decimal(entry.inflowAmount);
    const debitAmount = new Prisma.Decimal(entry.outflowAmount);
    const entryType = creditAmount.greaterThan(0) ? "CREDIT" : "DEBIT";
    const amount = entryType === "CREDIT" ? creditAmount : debitAmount;
    const bucket = buckets.get(entry.occurredAt) ?? {
      creditAmount: new Prisma.Decimal(0),
      debitAmount: new Prisma.Decimal(0),
      entries: [],
    };

    bucket.creditAmount = bucket.creditAmount.plus(creditAmount);
    bucket.debitAmount = bucket.debitAmount.plus(debitAmount);
    bucket.entries.push({ ...entry, entryType, amount: toMoneyString(amount) });
    buckets.set(entry.occurredAt, bucket);

    totalCredit = totalCredit.plus(creditAmount);
    totalDebit = totalDebit.plus(debitAmount);
  });

  const days = [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, bucket]) => {
      const netAmount = bucket.creditAmount.minus(bucket.debitAmount);
      runningBalance = runningBalance.plus(netAmount);

      return {
        date,
        creditAmount: toMoneyString(bucket.creditAmount),
        debitAmount: toMoneyString(bucket.debitAmount),
        netAmount: toMoneyString(netAmount),
        runningBalance: toMoneyString(runningBalance),
        entries: bucket.entries,
      };
    });

  const netAmount = totalCredit.minus(totalDebit);

  return {
    start,
    end,
    financialAccountId,
    financialAccountIds,
    openingBalance: toMoneyString(openingBalance),
    closingBalance: toMoneyString(openingBalance.plus(netAmount)),
    totalCredit: toMoneyString(totalCredit),
    totalDebit: toMoneyString(totalDebit),
    netAmount: toMoneyString(netAmount),
    days,
  };
}

function formatProjection(entries: ProjectionAccumulatorEntry[], currentBalance: Prisma.Decimal) {
  let projectedBalance = currentBalance;

  return entries.map((entry) => {
    projectedBalance = projectedBalance.plus(entry.inflowAmount).minus(entry.outflowAmount);

    return {
      sourceType: entry.sourceType,
      sourceId: entry.sourceId,
      financialAccountId: entry.financialAccountId,
      financialAccountName: entry.financialAccountName,
      occurredAt: toDateOnly(entry.occurredAt),
      description: entry.description,
      inflowAmount: toMoneyString(entry.inflowAmount),
      outflowAmount: toMoneyString(entry.outflowAmount),
      projectedBalance: toMoneyString(projectedBalance),
    };
  });
}

function formatTimeline(entries: ProjectionAccumulatorEntry[]) {
  const buckets = new Map<
    string,
    { inflowAmount: Prisma.Decimal; outflowAmount: Prisma.Decimal }
  >();

  entries.forEach((entry) => {
    const date = toDateOnly(entry.occurredAt);
    const bucket = buckets.get(date) ?? {
      inflowAmount: new Prisma.Decimal(0),
      outflowAmount: new Prisma.Decimal(0),
    };
    bucket.inflowAmount = bucket.inflowAmount.plus(entry.inflowAmount);
    bucket.outflowAmount = bucket.outflowAmount.plus(entry.outflowAmount);
    buckets.set(date, bucket);
  });

  return [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, bucket]) => ({
      date,
      inflowAmount: toMoneyString(bucket.inflowAmount),
      outflowAmount: toMoneyString(bucket.outflowAmount),
      netAmount: toMoneyString(bucket.inflowAmount.minus(bucket.outflowAmount)),
    }));
}

function formatAccountBalances(
  accounts: { id: string; name: string }[],
  entries: LedgerAccumulatorEntry[]
) {
  const accountBalances = new Map<string | null, Prisma.Decimal>();

  entries.forEach((entry) => {
    const current = accountBalances.get(entry.financialAccountId) ?? new Prisma.Decimal(0);
    accountBalances.set(
      entry.financialAccountId,
      current.plus(entry.inflowAmount).minus(entry.outflowAmount)
    );
  });

  const balances: Array<{
    financialAccountId: string | null;
    financialAccountName: string;
    balance: string;
    unallocated: boolean;
  }> = accounts.map((account) => ({
    financialAccountId: account.id,
    financialAccountName: account.name,
    balance: toMoneyString(accountBalances.get(account.id) ?? new Prisma.Decimal(0)),
    unallocated: false,
  }));

  const unallocated = accountBalances.get(null);
  if (unallocated && !unallocated.isZero()) {
    balances.push({
      financialAccountId: null,
      financialAccountName: "Nao alocado",
      balance: toMoneyString(unallocated),
      unallocated: true,
    });
  }

  return balances;
}

/**
 * One entry per account with the sum of the realized events before `fromKey` (opening balance
 * included). It is dated just before that day, so it sorts first and statements see it as prior.
 */
function carriedBalanceEntries(
  carried: Map<string | null, Prisma.Decimal>,
  fromKey: string,
  accountNames: Map<string, string>
): LedgerAccumulatorEntry[] {
  const occurredAt = new Date(Date.parse(`${fromKey}T00:00:00.000Z`) - 1);
  const [year, month, day] = fromKey.split("-");
  return [...carried.entries()]
    .filter(([, amount]) => !amount.isZero())
    .map(([accountId, amount]) => ({
      sourceType: "OPENING_BALANCE" as const,
      sourceId: `carried:${accountId ?? "unallocated"}`,
      financialAccountId: accountId,
      financialAccountName: accountNameFor(accountId, accountNames),
      occurredAt,
      description: `Saldo anterior a ${day}/${month}/${year}`,
      inflowAmount: amount.isNegative() ? new Prisma.Decimal(0) : amount,
      outflowAmount: amount.isNegative() ? amount.negated() : new Prisma.Decimal(0),
      realizationStatus: "REALIZED" as const,
    }));
}

function accountNameFor(accountId: string | null, accountNames: Map<string, string>): string {
  if (!accountId) {
    return "Nao alocado";
  }

  return accountNames.get(accountId) ?? "Conta financeira";
}

/** Created once: building an Intl formatter per call is slow and allocates native memory. */
const BUSINESS_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDateOnly(value: Date): string {
  const isProviderDateWithoutTime =
    value.getUTCHours() === 0 &&
    value.getUTCMinutes() === 0 &&
    value.getUTCSeconds() === 0 &&
    value.getUTCMilliseconds() === 0;

  if (isProviderDateWithoutTime) {
    return value.toISOString().slice(0, 10);
  }

  return BUSINESS_DATE_FORMAT.format(value);
}
