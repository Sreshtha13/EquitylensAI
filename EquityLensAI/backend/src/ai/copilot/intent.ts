import type { CopilotIntent } from '@equitylensai/shared';
import { classifyResearchIntent } from '../research/index.js';

export function classifyCopilotIntent(question: string): CopilotIntent {
  const text = question.toLowerCase();
  const matches = (pattern: RegExp) => pattern.test(text);

  if (matches(/\b(annual report|uploaded document|10-k|filing pdf|this pdf)\b/)) {
    return 'ANNUAL_REPORTS';
  }
  if (matches(/\b(quarter|quarterly|qoq|yoy|sequential)\b/)) {
    return 'QUARTERLY_RESULTS';
  }
  if (matches(/\b(news|announcement|disclosure|headline)\b/)) {
    return 'NEWS';
  }
  if (matches(/\b(peer|peers|competitor|versus|vs\.?|compare)\b/)) {
    return 'PEER_ANALYSIS';
  }
  if (matches(/\b(red flag|risk|leverage|distress|governance)\b/)) {
    return 'RISK_ANALYSIS';
  }
  if (matches(/\b(dcf|intrinsic|valuation|p\/?e|p\/?b|ev\/ebitda|multiple)\b/)) {
    return 'VALUATION';
  }

  const mapped = classifyResearchIntent(question);
  if (
    mapped === 'PROFITABILITY' ||
    mapped === 'GROWTH' ||
    mapped === 'LIQUIDITY' ||
    mapped === 'CASH_FLOW' ||
    mapped === 'DEBT' ||
    mapped === 'HISTORICAL_PERFORMANCE'
  ) {
    return 'FINANCIALS';
  }
  if (mapped === 'VALUATION') return 'VALUATION';
  if (mapped === 'COMPARISON') return 'PEER_ANALYSIS';
  if (mapped === 'RISK') return 'RISK_ANALYSIS';
  if (matches(/\b(company|business|profile|about)\b/)) return 'COMPANY';
  return 'GENERAL_RESEARCH';
}
