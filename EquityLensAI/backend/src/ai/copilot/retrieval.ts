import type { CopilotEvidenceItem, CopilotIntent } from '@equitylensai/shared';
import { financialService } from '../../financial/financialService.js';
import { valuationHistoryService } from '../../financial/valuationHistoryService.js';
import { marketService } from '../../market/marketService.js';
import { newsService } from '../../news/services/newsService.js';
import { peerDiscoveryService } from '../../compare/services/peerDiscoveryService.js';
import { riskService } from '../../risk/service.js';
import { documentRepository } from '../../documents/repository.js';
import { valuationRepository } from '../../valuation/repository.js';
import { quarterlyTablesFromAnalysis } from '../analysis/quarterlyAnalysis.js';
import {
  buildFinancialExplanation,
  detectExplanationMetric,
} from './financialExplanation.js';
import type { CopilotRetrieval } from './types.js';

function evidence(
  id: string,
  type: string,
  metric: string,
  value: number | string | null,
  unit: string | null,
  period: string | null,
  source: string,
  timestamp: string | null,
): CopilotEvidenceItem {
  return { id, type, metric, value, unit, period, source, timestamp };
}

function wantsFinancials(intent: CopilotIntent): boolean {
  return ['FINANCIALS', 'COMPANY', 'GENERAL_RESEARCH', 'VALUATION', 'RISK_ANALYSIS'].includes(intent);
}

export async function retrieveCopilotContext(options: {
  symbol: string;
  exchange: string;
  intent: CopilotIntent;
  userId?: string;
  documentId?: string;
  question?: string;
}): Promise<CopilotRetrieval> {
  const symbol = options.symbol.trim().toUpperCase();
  const exchange = options.exchange.trim().toUpperCase();
  const limitations: string[] = [
    'Statement scope is unverified.',
    'Segment financials are unavailable.',
    'Structured shareholding and promoter pledge percentages are unavailable.',
  ];
  const items: CopilotEvidenceItem[] = [];
  const snapshot: Record<string, unknown> = {};

  let companyName = symbol;
  try {
    const profile = await marketService.getCompanyProfile({ symbol, exchange });
    companyName = profile.name;
    snapshot.profile = {
      name: profile.name,
      sector: profile.sector,
      industry: profile.industry,
      currency: profile.currency,
    };
    items.push(
      evidence('profile-name', 'profile', 'companyName', profile.name, null, null, profile.source, profile.retrievedAt),
    );
    if (profile.sector) {
      items.push(
        evidence('profile-sector', 'profile', 'sector', profile.sector, null, null, profile.source, profile.retrievedAt),
      );
    }
  } catch {
    limitations.push('Company profile is unavailable.');
  }

  if (['COMPANY', 'VALUATION', 'GENERAL_RESEARCH', 'FINANCIALS'].includes(options.intent)) {
    try {
      const quote = await marketService.getQuote({ symbol, exchange });
      snapshot.quote = {
        price: quote.price,
        currency: quote.currency,
        observedAt: quote.observedAt,
        freshness: quote.freshness,
      };
      items.push(
        evidence(
          'quote-price',
          'market_quote',
          'currentQuote',
          quote.price,
          quote.currency,
          quote.observedAt.slice(0, 10),
          quote.source,
          quote.observedAt,
        ),
      );
    } catch {
      limitations.push('Current quote is unavailable.');
    }
  }

  if (wantsFinancials(options.intent) || options.intent === 'QUARTERLY_RESULTS') {
    try {
      const analysis = await financialService.getFinancialAnalysis({
        symbol,
        exchange,
        period: options.intent === 'QUARTERLY_RESULTS' ? 'quarterly' : 'annual',
      });
      snapshot.financials = {
        currency: analysis.currency,
        period: analysis.latestAnnual.periodEndDate,
        source: analysis.source,
        statementScope: analysis.statementScope ?? 'unverified',
      };
      const latest = analysis.latestAnnual;
      const metrics: Array<[string, number | null, string | null]> = [
        ['revenue', latest.income.totalRevenue, analysis.currency],
        ['operatingIncome', latest.income.operatingIncome, analysis.currency],
        ['netIncome', latest.income.netIncome, analysis.currency],
        ['operatingMargin', analysis.profitability.operatingMargin.value, 'percent'],
        ['returnOnEquity', analysis.profitability.returnOnEquity.value, 'percent'],
        ['currentRatio', analysis.liquidity.currentRatio.value, 'ratio'],
        ['debtToEquity', analysis.leverage.debtToEquity.value, 'ratio'],
        ['freeCashFlow', latest.cashFlow.freeCashFlow, analysis.currency],
        ['peRatio', analysis.valuation.peRatio.value, 'ratio'],
        ['healthScore', analysis.healthScore.overallScore, 'score'],
      ];
      for (const [metric, value, unit] of metrics) {
        items.push(
          evidence(
            `fin-${metric}`,
            'metric',
            metric,
            value,
            unit,
            latest.periodEndDate,
            analysis.source,
            analysis.retrievedAt,
          ),
        );
        if (value === null) limitations.push(`${metric} is unavailable for the latest annual period.`);
      }

      for (const row of analysis.annualHistory.slice(0, 4)) {
        items.push(
          evidence(
            `hist-rev-${row.periodEndDate}`,
            'statement',
            'historicalRevenue',
            row.income.totalRevenue,
            analysis.currency,
            row.periodEndDate,
            analysis.source,
            analysis.retrievedAt,
          ),
        );
      }

      const explanationMetric = options.question ? detectExplanationMetric(options.question) : null;
      if (explanationMetric) {
        const explanation = await buildFinancialExplanation({
          analysis,
          metric: explanationMetric,
          symbol,
          exchange,
        });
        snapshot.financialExplanation = explanation;
        items.push(
          evidence(
            `explain-${explanationMetric}`,
            'metric',
            explanationMetric,
            explanation.value,
            explanation.unit,
            explanation.period,
            explanation.source,
            analysis.retrievedAt,
          ),
        );
        limitations.push(...explanation.limitations);
      }

      if (options.intent === 'QUARTERLY_RESULTS') {
        const quarterly = quarterlyTablesFromAnalysis(analysis);
        snapshot.quarterly = quarterly;
        for (const row of quarterly.rows.slice(0, 4)) {
          items.push(
            evidence(
              `q-rev-${row.periodEndDate}`,
              'statement',
              'quarterlyRevenue',
              row.revenue,
              analysis.currency,
              row.periodEndDate,
              analysis.source,
              analysis.retrievedAt,
            ),
          );
        }
      }
    } catch {
      limitations.push('Financial analysis is unavailable.');
    }
  }

  if (options.intent === 'VALUATION' || options.intent === 'GENERAL_RESEARCH') {
    try {
      const history = await valuationHistoryService.getHistory(symbol, exchange, 5);
      snapshot.valuationHistory = history.points.slice(-5);
      for (const point of history.points.slice(-3)) {
        items.push(
          evidence(
            `valhist-pe-${point.periodEndDate}`,
            'valuation_history',
            'historicalPe',
            point.peRatio,
            'ratio',
            point.periodEndDate,
            history.source,
            history.retrievedAt,
          ),
        );
      }
    } catch {
      limitations.push('Valuation history is unavailable.');
    }
  }

  if (options.intent === 'NEWS' || options.intent === 'GENERAL_RESEARCH') {
    try {
      const news = await newsService.getStockNews(symbol, exchange, { limit: 5, page: 1 });
      snapshot.news = (news.items ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        sourceName: item.sourceName,
        publishedAt: item.publishedAt,
        url: item.canonicalUrl,
        classification: 'news',
      }));
      for (const item of news.items ?? []) {
        items.push(
          evidence(
            `news-${item.id}`,
            'news',
            'headline',
            item.title,
            null,
            item.publishedAt,
            item.sourceName,
            item.retrievedAt,
          ),
        );
      }
    } catch {
      limitations.push('News is unavailable.');
    }
    try {
      const announcements = await newsService.getStockAnnouncements(symbol, exchange, {
        limit: 5,
        page: 1,
      });
      snapshot.announcements = (announcements.items ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category,
        publishedAt: item.publishedAt,
        url: item.sourceUrl,
        classification: 'disclosure',
      }));
      for (const item of announcements.items ?? []) {
        items.push(
          evidence(
            `ann-${item.id}`,
            'announcement',
            'title',
            item.title,
            null,
            item.publishedAt,
            item.exchange,
            item.publishedAt,
          ),
        );
      }
    } catch {
      limitations.push('Announcements are unavailable.');
    }
  }

  if (options.intent === 'PEER_ANALYSIS' || options.intent === 'GENERAL_RESEARCH') {
    try {
      const peers = await peerDiscoveryService.discoverPeers(symbol, exchange);
      snapshot.peers = peers;
      items.push(
        evidence(
          'peer-count',
          'peer',
          'suggestedPeers',
          peers.peers?.length ?? 0,
          'count',
          null,
          'peer-discovery',
          new Date().toISOString(),
        ),
      );
    } catch {
      limitations.push('Peer discovery is unavailable.');
    }
  }

  if (options.intent === 'RISK_ANALYSIS' || options.intent === 'GENERAL_RESEARCH') {
    try {
      const summary = await riskService.getCompany(symbol, exchange);
      snapshot.redFlags = summary;
      for (const flag of summary.flags.slice(0, 10)) {
        items.push(
          evidence(
            `flag-${flag.ruleId}`,
            'red_flag',
            flag.ruleId,
            flag.status,
            null,
            flag.period,
            'red-flag-engine',
            flag.lastEvaluatedAt,
          ),
        );
      }
    } catch {
      limitations.push('Red-flag evaluation is unavailable.');
    }
  }

  if (options.intent === 'VALUATION' && options.userId) {
    const models = await valuationRepository.listByUser(options.userId);
    const match = models.find((model) => model.symbol === symbol && model.exchange === exchange);
    if (match) {
      const stored = await valuationRepository.get(match.id, options.userId);
      const result = stored?.result ?? null;
      if (result) {
        snapshot.valuationResult = result;
        items.push(
          evidence(
            'studio-per-share',
            'valuation_result',
            'perShareValue',
            typeof result.perShareValue === 'number' ? result.perShareValue : null,
            typeof result.currency === 'string' ? result.currency : null,
            typeof stored?.snapshot?.periodEndDate === 'string' ? stored.snapshot.periodEndDate : null,
            'valuation-studio',
            match.updatedAt,
          ),
        );
      } else {
        limitations.push('A saved valuation model exists but has no calculated result.');
      }
    } else {
      limitations.push(
        'DCF or intrinsic value is supported only when a saved or calculated studio result exists.',
      );
    }
  } else if (options.intent === 'VALUATION') {
    limitations.push(
      'DCF or intrinsic value is supported only when a saved or calculated studio result exists.',
    );
  }

  if (options.intent === 'ANNUAL_REPORTS') {
    if (!options.userId || !options.documentId) {
      limitations.push('Annual-report questions require an owned uploaded document.');
    } else {
      const extraction = await documentRepository.getExtraction(options.documentId, options.userId);
      if (!extraction?.extractedText) {
        limitations.push('Document text extraction is unavailable.');
      } else {
        snapshot.document = {
          identifiedCompany: extraction.identifiedCompany,
          identifiedFiscalYear: extraction.identifiedFiscalYear,
          tablesStatus: extraction.tablesStatus,
        };
        items.push(
          evidence(
            'doc-excerpt',
            'document',
            'excerpt',
            extraction.extractedText.slice(0, 500),
            null,
            extraction.identifiedPeriod,
            'uploaded-pdf',
            extraction.createdAt,
          ),
        );
      }
    }
  }

  return {
    symbol,
    exchange,
    companyName,
    intent: options.intent,
    evidence: items.slice(0, 60),
    limitations: [...new Set(limitations)].slice(0, 20),
    snapshot,
  };
}
