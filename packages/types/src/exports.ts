export type ExportContext = "PAYABLES" | "MANAGEMENT_REPORT" | "FISCAL_XML";

export type ExportFormat = "CSV" | "PDF" | "XLSX" | "ZIP";

export type ExportJobStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "EXPIRED";

export interface ExportJobRequest<
  TFilters extends Record<string, unknown> = Record<string, unknown>,
> {
  context: ExportContext;
  format: ExportFormat;
  filters: TFilters;
  columns?: string[];
}

export interface ExportJob {
  id: string;
  context: ExportContext;
  format: ExportFormat;
  status: ExportJobStatus;
  filtersSnapshot: Record<string, unknown>;
  columnsSnapshot: string[] | null;
  requestedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  errorMessage: string | null;
  fileName: string | null;
  fileMimeType: string | null;
  fileSizeBytes: number | null;
  progress: {
    processedRows: number;
    totalRows: number | null;
    message: string | null;
  };
  expiresAt: string | null;
  downloadUrl: string | null;
}
