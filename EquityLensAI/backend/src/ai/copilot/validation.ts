import { AppError } from '../../utils/appError.js';
import type { CopilotEvidenceItem } from '@equitylensai/shared';

const BUY_SELL = /\b(buy|sell|strong buy|strong sell|price target|guaranteed return)\b/i;
const PERIOD_PATTERN = /\b(?:19|20)\d{2}(?:-\d{2}-\d{2})?\b/g;
const CURRENCY_PATTERN = /\b(INR|USD|EUR|GBP|JPY|HKD|CNY|AUD|CAD)\b/gi;

export type CopilotModelResponse = {
  answer: string;
  evidenceIds: string[];
  limitations: string[];
  suggestedFollowUps: string[];
  companySymbol: string;
};

function numericClose(left: number, right: number): boolean {
  return Math.abs(left - right) < 0.051;
}

function evidenceNumbers(item: CopilotEvidenceItem): number[] {
  if (typeof item.value !== 'number' || !Number.isFinite(item.value)) return [];
  return [item.value, Number(item.value.toFixed(2)), Number(item.value.toFixed(1)), Math.round(item.value)];
}

function citedEvidence(
  output: CopilotModelResponse,
  evidence: CopilotEvidenceItem[],
): CopilotEvidenceItem[] {
  const byId = new Map(evidence.map((item) => [item.id, item]));
  const cited = output.evidenceIds
    .map((id) => byId.get(id))
    .filter((item): item is CopilotEvidenceItem => Boolean(item));
  return cited.length > 0 ? cited : evidence;
}

export function validateCopilotModelResponse(
  output: CopilotModelResponse,
  evidence: CopilotEvidenceItem[],
  sessionSymbol: string,
): { answer: string; limitations: string[] } {
  if (output.companySymbol.trim().toUpperCase() !== sessionSymbol.trim().toUpperCase()) {
    throw new AppError('AI_INVALID_RESPONSE', 'The model answered for a different company.', 502);
  }
  if (BUY_SELL.test(output.answer)) {
    throw new AppError('AI_INVALID_RESPONSE', 'Investment recommendations are not supported.', 502);
  }

  const byId = new Map(evidence.map((item) => [item.id, item]));
  for (const id of output.evidenceIds) {
    if (!byId.has(id)) {
      throw new AppError('AI_INVALID_RESPONSE', 'The model cited unknown evidence.', 502);
    }
  }

  const cited = citedEvidence(output, evidence);
  const allowedNumbers = cited.flatMap(evidenceNumbers);
  const limitations = [...output.limitations];
  const mentionedPeriods = output.answer.match(PERIOD_PATTERN) ?? [];
  for (const period of mentionedPeriods) {
    const matched = cited.some((item) => item.period?.includes(period));
    if (!matched) {
      throw new AppError(
        'AI_INVALID_RESPONSE',
        'The model cited a reporting period that is not present in the cited evidence.',
        502,
      );
    }
  }

  const answerWithoutPeriods = mentionedPeriods.reduce(
    (text, period) => text.replaceAll(period, ' '),
    output.answer,
  );
  const claimed = answerWithoutPeriods.match(/-?\d+(?:\.\d+)?/g) ?? [];

  for (const claim of claimed) {
    const numeric = Number(claim);
    const matched = allowedNumbers.some((allowed) => numericClose(allowed, numeric));
    if (!matched) {
      throw new AppError(
        'AI_INVALID_RESPONSE',
        'The model stated a figure that is not present in retrieved evidence.',
        502,
      );
    }
  }

  const mentionedCurrencies = [...output.answer.matchAll(CURRENCY_PATTERN)].map((match) =>
    match[1]!.toUpperCase(),
  );
  if (mentionedCurrencies.length > 0) {
    const allowedCurrencies = new Set(
      cited
        .flatMap((item) => [item.unit, typeof item.value === 'string' ? item.value : null])
        .filter((value): value is string => Boolean(value))
        .map((value) => value.toUpperCase()),
    );
    for (const currency of mentionedCurrencies) {
      if (!allowedCurrencies.has(currency)) {
        throw new AppError(
          'AI_INVALID_RESPONSE',
          'The model cited a currency that is not present in the cited evidence.',
          502,
        );
      }
    }
  }

  for (const id of output.evidenceIds) {
    const item = byId.get(id);
    if (item && item.value === null) {
      limitations.push(`${item.metric} is unavailable and was not treated as a reported figure.`);
      if (/\d/.test(output.answer) && !/unavailable|missing|not available/i.test(output.answer)) {
        throw new AppError(
          'AI_INVALID_RESPONSE',
          'The model stated a figure for a metric that is unavailable.',
          502,
        );
      }
    }
  }

  return { answer: output.answer, limitations: [...new Set(limitations)].slice(0, 20) };
}

export const copilotJsonSchema = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    evidenceIds: { type: 'ARRAY', items: { type: 'STRING' } },
    limitations: { type: 'ARRAY', items: { type: 'STRING' } },
    suggestedFollowUps: { type: 'ARRAY', items: { type: 'STRING' } },
    companySymbol: { type: 'STRING' },
  },
  required: ['answer', 'evidenceIds', 'limitations', 'suggestedFollowUps', 'companySymbol'],
} as const;
