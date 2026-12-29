import { newsService } from '../../news/services/newsService.js';
import { financialService } from '../../financial/financialService.js';
import { comparisonService } from '../../compare/services/comparisonService.js';
import { peerDiscoveryService } from '../../compare/services/peerDiscoveryService.js';
import { riskService } from '../../risk/service.js';
import { newsSummarizer } from '../../news/summarization/newsSummarizer.js';
import { getEnv } from '../../config/index.js';
import { quarterlyProduct as buildQuarterlyProduct } from './quarterlyAnalysis.js';

function classifyNewsItem(title: string, sourceType?: string | null): 'news' | 'commentary' {
  if (
    sourceType === 'commentary' ||
    /\b(opinion|commentary|analyst says|could|may|rumour|rumor|speculat)/i.test(title)
  ) {
    return 'commentary';
  }
  return 'news';
}

export async function analyzeNews(symbol: string, exchange = 'NSE') {
  const [news, announcements] = await Promise.all([
    newsService.getStockNews(symbol, exchange, { limit: 10, page: 1 }).catch(() => ({ items: [] })),
    newsService
      .getStockAnnouncements(symbol, exchange, { limit: 10, page: 1 })
      .catch(() => ({ items: [] })),
  ]);
  const env = getEnv();
  const geminiAvailable = Boolean(env.AI_RESEARCH_ENABLED && env.GEMINI_API_KEY);

  const disclosureItems = await Promise.all(
    (announcements.items ?? []).map(async (item) => {
      let summary: string | null = item.aiSummary?.summary ?? null;
      if (!summary && geminiAvailable) {
        try {
          const generated = await newsSummarizer.summarizeItem({
            title: item.title,
            sourceName: item.exchange,
            publishedAt: item.publishedAt,
            contentExcerpt: item.description,
            isAnnouncement: true,
            symbol,
          });
          summary = generated.summary;
        } catch {
          summary = null;
        }
      }
      return {
        id: item.id,
        title: item.title,
        classification: 'disclosure' as const,
        sourceUrl: item.sourceUrl,
        publishedAt: item.publishedAt,
        treatedAsFact: true,
        summary,
        sentiment: item.aiSummary?.sentiment ?? 'unspecified',
      };
    }),
  );

  const newsItems = await Promise.all(
    (news.items ?? []).map(async (item) => {
      const classification = classifyNewsItem(item.title, item.sourceType);
      let summary: string | null = item.aiSummary?.summary ?? null;
      if (!summary && geminiAvailable) {
        try {
          const generated = await newsSummarizer.summarizeItem({
            title: item.title,
            sourceName: item.sourceName,
            publishedAt: item.publishedAt,
            contentExcerpt: item.contentExcerpt,
            isAnnouncement: false,
            symbol,
          });
          summary = generated.summary;
        } catch {
          summary = null;
        }
      }
      return {
        id: item.id,
        title: item.title,
        classification,
        sourceUrl: item.canonicalUrl,
        publishedAt: item.publishedAt,
        treatedAsFact: false,
        summary,
        sentiment: item.aiSummary?.sentiment ?? 'unspecified',
      };
    }),
  );

  return {
    symbol: symbol.toUpperCase(),
    exchange: exchange.toUpperCase(),
    items: [...disclosureItems, ...newsItems],
    limitations: [
      'Commentary is not treated as a confirmed corporate event.',
      'Each item keeps its source URL and date when the provider supplied them.',
      geminiAvailable
        ? 'Summaries use the existing grounded news summarizer when generation succeeds.'
        : 'Gemini summaries are unavailable because AI research is disabled.',
    ],
  };
}

export async function buildBullBear(symbol: string, exchange = 'NSE') {
  const analysis = await financialService.getFinancialAnalysis({
    symbol,
    exchange,
    period: 'annual',
  });
  const bull: Array<Record<string, unknown>> = [];
  const bear: Array<Record<string, unknown>> = [];
  const limitations: string[] = [];
  const period = analysis.latestAnnual.periodEndDate;

  if (analysis.growth.revenueGrowthYoY.value !== null) {
    if (analysis.growth.revenueGrowthYoY.value > 0) {
      bull.push({
        argument: 'Reported revenue growth is positive versus the prior annual period.',
        metric: 'revenueGrowthYoY',
        value: analysis.growth.revenueGrowthYoY.value,
        period,
        source: analysis.source,
      });
    } else if (analysis.growth.revenueGrowthYoY.value < 0) {
      bear.push({
        argument: 'Reported revenue declined versus the prior annual period.',
        metric: 'revenueGrowthYoY',
        value: analysis.growth.revenueGrowthYoY.value,
        period,
        source: analysis.source,
      });
    }
  } else {
    limitations.push('Revenue growth is unavailable.');
  }

  if (analysis.profitability.operatingMargin.value !== null) {
    if ((analysis.growth.operatingIncomeGrowthYoY.value ?? 0) > 0) {
      bull.push({
        argument: 'Reported operating income increased versus the prior annual period.',
        metric: 'operatingIncomeGrowthYoY',
        value: analysis.growth.operatingIncomeGrowthYoY.value,
        period,
        source: analysis.source,
      });
    }
  }

  if (analysis.cashFlow.operatingCashFlowToNetIncome.value !== null) {
    if (analysis.cashFlow.operatingCashFlowToNetIncome.value >= 1) {
      bull.push({
        argument: 'Operating cash flow covers reported net income.',
        metric: 'operatingCashFlowToNetIncome',
        value: analysis.cashFlow.operatingCashFlowToNetIncome.value,
        period,
        source: analysis.source,
      });
    } else {
      bear.push({
        argument: 'Operating cash conversion is below reported net income.',
        metric: 'operatingCashFlowToNetIncome',
        value: analysis.cashFlow.operatingCashFlowToNetIncome.value,
        period,
        source: analysis.source,
      });
    }
  } else {
    limitations.push('Cash conversion is unavailable.');
  }

  if (analysis.leverage.debtToEquity.value !== null && analysis.leverage.debtToEquity.value > 1) {
    bear.push({
      argument: 'Reported debt-to-equity is above 1.',
      metric: 'debtToEquity',
      value: analysis.leverage.debtToEquity.value,
      period,
      source: analysis.source,
    });
  }

  return {
    symbol: analysis.symbol,
    bull,
    bear,
    limitations: [
      ...limitations,
      bull.length === 0 ? 'No bull arguments were supported by available evidence.' : '',
      bear.length === 0 ? 'No bear arguments were supported by available evidence.' : '',
    ].filter(Boolean),
  };
}

export async function analyzePeers(symbol: string, exchange = 'NSE') {
  const peers = await peerDiscoveryService.discoverPeers(symbol, exchange);
  const selected = peers.peers.slice(0, 4);
  if (selected.length === 0) {
    return {
      symbol,
      peers,
      comparison: null,
      limitations: ['No compatible peers were discovered.', ...peers.warnings],
    };
  }
  const comparison = await comparisonService.compareCompanies({
    symbols: [
      { symbol, exchange },
      ...selected.map((peer) => ({ symbol: peer.symbol, exchange: peer.exchange })),
    ],
  });
  return {
    symbol,
    peers,
    comparison,
    limitations: comparison.warnings,
  };
}

export async function explainRisk(symbol: string, exchange = 'NSE') {
  const explained = await riskService.explain(symbol, exchange);
  return {
    ...explained.summary,
    narrative: explained.narrative,
    limitations: explained.limitations,
    aiConstraint:
      'Risk explanations consume deterministic red flags. The system does not declare fraud or label a company unsafe.',
  };
}

export async function quarterlyProduct(symbol: string, exchange = 'NSE') {
  return buildQuarterlyProduct(symbol, exchange);
}
