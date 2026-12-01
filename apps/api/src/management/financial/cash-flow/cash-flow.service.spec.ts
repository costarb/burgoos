import { CashMovementType, Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { CashFlowService } from "./cash-flow.service";

describe("CashFlowService", () => {
  it("debits payable payments from the selected financial account balance", async () => {
    const prismaMock = {
      financialAccount: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "account-1",
            name: "Caixa Local",
            paymentInstitution: "CAIXA_LOCAL",
            openingBalance: new Prisma.Decimal(1000),
            openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
          },
        ]),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      payable: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      payablePayment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "payment-1",
            financialAccountId: "account-1",
            amount: new Prisma.Decimal(250),
            paidAt: new Date("2026-06-06T00:00:00.000Z"),
            payable: { description: "Prestador de servico" },
            financialAccount: { name: "Caixa Local" },
          },
        ]),
      },
      cashMovement: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      financialAudit: {
        findMany: vi.fn(),
      },
    };

    const service = new CashFlowService(prismaMock as never);

    const position = await service.getPosition(
      "tenant-1",
      new Date("2026-06-06T23:59:59.999Z"),
      new Date("2026-06-30T23:59:59.999Z")
    );

    expect(position.currentBalance).toBe("750.00");
    expect(position.accounts).toEqual([
      {
        financialAccountId: "account-1",
        financialAccountName: "Caixa Local",
        balance: "750.00",
        unallocated: false,
      },
    ]);
    expect(position.ledger).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceType: "PAYABLE_PAYMENT",
          sourceId: "payment-1",
          financialAccountId: "account-1",
          financialAccountName: "Caixa Local",
          outflowAmount: "250.00",
          runningBalance: "750.00",
        }),
      ])
    );
  });

  it("groups cash statement by date and respects optional account filters", async () => {
    const prismaMock = {
      financialAccount: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            {
              id: "account-1",
              name: "Caixa Local",
              paymentInstitution: "CAIXA_LOCAL",
              openingBalance: new Prisma.Decimal(100),
              openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
            },
            {
              id: "account-2",
              name: "Dinheiro",
              paymentInstitution: "DINHEIRO",
              openingBalance: new Prisma.Decimal(0),
              openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
            },
          ])
          .mockResolvedValueOnce([
            {
              id: "account-1",
              name: "Caixa Local",
              paymentInstitution: "CAIXA_LOCAL",
              openingBalance: new Prisma.Decimal(100),
              openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
            },
          ])
          .mockResolvedValueOnce([
            {
              id: "account-1",
              name: "Caixa Local",
              paymentInstitution: "CAIXA_LOCAL",
              openingBalance: new Prisma.Decimal(100),
              openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
            },
            {
              id: "account-2",
              name: "Dinheiro",
              paymentInstitution: "DINHEIRO",
              openingBalance: new Prisma.Decimal(0),
              openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
            },
          ]),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      payable: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      payablePayment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      cashMovement: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "transfer-1",
            type: CashMovementType.TRANSFER,
            financialAccountId: "account-1",
            destinationAccountId: "account-2",
            amount: new Prisma.Decimal(30),
            occurredAt: new Date("2026-06-06T12:00:00.000Z"),
            description: "Transferencia para dinheiro",
            financialAccount: { name: "Caixa Local" },
            destinationAccount: { name: "Dinheiro" },
          },
        ]),
      },
      financialAudit: {
        findMany: vi.fn(),
      },
    };

    const service = new CashFlowService(prismaMock as never);
    const consolidated = await service.getStatement(
      "tenant-1",
      new Date("2026-06-05T00:00:00.000Z"),
      new Date("2026-06-06T23:59:59.999Z")
    );
    const accountStatement = await service.getStatement(
      "tenant-1",
      new Date("2026-06-05T00:00:00.000Z"),
      new Date("2026-06-06T23:59:59.999Z"),
      "account-1"
    );
    const selectedAccountsStatement = await service.getStatement(
      "tenant-1",
      new Date("2026-06-05T00:00:00.000Z"),
      new Date("2026-06-06T23:59:59.999Z"),
      ["account-1", "account-2", "account-1"]
    );

    expect(consolidated).toMatchObject({
      openingBalance: "100.00",
      totalCredit: "30.00",
      totalDebit: "30.00",
      netAmount: "0.00",
      closingBalance: "100.00",
    });
    expect(consolidated.days[0]).toMatchObject({
      date: "2026-06-06",
      creditAmount: "30.00",
      debitAmount: "30.00",
      runningBalance: "100.00",
    });
    expect(accountStatement).toMatchObject({
      financialAccountId: "account-1",
      openingBalance: "100.00",
      totalCredit: "0.00",
      totalDebit: "30.00",
      netAmount: "-30.00",
      closingBalance: "70.00",
    });
    expect(accountStatement.days[0].entries).toEqual([
      expect.objectContaining({
        entryType: "DEBIT",
        amount: "30.00",
        financialAccountId: "account-1",
      }),
    ]);
    expect(selectedAccountsStatement).toMatchObject({
      financialAccountId: null,
      financialAccountIds: ["account-1", "account-2"],
      totalCredit: "30.00",
      totalDebit: "30.00",
      netAmount: "0.00",
    });
    expect(prismaMock.financialAccount.findMany).toHaveBeenLastCalledWith({
      where: { tenantId: "tenant-1", id: { in: ["account-1", "account-2"] } },
      orderBy: { name: "asc" },
    });
  });

  it("preserves provider release dates that do not contain a time", async () => {
    const prismaMock = {
      financialAccount: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "account-pagbank",
            name: "PagBank",
            paymentInstitution: null,
            paymentInstitutionId: "institution-pagbank",
            openingBalance: new Prisma.Decimal(0),
            openingBalanceAt: new Date("2026-07-01T00:00:00.000Z"),
          },
        ]),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "order-pagbank",
            status: "DELIVERED",
            customerName: "Venda PagBank",
            total: new Prisma.Decimal(100),
            paymentInstitution: null,
            paymentInstitutionId: "institution-pagbank",
            paymentGrossAmount: new Prisma.Decimal(100),
            paymentNetAmount: new Prisma.Decimal(97),
            paymentReleaseExpectedAt: new Date("2026-07-21T00:00:00.000Z"),
            createdAt: new Date("2026-07-22T01:00:00.000Z"),
            deletedAt: null,
          },
        ]),
      },
      payable: { findMany: vi.fn().mockResolvedValue([]) },
      payablePayment: { findMany: vi.fn().mockResolvedValue([]) },
      cashMovement: { findMany: vi.fn().mockResolvedValue([]) },
      financialAudit: { findMany: vi.fn() },
    };

    const service = new CashFlowService(prismaMock as never);
    const statement = await service.getStatement(
      "tenant-1",
      new Date("2026-07-21T00:00:00.000Z"),
      new Date("2026-07-21T23:59:59.999Z")
    );

    expect(statement.days).toEqual([
      expect.objectContaining({
        date: "2026-07-21",
        creditAmount: "97.00",
      }),
    ]);
  });

  it("keeps open payables due today in the cash projection until they are paid", async () => {
    const prismaMock = {
      financialAccount: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "account-1",
            name: "Caixa Local",
            paymentInstitution: "CAIXA_LOCAL",
            openingBalance: new Prisma.Decimal(100),
            openingBalanceAt: new Date("2026-06-01T00:00:00.000Z"),
          },
        ]),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      payable: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "payable-1",
            description: "Compra de insumos",
            expectedAmount: new Prisma.Decimal(120),
            dueDate: new Date("2026-06-07T10:00:00.000Z"),
            category: { name: "Insumos" },
            supplier: null,
            payments: [],
          },
        ]),
      },
      payablePayment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      cashMovement: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      financialAudit: {
        findMany: vi.fn(),
      },
    };

    const service = new CashFlowService(prismaMock as never);

    const position = await service.getPosition(
      "tenant-1",
      new Date("2026-06-07T23:59:59.999Z"),
      new Date("2026-06-30T23:59:59.999Z")
    );

    expect(position.payableAmount).toBe("120.00");
    expect(position.projectedBalance).toBe("-20.00");
    expect(position.projection).toEqual([
      expect.objectContaining({
        sourceType: "PAYABLE",
        sourceId: "payable-1",
        occurredAt: "2026-06-07",
        outflowAmount: "120.00",
      }),
    ]);
    expect(position.timeline).toEqual([
      expect.objectContaining({
        date: "2026-06-07",
        outflowAmount: "120.00",
        netAmount: "-120.00",
      }),
    ]);
  });

  describe("bounded history (memory)", () => {
    const day = (offset: number, hour = 15) =>
      new Date(Date.UTC(2026, 7, 1 + offset, hour, 0, 0));
    const orders = Array.from({ length: 2500 }, (_, index) => ({
      id: `order-${String(index).padStart(5, "0")}`,
      status: "DELIVERED",
      customerName: `Cliente ${index}`,
      total: new Prisma.Decimal(30 + (index % 7)),
      paymentInstitution: index % 3 === 0 ? "CAIXA_LOCAL" : null,
      paymentInstitutionId: index % 3 === 0 ? null : index % 3 === 1 ? "inst-mp" : "inst-unknown",
      paymentGrossAmount: index % 2 ? new Prisma.Decimal(30 + (index % 7)) : null,
      paymentNetAmount: index % 4 === 1 ? new Prisma.Decimal(28.5) : null,
      // Some orders are released days later, a few with a provider date without time.
      paymentReleaseExpectedAt:
        index % 5 === 0 ? null : index % 11 === 0 ? new Date(Date.UTC(2026, 7, 1 + (index % 125))) : day(index % 125, 18),
      createdAt: day(index % 120, 12 + (index % 10)),
      deletedAt: null,
    }));
    const build = () => {
      const findOrders = vi.fn(async (args: { where: { id?: { gt: string } }; take: number }) => {
        const after = args.where.id?.gt;
        return orders.filter((order) => !after || order.id > after).slice(0, args.take);
      });
      const prismaMock = {
        financialAccount: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: "cash",
              name: "Caixa Local",
              paymentInstitution: "CAIXA_LOCAL",
              paymentInstitutionId: null,
              openingBalance: new Prisma.Decimal(500),
              openingBalanceAt: day(0, 3),
            },
            {
              id: "mp",
              name: "Mercado Pago",
              paymentInstitution: null,
              paymentInstitutionId: "inst-mp",
              openingBalance: new Prisma.Decimal(0),
              openingBalanceAt: day(0, 3),
            },
          ]),
        },
        order: { findMany: findOrders },
        payable: { findMany: vi.fn().mockResolvedValue([]) },
        payablePayment: {
          findMany: vi.fn().mockResolvedValue(
            Array.from({ length: 40 }, (_, index) => ({
              id: `payment-${index}`,
              financialAccountId: index % 2 ? "cash" : "mp",
              amount: new Prisma.Decimal(120 + index),
              paidAt: day(index * 3, 14),
              payable: { description: `Conta ${index}` },
              financialAccount: { name: index % 2 ? "Caixa Local" : "Mercado Pago" },
            }))
          ),
        },
        cashMovement: {
          findMany: vi.fn().mockResolvedValue(
            Array.from({ length: 20 }, (_, index) => ({
              id: `movement-${index}`,
              type: index % 3 === 0 ? CashMovementType.TRANSFER : index % 3 === 1 ? CashMovementType.MANUAL_INFLOW : CashMovementType.MANUAL_OUTFLOW,
              financialAccountId: "mp",
              destinationAccountId: index % 3 === 0 ? "cash" : null,
              amount: new Prisma.Decimal(75),
              occurredAt: day(index * 6, 20),
              description: `Movimento ${index}`,
              financialAccount: { name: "Mercado Pago" },
              destinationAccount: index % 3 === 0 ? { name: "Caixa Local" } : null,
            }))
          ),
        },
        financialAudit: { findMany: vi.fn() },
      };
      return { service: new CashFlowService(prismaMock as never), findOrders };
    };
    const asOf = new Date("2026-11-20T02:59:59.999Z"); // end of 19/11 in Sao Paulo
    const projectionEnd = new Date("2026-12-20T02:59:59.999Z");

    it("keeps balances and projection identical while listing only the recent events", async () => {
      const { service, findOrders } = build();
      const full = await service.getPosition("tenant", asOf, projectionEnd, [], { ledgerFrom: new Date("2000-01-01") });
      const bounded = await service.getPosition("tenant", asOf, projectionEnd);

      // Orders come in pages, never all at once.
      expect(findOrders.mock.calls.every(([args]) => args.take === 1000)).toBe(true);
      expect(bounded.currentBalance).toBe(full.currentBalance);
      expect(bounded.accounts).toEqual(full.accounts);
      expect(bounded.projection).toEqual(full.projection);
      expect(bounded.timeline).toEqual(full.timeline);
      expect(bounded.projectedBalance).toBe(full.projectedBalance);
      // Recent events are the same, with the same running balance.
      const fromKey = "2026-10-19";
      const recent = full.ledger.filter((entry) => entry.occurredAt >= fromKey);
      expect(bounded.ledger.filter((entry) => !entry.sourceId.startsWith("carried:"))).toEqual(recent);
      expect(bounded.ledger.length).toBeLessThan(full.ledger.length / 3);
      const carried = bounded.ledger.filter((entry) => entry.sourceId.startsWith("carried:"));
      expect(carried.every((entry) => entry.occurredAt === "2026-10-18")).toBe(true);
      expect(carried[0].description).toBe("Saldo anterior a 19/10/2026");
    });

    it("keeps statements identical, with the history before the period as opening balance", async () => {
      const { service } = build();
      const start = new Date("2026-10-01T03:00:00.000Z");
      const end = new Date("2026-10-31T02:59:59.999Z");
      const full = await service.getPosition("tenant", end, end, [], { ledgerFrom: new Date("2000-01-01") });
      const prior = full.ledger.filter((entry) => entry.occurredAt < "2026-10-01");
      const period = full.ledger.filter((entry) => entry.occurredAt >= "2026-10-01" && entry.occurredAt <= "2026-10-30");

      const statement = await service.getStatement("tenant", start, end);

      expect(statement.openingBalance).toBe(prior[prior.length - 1].runningBalance);
      expect(statement.closingBalance).toBe(period[period.length - 1].runningBalance);
      expect(statement.days.flatMap((bucket) => bucket.entries.map((entry) => entry.sourceId))).toEqual(
        period.map((entry) => entry.sourceId)
      );
    });

    it("sums per account only the events of the selected accounts", async () => {
      const { service } = build();
      const full = await service.getPosition("tenant", asOf, projectionEnd, ["mp"], { ledgerFrom: new Date("2000-01-01") });
      const bounded = await service.getPosition("tenant", asOf, projectionEnd, ["mp"]);
      expect(bounded.currentBalance).toBe(full.currentBalance);
      expect(bounded.accounts).toEqual(full.accounts);
    });
  });
});
