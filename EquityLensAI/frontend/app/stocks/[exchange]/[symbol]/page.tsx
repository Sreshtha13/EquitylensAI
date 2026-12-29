'use client';

import { use, useEffect, useState } from 'react';
import { useAppPreferences } from '@/hooks/useAppPreferences';
import Link from 'next/link';
import { useStockQuote } from '@/hooks/useMarket';
import type { NormalizedQuote } from '@/types';
import { useCompanyProfile, useStockResolution } from '@/hooks/useStocks';
import { useFinancialAnalysis } from '@/hooks/useFinancial';
import { StockHeader } from '@/components/stock/StockHeader';
import { DataFreshnessBanner } from '@/components/stock/DataFreshnessBanner';
import { useCanonicalInstrument } from '@/hooks/useCanonicalInstrument';
import { StockChart } from '@/components/stock/StockChart';
import { CompanyOverviewSection } from '@/components/stock/CompanyOverviewSection';
import { PerformanceSection } from '@/components/stock/PerformanceSection';
import { ValuationSection } from '@/components/stock/ValuationSection';
import { FinancialStatementsTable } from '@/components/financial/FinancialStatementsTable';
import { FinancialMetricsGrid } from '@/components/financial/FinancialMetricsGrid';
import { HealthScoreCard } from '@/components/financial/HealthScoreCard';
import { AiResearchPanel } from '@/components/research/AiResearchPanel';
import { CopilotSessionLink } from '@/components/research/CopilotSessionLink';
import { CompanyRiskSection } from '@/components/stock/CompanyRiskSection';
import { QuarterlyAnalysisSection } from '@/components/stock/QuarterlyAnalysisSection';
import { StockNewsSection } from '@/components/stock/StockNewsSection';
import { StockAnnouncementsSection } from '@/components/stock/StockAnnouncementsSection';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import { FinancialTrendChart } from '@/components/financial/FinancialTrendChart';
import { ValuationHistoryChart } from '@/components/stock/ValuationHistoryChart';
import { ShareholdingSection } from '@/components/stock/ShareholdingSection';
import { CorporateActionsTimeline } from '@/components/stock/CorporateActionsTimeline';
import { SegmentSection } from '@/components/stock/SegmentSection';
import { SourcePeriodChip } from '@/components/common/SourcePeriodChip';
import { MissingDataMessage } from '@/components/common/MissingDataMessage';
import type { InstrumentSummary, Market } from '@/types';

type TabKey =
  | 'overview'
  | 'financials'
  | 'fundamentals'
  | 'valuation'
  | 'shareholding'
  | 'performance'
  | 'actions'
  | 'news'
  | 'risk'
  | 'ai';

const TABS: Array<{ key: TabKey; label: string; badge?: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'financials', label: 'Financials' },
  { key: 'fundamentals', label: 'Fundamentals' },
  { key: 'valuation', label: 'Valuation' },
  { key: 'shareholding', label: 'Shareholding' },
  { key: 'performance', label: 'Performance' },
  { key: 'actions', label: 'Corporate Actions' },
  { key: 'news', label: 'News & Events' },
  { key: 'risk', label: 'Risk' },
  { key: 'ai', label: 'AI Research', badge: 'Gemini' },
];

export default function StockDetailPage({
  params,
}: {
  params: Promise<{ exchange: string; symbol: string }>;
}) {
  const { exchange: rawExchange, symbol: rawSymbol } = use(params);

  // Normalize exchange & symbol
  const cleanExchange = decodeURIComponent(rawExchange || 'NSE').toUpperCase();
  const cleanSymbol = decodeURIComponent(rawSymbol || '')
    .toUpperCase()
    .trim();

  const { preferredPeriod } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [analysisPeriod, setAnalysisPeriod] = useState<'annual' | 'quarterly' | 'ttm'>('annual');

  useEffect(() => {
    if (preferredPeriod === 'ttm' || preferredPeriod === 'annual') {
      setAnalysisPeriod(preferredPeriod);
    }
  }, [preferredPeriod]);

  // 1. Resolve Instrument Master
  const { isLoading: isResolving, isError: isResolveError } = useStockResolution(
    cleanSymbol,
    cleanExchange,
  );

  const {
    instrument: canonicalInstrument,
    freshness: dataFreshness,
    instrumentId: canonicalInstrumentId,
    quote: canonicalQuote,
    isLoadingQuote: isLoadingCanonicalQuote,
    quoteError: canonicalQuoteError,
    refetchQuote: refetchCanonicalQuote,
    isLoading: isLoadingFreshness,
    error: freshnessError,
  } = useCanonicalInstrument(cleanSymbol, cleanExchange, !isResolveError);

  const {
    data: profile,
    isLoading: isLoadingProfile,
    error: profileError,
  } = useCompanyProfile(cleanSymbol, cleanExchange, {
    enabled: !isResolveError,
  });

  const {
    data: legacyQuote,
    isLoading: isLoadingLegacyQuote,
    isRefetching: isRefetchingLegacyQuote,
    error: legacyQuoteError,
    refetch: refetchLegacyQuote,
  } = useStockQuote(cleanSymbol, cleanExchange, {
    refetchInterval: 15_000,
    enabled: !isResolveError && !canonicalInstrumentId,
  });

  const defaultMarket = (cleanExchange === 'BSE' ? 'bse' : 'nse') as Market;

  const quote: NormalizedQuote | undefined = canonicalQuote
  ? {
        symbol: canonicalQuote.symbol,
        name: profile?.name ?? canonicalInstrument?.companyName ?? cleanSymbol,
        exchange: canonicalQuote.exchange,
        market: profile?.market ?? defaultMarket,
        assetType: profile?.assetType ?? 'equity',
        currency: profile?.currency ?? 'INR',
        price: canonicalQuote.price,
        change: canonicalQuote.change,
        changePercent: canonicalQuote.changePercent,
        open: canonicalQuote.open,
        high: canonicalQuote.high,
        low: canonicalQuote.low,
        previousClose: canonicalQuote.previousClose,
        volume: canonicalQuote.volume,
        source: canonicalQuote.source,
        observedAt: canonicalQuote.retrievedAt,
        freshness: canonicalQuote.freshness as NormalizedQuote['freshness'],
        isStale: canonicalQuote.isStale,
        retrievedAt: canonicalQuote.retrievedAt,
      }
    : legacyQuote;

  const isLoadingQuote = canonicalInstrumentId ? isLoadingCanonicalQuote : isLoadingLegacyQuote;
  const isRefetchingQuote = canonicalInstrumentId ? false : isRefetchingLegacyQuote;
  const quoteError = canonicalInstrumentId ? canonicalQuoteError : legacyQuoteError;
  const refetchQuote = canonicalInstrumentId ? refetchCanonicalQuote : refetchLegacyQuote;

  // 4. Financial Analysis (Statements, Deterministic Ratios, Valuation, Health Score)
  const {
    data: financialAnalysis,
    isLoading: isLoadingFinancials,
    error: financialsError,
    refetch: refetchFinancials,
  } = useFinancialAnalysis(cleanSymbol, {
    exchange: cleanExchange,
    periods: 4,
    period: analysisPeriod,
    enabled: !isResolveError,
  });

  // Handle instrument search select
  const handleSelectStock = (item: InstrumentSummary) => {
    window.location.href = `/stocks/${encodeURIComponent(item.exchange)}/${encodeURIComponent(item.symbol)}`;
  };

  // ─── 404 / Unknown Instrument State ───────────────────────────────────────────
  if (!isResolving && isResolveError) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-6 px-6 py-16 text-center">
        <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 sm:p-12 shadow-2xl backdrop-blur-xl max-w-xl w-full">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>

          <h1 className="mt-4 text-2xl font-black text-white">Stock Not Found</h1>
          <p className="mt-2 text-sm text-rose-200/80 leading-relaxed">
            No supported security matching <strong className="text-white">{cleanSymbol}</strong> on
            exchange <strong className="text-white">{cleanExchange}</strong> exists in our
            instrument master.
          </p>

          <p className="mt-4 text-xs text-slate-400">
            Search for listed securities across supported exchanges (NSE, BSE, NASDAQ, NYSE):
          </p>

          <div className="mt-4 text-left">
            <InstrumentSearch onSelect={handleSelectStock} />
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
            <span className="text-slate-500 self-center">Popular:</span>
            <Link
              href="/stocks/NSE/RELIANCE"
              className="rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-slate-300 hover:text-white"
            >
              RELIANCE (NSE)
            </Link>
            <Link
              href="/stocks/NSE/TCS"
              className="rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-slate-300 hover:text-white"
            >
              TCS (NSE)
            </Link>
            <Link
              href="/stocks/NSE/INFY"
              className="rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-slate-300 hover:text-white"
            >
              INFY (NSE)
            </Link>
            <Link
              href="/stocks/NASDAQ/AAPL"
              className="rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-slate-300 hover:text-white"
            >
              AAPL (NASDAQ)
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Breadcrumb Navigation & Search Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
          <Link href="/market" className="hover:text-slate-200 transition">
            Market
          </Link>
          <span>/</span>
          <span className="text-slate-500">{cleanExchange}</span>
          <span>/</span>
          <span className="font-semibold text-white">{cleanSymbol}</span>
        </nav>

        <div className="w-full sm:w-80">
          <InstrumentSearch onSelect={handleSelectStock} selectedSymbol={cleanSymbol} />
        </div>
      </div>

      <DataFreshnessBanner
        snapshot={dataFreshness}
        isLoading={isLoadingFreshness && Boolean(canonicalInstrumentId)}
        error={freshnessError as Error | null}
      />

      {/* 1. Header & Market Summary */}
      <StockHeader
        symbol={cleanSymbol}
        exchange={cleanExchange}
        profile={profile}
        quote={quote}
        marketCap={
          financialAnalysis?.valuation.marketCap.value ??
          (profile?.sharesOutstanding != null && quote?.price != null
            ? profile.sharesOutstanding * quote.price
            : null)
        }
        currency={quote?.currency ?? profile?.currency}
        isLoadingQuote={isLoadingQuote}
        isRefetchingQuote={isRefetchingQuote}
        quoteError={quoteError as Error | null}
        onRefreshQuote={refetchQuote}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SourcePeriodChip
          source={financialAnalysis?.source}
          period={financialAnalysis?.analysisPeriod ?? analysisPeriod}
          retrievedAt={financialAnalysis?.retrievedAt}
          stale={financialAnalysis?.isStale}
        />
        <div className="flex rounded-xl border border-white/10 bg-slate-900 p-1 text-xs">
          {(['annual', 'quarterly', 'ttm'] as const).map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => setAnalysisPeriod(period)}
              className={`rounded-lg px-3 py-1.5 font-semibold capitalize ${
                analysisPeriod === period ? 'bg-sky-500 text-white' : 'text-slate-400'
              }`}
            >
              {period}
            </button>
          ))}
        </div>
      </div>
      {financialAnalysis?.scopeNote && (
        <p className="text-[11px] text-amber-300/80">{financialAnalysis.scopeNote}</p>
      )}

      {/* 2. Navigation Tab Bar */}
      <div className="overflow-x-auto pb-1 scrollbar-none">
        <nav className="flex space-x-1.5 rounded-2xl border border-white/10 bg-slate-900/80 p-1.5 shadow-xl backdrop-blur-xl min-w-max">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                    activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-sky-500/10 text-sky-400'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* 3. Section Content Rendering (Independent Loading & Error Isolation) */}
      <div className="flex flex-col gap-8">
        {/* TAB: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-8">
            {/* Interactive Chart */}
            <StockChart symbol={cleanSymbol} exchange={cleanExchange} />

            {/* Quick Two-Column Layout: Overview + Health Score */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <CompanyOverviewSection
                profile={profile}
                isLoading={isLoadingProfile}
                error={profileError as Error | null}
              />

              {financialAnalysis ? (
                <HealthScoreCard healthScore={financialAnalysis.healthScore} />
              ) : isLoadingFinancials ? (
                <div className="h-64 w-full animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />
              ) : (
                <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 text-xs text-slate-400 flex items-center justify-center">
                  Financial health score calculation requires audited annual filings.
                </div>
              )}
            </div>

            {/* Quick Valuation Snapshot */}
            {financialAnalysis && <ValuationSection analysis={financialAnalysis} quote={quote} />}

            {/* Quick Performance Highlights */}
            <SegmentSection symbol={cleanSymbol} exchange={cleanExchange} />
            <PerformanceSection symbol={cleanSymbol} exchange={cleanExchange} />
          </div>
        )}

        {/* TAB: FINANCIAL STATEMENTS */}
        {activeTab === 'financials' && (
          <div className="flex flex-col gap-6">
            {isLoadingFinancials ? (
              <div className="h-96 w-full animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />
            ) : financialsError || !financialAnalysis ? (
              <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-rose-300">
                <MissingDataMessage
                  title="Financial statements unavailable"
                  detail={
                    financialsError?.message ||
                    `Audited financial statement filings could not be retrieved for ${cleanSymbol}.`
                  }
                />
                <button
                  onClick={() => refetchFinancials()}
                  className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition"
                >
                  Retry Statements
                </button>
              </div>
            ) : (
              <>
                <QuarterlyAnalysisSection analysis={financialAnalysis} />
                <FinancialStatementsTable
                  analysis={financialAnalysis}
                  preferredPeriod={analysisPeriod}
                />
                <FinancialTrendChart
                  analysis={financialAnalysis}
                  periodType={analysisPeriod === 'quarterly' ? 'quarterly' : 'annual'}
                />
              </>
            )}
          </div>
        )}

        {/* TAB: RATIOS */}
        {activeTab === 'fundamentals' && (
          <div className="flex flex-col gap-6">
            {isLoadingFinancials ? (
              <div className="h-96 w-full animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />
            ) : financialsError || !financialAnalysis ? (
              <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-rose-300 text-xs">
                Financial ratios require reported income and balance sheet statements.
              </div>
            ) : (
              <>
                <FinancialMetricsGrid
                  analysis={financialAnalysis}
                  listingCurrency={quote?.currency ?? profile?.currency}
                />
                <FinancialTrendChart
                  analysis={financialAnalysis}
                  periodType={analysisPeriod === 'quarterly' ? 'quarterly' : 'annual'}
                />
                {financialAnalysis.healthScore && (
                  <HealthScoreCard healthScore={financialAnalysis.healthScore} />
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'shareholding' && (
          <ShareholdingSection symbol={cleanSymbol} exchange={cleanExchange} />
        )}

        {activeTab === 'actions' && (
          <CorporateActionsTimeline symbol={cleanSymbol} exchange={cleanExchange} />
        )}

        {/* TAB: VALUATION */}
        {activeTab === 'valuation' && (
          <div className="flex flex-col gap-6">
            {isLoadingFinancials ? (
              <div className="h-80 w-full animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />
            ) : financialsError || !financialAnalysis ? (
              <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-rose-300 text-xs">
                Valuation multiples require reported earnings and cash flows.
              </div>
            ) : (
              <>
                <ValuationSection analysis={financialAnalysis} quote={quote} />
                <ValuationHistoryChart symbol={cleanSymbol} exchange={cleanExchange} />
                <Link
                  href={`/valuation?symbol=${cleanSymbol}&exchange=${cleanExchange}`}
                  className="inline-flex rounded-lg border border-white/10 px-3 py-2 text-xs text-sky-300"
                >
                  Open Valuation Studio
                </Link>
              </>
            )}
          </div>
        )}

        {/* TAB: HISTORICAL PERFORMANCE */}
        {activeTab === 'performance' && (
          <div className="flex flex-col gap-6">
            <PerformanceSection symbol={cleanSymbol} exchange={cleanExchange} />
          </div>
        )}

        {/* TAB: NEWS */}
        {activeTab === 'news' && (
          <div className="flex flex-col gap-6">
            <StockNewsSection symbol={cleanSymbol} exchange={cleanExchange} />
            <StockAnnouncementsSection symbol={cleanSymbol} exchange={cleanExchange} />
          </div>
        )}

        {activeTab === 'risk' && (
          <CompanyRiskSection symbol={cleanSymbol} exchange={cleanExchange} />
        )}

        {/* TAB: AI RESEARCH */}
        {activeTab === 'ai' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-3">
              <CopilotSessionLink symbol={cleanSymbol} exchange={cleanExchange} />
              <Link
                href={`/risk?symbol=${cleanSymbol}&exchange=${cleanExchange}`}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200"
              >
                View red flags
              </Link>
            </div>
            <AiResearchPanel
              key={`${cleanSymbol}:${cleanExchange}`}
              symbol={cleanSymbol}
              exchange={cleanExchange}
            />
          </div>
        )}
      </div>
    </main>
  );
}
