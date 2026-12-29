import { inflateSync } from 'node:zlib';

export type PdfPageText = {
  page: number | null;
  text: string;
};

export type PdfExtractionResult = {
  text: string;
  pageCount: number | null;
  tablesStatus: 'extracted' | 'unavailable';
  pages: PdfPageText[];
};

function decodePdfLiteral(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractTextOperators(content: string): string {
  const chunks: string[] = [];
  const tj = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = tj.exec(content)) !== null) {
    const raw = match[0].slice(1, match[0].lastIndexOf(')'));
    chunks.push(decodePdfLiteral(raw));
  }
  const tjArray = /\[(.*?)\]\s*TJ/gs;
  while ((match = tjArray.exec(content)) !== null) {
    const inner = match[1] ?? '';
    const parts = inner.match(/\((?:\\.|[^\\)])*\)/g) ?? [];
    for (const part of parts) {
      chunks.push(decodePdfLiteral(part.slice(1, -1)));
    }
  }
  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

export function extractPdfText(buffer: Buffer): PdfExtractionResult {
  if (buffer.subarray(0, 4).toString('utf8') !== '%PDF') {
    throw new Error('File is not a PDF');
  }

  const latin = buffer.toString('latin1');
  const pageCount = (latin.match(/\/Type\s*\/Page[^s]/g) ?? []).length || null;
  const pages: PdfPageText[] = [];

  const streamPattern = /stream\r?\n([\s\S]*?)endstream/g;
  let streamMatch: RegExpExecArray | null;
  let streamIndex = 0;
  while ((streamMatch = streamPattern.exec(latin)) !== null) {
    const raw = Buffer.from(streamMatch[1] ?? '', 'latin1');
    let decoded = raw.toString('latin1');
    try {
      decoded = inflateSync(raw).toString('latin1');
    } catch {
      // uncompressed stream
    }
    const extracted = extractTextOperators(decoded);
    if (extracted) {
      streamIndex += 1;
      pages.push({
        page: pageCount && streamIndex <= pageCount ? streamIndex : null,
        text: extracted,
      });
    }
  }

  const fallback = extractTextOperators(latin);
  if (pages.length === 0 && fallback) {
    pages.push({ page: null, text: fallback });
  }

  const text = pages.map((page) => page.text).join('\n').trim() || fallback;
  return {
    text,
    pageCount,
    tablesStatus: 'unavailable',
    pages,
  };
}

export function identifyDocumentMetadata(text: string): {
  company: string | null;
  fiscalYear: string | null;
  period: string | null;
  status: 'identified' | 'unidentified';
} {
  const yearMatch = text.match(/\b(?:FY|fiscal year|year ended)\s*([0-9]{4})\b/i) ?? text.match(/\b(20[0-9]{2})\b/);
  const companyMatch = text.match(/\b([A-Z][A-Za-z0-9&.\- ]{2,60}(?:Limited|Ltd|Inc|Corporation))\b/);
  const periodMatch = text.match(/\b(?:year ended|quarter ended)\s+([A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2})/i);
  const company = companyMatch?.[1]?.trim() ?? null;
  const fiscalYear = yearMatch?.[1] ?? null;
  const period = periodMatch?.[1] ?? fiscalYear;
  return {
    company,
    fiscalYear,
    period,
    status: company || fiscalYear ? 'identified' : 'unidentified',
  };
}

export function locateExcerpt(
  pages: PdfPageText[],
  needle: string,
): { page: number | null; section: string | null; locationStatus: 'located' | 'unavailable' } {
  const match = pages.find((page) => page.text.toLowerCase().includes(needle.toLowerCase()));
  if (!match) {
    return { page: null, section: null, locationStatus: 'unavailable' };
  }
  return {
    page: match.page,
    section: needle,
    locationStatus: match.page === null ? 'unavailable' : 'located',
  };
}
