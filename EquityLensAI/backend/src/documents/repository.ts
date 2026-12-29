import type { DocumentExtraction, DocumentUpload } from '@equitylensai/shared';
import { supabaseRest } from '../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../db/persistence.js';

type UploadRow = {
  id: string;
  user_id: string;
  symbol: string | null;
  exchange: string | null;
  original_filename: string;
  mime_type: string;
  byte_size: number;
  storage_path: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type ExtractionRow = {
  id: string;
  document_id: string;
  user_id: string;
  extracted_text: string | null;
  page_count: number | null;
  identified_company: string | null;
  identified_fiscal_year: string | null;
  identified_period: string | null;
  identification_status: 'identified' | 'unidentified';
  tables_status: 'extracted' | 'unavailable';
  analysis: Record<string, unknown> | null;
  created_at: string;
};

type StoredUpload = DocumentUpload & { storagePath: string };

class MemoryDocumentStore {
  uploads = new Map<string, StoredUpload>();
  extractions = new Map<string, DocumentExtraction>();

  clear(): void {
    this.uploads.clear();
    this.extractions.clear();
  }
}

export const memoryDocumentStore = new MemoryDocumentStore();

function mapUpload(row: UploadRow): StoredUpload {
  return {
    id: row.id,
    userId: row.user_id,
    symbol: row.symbol,
    exchange: row.exchange,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    storagePath: row.storage_path,
  };
}

function mapExtraction(row: ExtractionRow): DocumentExtraction {
  return {
    id: row.id,
    documentId: row.document_id,
    extractedText: row.extracted_text,
    pageCount: row.page_count,
    identifiedCompany: row.identified_company,
    identifiedFiscalYear: row.identified_fiscal_year,
    identifiedPeriod: row.identified_period,
    identificationStatus: row.identification_status,
    tablesStatus: row.tables_status,
    analysis: row.analysis,
    createdAt: row.created_at,
  };
}

export class DocumentRepository {
  async createUpload(upload: StoredUpload): Promise<StoredUpload> {
    if (shouldUseMemoryPersistence()) {
      memoryDocumentStore.uploads.set(upload.id, upload);
      return upload;
    }
    await supabaseRest('document_uploads', {
      method: 'POST',
      body: JSON.stringify({
        id: upload.id,
        user_id: upload.userId,
        symbol: upload.symbol,
        exchange: upload.exchange,
        original_filename: upload.originalFilename,
        mime_type: upload.mimeType,
        byte_size: upload.byteSize,
        storage_path: upload.storagePath,
        status: upload.status,
        created_at: upload.createdAt,
        updated_at: upload.updatedAt,
      }),
    });
    return upload;
  }

  async listUploads(userId: string): Promise<DocumentUpload[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryDocumentStore.uploads.values())
        .filter((item) => item.userId === userId)
        .map(({ storagePath: _storagePath, ...rest }) => rest);
    }
    const res = await supabaseRest<UploadRow[]>(
      `document_uploads?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`,
    );
    return (res.data ?? []).map((row) => {
      const mapped = mapUpload(row);
      const { storagePath: _storagePath, ...rest } = mapped;
      return rest;
    });
  }

  async getUpload(id: string, userId: string): Promise<StoredUpload | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memoryDocumentStore.uploads.get(id);
      return item && item.userId === userId ? item : null;
    }
    const res = await supabaseRest<UploadRow[]>(
      `document_uploads?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapUpload(res.data[0]) : null;
  }

  async saveExtraction(userId: string, extraction: DocumentExtraction): Promise<DocumentExtraction> {
    if (shouldUseMemoryPersistence()) {
      memoryDocumentStore.extractions.set(extraction.documentId, extraction);
      return extraction;
    }
    await supabaseRest('document_extractions', {
      method: 'POST',
      body: JSON.stringify({
        id: extraction.id,
        document_id: extraction.documentId,
        user_id: userId,
        extracted_text: extraction.extractedText,
        page_count: extraction.pageCount,
        identified_company: extraction.identifiedCompany,
        identified_fiscal_year: extraction.identifiedFiscalYear,
        identified_period: extraction.identifiedPeriod,
        identification_status: extraction.identificationStatus,
        tables_status: extraction.tablesStatus,
        analysis: extraction.analysis,
        created_at: extraction.createdAt,
      }),
    });
    return extraction;
  }

  async getExtraction(documentId: string, userId: string): Promise<DocumentExtraction | null> {
    if (shouldUseMemoryPersistence()) {
      const upload = memoryDocumentStore.uploads.get(documentId);
      if (!upload || upload.userId !== userId) return null;
      return memoryDocumentStore.extractions.get(documentId) ?? null;
    }
    const res = await supabaseRest<ExtractionRow[]>(
      `document_extractions?document_id=eq.${encodeURIComponent(documentId)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapExtraction(res.data[0]) : null;
  }
}

export const documentRepository = new DocumentRepository();
