import crypto from 'node:crypto';
import type { DocumentExtraction, DocumentUpload } from '@equitylensai/shared';
import { AppError } from '../utils/appError.js';
import { documentRepository } from './repository.js';
import {
  extractPdfText,
  identifyDocumentMetadata,
  locateExcerpt,
  type PdfPageText,
} from './pdfExtract.js';
import { readPrivatePdf, storePrivatePdf } from './storage.js';

const MAX_BYTES = 10 * 1024 * 1024;

const ANALYSIS_CATEGORIES: Array<{ key: string; needles: string[]; unavailableNote: string }> = [
  { key: 'businessOverview', needles: ['business', 'overview', 'company'], unavailableNote: 'Business overview text was not identified in the extracted narrative.' },
  { key: 'revenueSegments', needles: ['segment'], unavailableNote: 'Segment financials are unavailable and were not inferred from the PDF.' },
  { key: 'financialPerformance', needles: ['revenue', 'profit', 'income'], unavailableNote: 'Financial performance narrative was not identified.' },
  { key: 'managementDiscussion', needles: ['management discussion', 'md&a'], unavailableNote: 'Management discussion text was not identified.' },
  { key: 'capitalAllocation', needles: ['dividend', 'buyback', 'capex', 'capital allocation'], unavailableNote: 'Capital allocation discussion was not identified.' },
  { key: 'debtAndLiabilities', needles: ['debt', 'borrow', 'liabilit'], unavailableNote: 'Debt and liability discussion was not identified.' },
  { key: 'cashFlow', needles: ['cash flow', 'cashflow'], unavailableNote: 'Cash flow discussion was not identified.' },
  { key: 'relatedParty', needles: ['related party', 'related-party'], unavailableNote: 'Related-party discussion was not identified.' },
  { key: 'auditorObservations', needles: ['auditor', 'audit opinion'], unavailableNote: 'Auditor observations were not identified.' },
  { key: 'contingentLiabilities', needles: ['contingent'], unavailableNote: 'Contingent liability discussion was not identified.' },
  { key: 'riskFactors', needles: ['risk'], unavailableNote: 'Risk-factor discussion was not identified.' },
  { key: 'corporateGovernance', needles: ['governance', 'board'], unavailableNote: 'Corporate governance discussion was not identified.' },
  { key: 'futureOutlook', needles: ['outlook', 'guidance'], unavailableNote: 'Future outlook text was not identified.' },
];

export class DocumentService {
  async upload(options: {
    userId: string;
    filename: string;
    mimeType: string;
    buffer: Buffer;
    symbol?: string;
    exchange?: string;
  }): Promise<{ upload: DocumentUpload; extraction: DocumentExtraction }> {
    if (options.mimeType !== 'application/pdf' && !options.filename.toLowerCase().endsWith('.pdf')) {
      throw new AppError('VALIDATION_ERROR', 'Only PDF uploads are supported.', 400);
    }
    if (options.buffer.byteLength === 0 || options.buffer.byteLength > MAX_BYTES) {
      throw new AppError('VALIDATION_ERROR', 'PDF must be between 1 byte and 10 MB.', 400);
    }
    if (options.buffer.subarray(0, 4).toString('utf8') !== '%PDF') {
      throw new AppError('VALIDATION_ERROR', 'Uploaded file is not a valid PDF.', 400);
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const storagePath = await storePrivatePdf(options.userId, id, options.buffer);
    const stored = await documentRepository.createUpload({
      id,
      userId: options.userId,
      symbol: options.symbol?.toUpperCase() ?? null,
      exchange: options.exchange?.toUpperCase() ?? null,
      originalFilename: options.filename.slice(0, 200),
      mimeType: 'application/pdf',
      byteSize: options.buffer.byteLength,
      storagePath,
      status: 'uploaded',
      createdAt: now,
      updatedAt: now,
    });

    let extracted;
    try {
      extracted = extractPdfText(options.buffer);
    } catch {
      extracted = { text: '', pageCount: null, tablesStatus: 'unavailable' as const, pages: [] };
    }
    const identity = identifyDocumentMetadata(extracted.text);
    const extraction = await documentRepository.saveExtraction(options.userId, {
      id: crypto.randomUUID(),
      documentId: id,
      extractedText: extracted.text || null,
      pageCount: extracted.pageCount,
      identifiedCompany: identity.company,
      identifiedFiscalYear: identity.fiscalYear,
      identifiedPeriod: identity.period,
      identificationStatus: identity.status,
      tablesStatus: extracted.tablesStatus,
      analysis: buildNarrativeAnalysis(extracted.text, extracted.pages, identity.status),
      createdAt: now,
    });

    const { storagePath: _path, ...upload } = stored;
    return { upload, extraction };
  }

  async list(userId: string): Promise<DocumentUpload[]> {
    return documentRepository.listUploads(userId);
  }

  async get(userId: string, documentId: string) {
    const upload = await documentRepository.getUpload(documentId, userId);
    if (!upload) throw new AppError('NOT_FOUND', 'Document not found', 404);
    const extraction = await documentRepository.getExtraction(documentId, userId);
    const { storagePath: _path, ...safe } = upload;
    return { upload: safe, extraction };
  }

  async download(userId: string, documentId: string): Promise<{ filename: string; buffer: Buffer }> {
    const upload = await documentRepository.getUpload(documentId, userId);
    if (!upload) throw new AppError('NOT_FOUND', 'Document not found', 404);
    const buffer = await readPrivatePdf(upload.storagePath);
    if (!buffer) throw new AppError('NOT_FOUND', 'Document file not found', 404);
    return { filename: upload.originalFilename, buffer };
  }
}

function buildNarrativeAnalysis(
  text: string,
  pages: PdfPageText[],
  identificationStatus: 'identified' | 'unidentified',
): Record<string, unknown> {
  const snippet = text.slice(0, 1200);
  const categories: Record<string, unknown> = {};
  for (const category of ANALYSIS_CATEGORIES) {
    const needle = category.needles.find((item) => text.toLowerCase().includes(item));
    if (!needle || category.key === 'revenueSegments') {
      categories[category.key] = {
        status: 'unavailable',
        claim: category.unavailableNote,
        page: null,
        section: null,
        locationStatus: 'unavailable',
      };
      continue;
    }
    const location = locateExcerpt(pages, needle);
    categories[category.key] = {
      status: 'narrative',
      claim: `Narrative mention of ${category.key} appears in extracted text only. Table figures are not inferred.`,
      page: location.page,
      section: location.section,
      locationStatus: location.locationStatus,
      limitation:
        location.locationStatus === 'unavailable'
          ? 'Page or section could not be identified from extraction.'
          : null,
    };
  }

  return {
    identificationStatus,
    tablesStatus: 'unavailable',
    categories,
    excerpt: snippet || null,
    limitations: [
      identificationStatus === 'unidentified'
        ? 'Company, fiscal year, or period could not be identified from extracted content.'
        : 'Identification is based on extracted text only.',
      'PDF table extraction is unavailable; figures are not invented.',
      'Claims without a recovered page or section are marked location unavailable.',
    ],
  };
}

export const documentService = new DocumentService();
