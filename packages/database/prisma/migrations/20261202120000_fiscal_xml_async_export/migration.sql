-- Spec 042: the accountant XML ZIP is generated in background and delivered through the notifications.
ALTER TYPE "ExportContext" ADD VALUE IF NOT EXISTS 'FISCAL_XML';
ALTER TYPE "ExportFormat" ADD VALUE IF NOT EXISTS 'ZIP';
ALTER TYPE "BackgroundJobType" ADD VALUE IF NOT EXISTS 'FISCAL_XML_EXPORT';
