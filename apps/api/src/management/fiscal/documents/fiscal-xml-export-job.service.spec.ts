import { UnprocessableEntityException } from "@nestjs/common";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FiscalXmlExportJobService } from "./fiscal-xml-export-job.service";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

function exportRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "export-1",
    tenantId: TENANT,
    requestedByUserId: USER,
    context: "FISCAL_XML",
    format: "ZIP",
    status: "PENDING",
    filtersSnapshot: { from: "2026-11-01", to: "2026-11-30", environment: "PRODUCTION" },
    ...overrides,
  };
}

describe("FiscalXmlExportJobService", () => {
  const prisma = {
    exportJob: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
  const exporter = { build: vi.fn() };
  const jobs = { enqueue: vi.fn() };
  const notifications = { create: vi.fn() };
  const written: Array<{ key: string; content: Buffer }> = [];
  const storage = {
    write: vi.fn(async (input: { key: string; body: Readable }) => {
      const chunks: Buffer[] = [];
      for await (const chunk of input.body) chunks.push(Buffer.from(chunk));
      const content = Buffer.concat(chunks);
      written.push({ key: input.key, content });
      return { sizeBytes: content.length };
    }),
  };
  let service: FiscalXmlExportJobService;

  beforeEach(() => {
    vi.clearAllMocks();
    written.length = 0;
    prisma.exportJob.update.mockResolvedValue({});
    service = new FiscalXmlExportJobService(
      prisma as never,
      exporter as never,
      jobs as never,
      notifications as never,
      storage as never
    );
  });

  it("queues a background job and answers right away", async () => {
    prisma.exportJob.findFirst.mockResolvedValue(null);
    prisma.exportJob.create.mockResolvedValue(exportRow());
    jobs.enqueue.mockResolvedValue({ id: "job-1", targetId: "export-1" });

    const result = await service.request(TENANT, USER, { from: "2026-11-01", to: "2026-11-30" });

    expect(result).toEqual({ id: "export-1", status: "PENDING", created: true });
    expect(prisma.exportJob.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        context: "FISCAL_XML",
        format: "ZIP",
        filtersSnapshot: { from: "2026-11-01", to: "2026-11-30", environment: "PRODUCTION" },
      }),
    });
    expect(jobs.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ type: "FISCAL_XML_EXPORT", targetType: "ExportJob", targetId: "export-1" })
    );
    expect(prisma.exportJob.update).toHaveBeenCalledWith({ where: { id: "export-1" }, data: { backgroundJobId: "job-1" } });
    expect(exporter.build).not.toHaveBeenCalled();
  });

  it("reuses the export of the same period that is still running", async () => {
    prisma.exportJob.findFirst.mockResolvedValue(exportRow({ status: "PROCESSING" }));

    const result = await service.request(TENANT, USER, { from: "2026-11-01", to: "2026-11-30" });

    expect(result).toEqual({ id: "export-1", status: "PROCESSING", created: false });
    expect(prisma.exportJob.create).not.toHaveBeenCalled();
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });

  it("rejects an invalid period before queuing anything", async () => {
    await expect(service.request(TENANT, USER, { from: "2026-11-30", to: "2026-11-01" })).rejects.toBeInstanceOf(
      UnprocessableEntityException
    );
    expect(prisma.exportJob.create).not.toHaveBeenCalled();
  });

  it("stores the ZIP and notifies the user with the download link", async () => {
    prisma.exportJob.findUnique.mockResolvedValue(exportRow());
    exporter.build.mockResolvedValue({ fileName: "nfce-2026-11-01-a-2026-11-30.zip", content: Buffer.from("zip"), count: 553 });

    const count = await service.execute({ targetId: "export-1", attempts: 1, maxAttempts: 3 });

    expect(count).toEqual({ processedCount: 553 });
    expect(exporter.build).toHaveBeenCalledWith(TENANT, { from: "2026-11-01", to: "2026-11-30", environment: "PRODUCTION" });
    expect(written).toEqual([
      { key: `exports/${TENANT}/export-1/nfce-2026-11-01-a-2026-11-30.zip`, content: Buffer.from("zip") },
    ]);
    expect(prisma.exportJob.update).toHaveBeenLastCalledWith({
      where: { id: "export-1" },
      data: expect.objectContaining({
        status: "COMPLETED",
        fileName: "nfce-2026-11-01-a-2026-11-30.zip",
        fileMimeType: "application/zip",
        fileSizeBytes: 3,
        processedRows: 553,
      }),
    });
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserId: USER,
        type: "FISCAL_XML_EXPORT_COMPLETED",
        message: "553 notas de 01/11/2026 a 30/11/2026 em nfce-2026-11-01-a-2026-11-30.zip.",
        actionUrl: "/api/admin/exports/export-1/download",
        exportJobId: "export-1",
      })
    );
  });

  it("retries silently and notifies the failure only on the last attempt", async () => {
    prisma.exportJob.findUnique.mockResolvedValue(exportRow());
    exporter.build.mockRejectedValue(new Error("storage down"));

    await expect(service.execute({ targetId: "export-1", attempts: 1, maxAttempts: 3 })).rejects.toThrow("storage down");
    expect(prisma.exportJob.update).toHaveBeenLastCalledWith({
      where: { id: "export-1" },
      data: expect.objectContaining({ status: "PENDING" }),
    });
    expect(notifications.create).not.toHaveBeenCalled();

    exporter.build.mockRejectedValue(
      new UnprocessableEntityException({ code: "TOO_MANY_DOCUMENTS", message: "O periodo tem 6000 notas; exporte no maximo 5000 por vez" })
    );
    await expect(service.execute({ targetId: "export-1", attempts: 3, maxAttempts: 3 })).rejects.toBeDefined();
    expect(prisma.exportJob.update).toHaveBeenLastCalledWith({
      where: { id: "export-1" },
      data: expect.objectContaining({ status: "FAILED" }),
    });
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "FISCAL_XML_EXPORT_FAILED",
        message: "O periodo tem 6000 notas; exporte no maximo 5000 por vez. Periodo: 01/11/2026 a 30/11/2026.",
      })
    );
  });

  it("ignores exports already finished or of another context", async () => {
    prisma.exportJob.findUnique.mockResolvedValueOnce(exportRow({ status: "COMPLETED" }));
    prisma.exportJob.findUnique.mockResolvedValueOnce(exportRow({ context: "PAYABLES" }));

    await service.process("export-1");
    await service.process("export-1");

    expect(exporter.build).not.toHaveBeenCalled();
  });
});
