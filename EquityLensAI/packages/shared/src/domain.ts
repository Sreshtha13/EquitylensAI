export const ASSET_TYPES = ['equity', 'etf', 'index', 'crypto', 'commodity', 'forex'] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export const MARKETS = [
  'nse',
  'bse',
  'us',
  'jp',
  'uk',
  'hk',
  'crypto',
  'commodity',
  'forex',
] as const;

export type Market = (typeof MARKETS)[number];

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
};

// ─── Phase 2: Shared market data contracts ───────────────────────────────────

/** Freshness level of a market data observation */
export type DataFreshness = 'live' | 'delayed' | 'eod' | 'historical' | 'stale' | 'unavailable';

/** Normalized instrument returned from search */
export type InstrumentSummary = {
  symbol: string;
  name: string;
  exchange: string;
  market: Market;
  assetType: AssetType;
  currency: string;
  /** Provider-internal token (opaque; do not display to users) */
  providerToken?: string | undefined;
  /** ISIN if available */
  isin?: string | undefined;
};

/** Normalized quote with explicit provenance */
export type NormalizedQuote = {
  symbol: string;
  name: string;
  exchange: string;
  market: Market;
  assetType: AssetType;
  currency: string;
  /** Last traded price — null if unavailable */
  price: number | null;
  /** Absolute change from previous close — null if unavailable */
  change: number | null;
  /** Percentage change from previous close — null if unavailable */
  changePercent: number | null;
  /** Open price for current session — null if unavailable */
  open: number | null;
  /** Day high — null if unavailable */
  high: number | null;
  /** Day low — null if unavailable */
  low: number | null;
  /** Previous close — null if unavailable */
  previousClose: number | null;
  /** Volume — null if unavailable (e.g. indices) */
  volume: number | null;
  /** Data provider identifier */
  source: string;
  /** ISO 8601 timestamp of the price observation */
  observedAt: string;
  /** ISO 8601 timestamp of when the backend retrieved this data */
  retrievedAt: string;
  freshness: DataFreshness;
  /** True if this is a cached value that may be older than the TTL */
  isStale: boolean;
};

/** A single OHLCV candle */
export type PriceCandle = {
  /** ISO 8601 timestamp (beginning of period) */
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Volume — null if not provided by the source (e.g. indices) */
  volume: number | null;
  /** Adjusted close — null unless provider explicitly supplies it */
  adjustedClose: number | null;
};

export const CANDLE_INTERVALS = [
  'ONE_MINUTE',
  'THREE_MINUTE',
  'FIVE_MINUTE',
  'TEN_MINUTE',
  'FIFTEEN_MINUTE',
  'THIRTY_MINUTE',
  'ONE_HOUR',
  'ONE_DAY',
] as const;

/** Supported candle intervals (verified against Angel One SmartAPI) */
export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** Normalized historical price result */
export type HistoricalPrices = {
  symbol: string;
  exchange: string;
  interval: CandleInterval;
  fromDate: string;
  toDate: string;
  candles: PriceCandle[];
  source: string;
  retrievedAt: string;
};

/** Market index snapshot */
export type IndexSnapshot = {
  name: string;
  symbol: string;
  value: number;
  change: number;
  changePercent: number;
  source: string;
  observedAt: string;
};

/** Market overview — only verified data, unsupported fields omitted */
export type MarketBreadth = {
  universe: string;
  advances: number | null;
  declines: number | null;
  unchanged: number | null;
  advanceDeclineRatio: number | null;
  weekHighs52: number | null;
  weekLows52: number | null;
  status: 'available' | 'unavailable';
  asOf: string | null;
};

export type MarketLeader = {
  symbol: string;
  exchange: string;
  name: string | null;
  changePercent: number | null;
  volume: number | null;
  lastPrice: number | null;
  freshness: DataFreshness;
};

export type MarketOverview = {
  market: Market;
  indices: IndexSnapshot[];
  breadth?: MarketBreadth;
  sectorPerformance?: Array<{ sector: string; changePercent: number | null; status: string }>;
  gainers?: MarketLeader[];
  losers?: MarketLeader[];
  volumeLeaders?: MarketLeader[];
  institutionalActivity?: {
    status: 'available' | 'unavailable';
    reportingDate: string | null;
    fiiNetInr: number | null;
    diiNetInr: number | null;
    note: string;
  };
  upcomingEarnings?: Array<{ symbol: string; exchange: string; eventDate: string; title: string }>;
  retrievedAt: string;
  source: string;
  freshness: DataFreshness;
  isStale: boolean;
};

// ─── Phase 3: Financial Data & Deterministic Financial Intelligence ──────────

/** Fiscal period type */
export type FiscalPeriodType = 'annual' | 'quarterly' | 'ttm';

/** Income Statement for one fiscal period */
export type IncomeStatement = {
  symbol: string;
  periodType: FiscalPeriodType;
  /** Fiscal year end date YYYY-MM-DD */
  periodEndDate: string;
  currency: string;
  totalRevenue: number | null;
  costOfRevenue: number | null;
  grossProfit: number | null;
  researchAndDevelopment: number | null;
  sellingGeneralAdministrative: number | null;
  totalOperatingExpenses: number | null;
  operatingIncome: number | null;
  interestExpense: number | null;
  totalOtherIncomeExpense: number | null;
  incomeBeforeTax: number | null;
  incomeTaxExpense: number | null;
  netIncome: number | null;
  basicEPS: number | null;
  dilutedEPS: number | null;
  basicSharesOutstanding: number | null;
  dilutedSharesOutstanding: number | null;
  ebitda: number | null;
  source: string;
  retrievedAt: string;
};

/** Balance Sheet for one fiscal period */
export type BalanceSheet = {
  symbol: string;
  periodType: FiscalPeriodType;
  periodEndDate: string;
  currency: string;
  cash: number | null;
  shortTermInvestments: number | null;
  netReceivables: number | null;
  inventory: number | null;
  totalCurrentAssets: number | null;
  longTermInvestments: number | null;
  propertyPlantEquipment: number | null;
  goodwill: number | null;
  intangibleAssets: number | null;
  totalAssets: number | null;
  shortTermDebt: number | null;
  accountsPayable: number | null;
  totalCurrentLiabilities: number | null;
  longTermDebt: number | null;
  totalLiabilities: number | null;
  retainedEarnings: number | null;
  totalStockholderEquity: number | null;
  source: string;
  retrievedAt: string;
};

/** Cash Flow Statement for one fiscal period */
export type CashFlowStatement = {
  symbol: string;
  periodType: FiscalPeriodType;
  periodEndDate: string;
  currency: string;
  netIncome: number | null;
  deprecationAndAmortization: number | null;
  changesInWorkingCapital: number | null;
  operatingCashFlow: number | null;
  capitalExpenditures: number | null;
  investingCashFlow: number | null;
  dividendsPaid: number | null;
  financingCashFlow: number | null;
  freeCashFlow: number | null;
  source: string;
  retrievedAt: string;
};

/** All financial statements for one period */
export type FinancialStatements = {
  symbol: string;
  periodType: FiscalPeriodType;
  periodEndDate: string;
  income: IncomeStatement;
  balanceSheet: BalanceSheet;
  cashFlow: CashFlowStatement;
  source: string;
  retrievedAt: string;
  isStale: boolean;
};

/** Multi-period financial history */
export type FinancialHistory = {
  symbol: string;
  periodType: FiscalPeriodType;
  periods: FinancialStatements[];
  source: string;
  retrievedAt: string;
};

/** A calculated metric with full provenance. value is null if inputs were insufficient. */
export type FinancialMetric = {
  value: number | null;
  /** Human-readable formula used e.g. "NetIncome / Revenue * 100" */
  formula: string;
  /** Unit of the result */
  unit: 'ratio' | 'percent' | 'currency' | 'x' | 'days';
  periodEndDate: string;
  isBlended: boolean | undefined;
};

export type ProfitabilityMetrics = {
  grossMargin: FinancialMetric;
  operatingMargin: FinancialMetric;
  netMargin: FinancialMetric;
  returnOnAssets: FinancialMetric;
  returnOnEquity: FinancialMetric;
  returnOnCapitalEmployed: FinancialMetric;
  ebitdaMargin: FinancialMetric;
};

export type LiquidityMetrics = {
  currentRatio: FinancialMetric;
  quickRatio: FinancialMetric;
  cashRatio: FinancialMetric;
  operatingCashFlowRatio: FinancialMetric;
};

export type LeverageMetrics = {
  debtToEquity: FinancialMetric;
  debtToAssets: FinancialMetric;
  equityMultiplier: FinancialMetric;
  interestCoverageRatio: FinancialMetric;
  netDebtToEbitda: FinancialMetric;
};

export type CashFlowMetrics = {
  freeCashFlowMargin: FinancialMetric;
  freeCashFlowYield: FinancialMetric;
  operatingCashFlowToNetIncome: FinancialMetric;
  capexToRevenue: FinancialMetric;
};

export type GrowthMetrics = {
  revenueGrowthYoY: FinancialMetric;
  grossProfitGrowthYoY: FinancialMetric;
  operatingIncomeGrowthYoY: FinancialMetric;
  netIncomeGrowthYoY: FinancialMetric;
  epsGrowthYoY: FinancialMetric;
  freeCashFlowGrowthYoY: FinancialMetric;
  revenueCAGR: FinancialMetric | null;
};

export type ValuationMetrics = {
  peRatio: FinancialMetric;
  forwardPE: FinancialMetric;
  priceToSales: FinancialMetric;
  priceToBook: FinancialMetric;
  evToEbitda: FinancialMetric;
  evToRevenue: FinancialMetric;
  priceToFreeCashFlow: FinancialMetric;
  marketCap: FinancialMetric;
  enterpriseValue: FinancialMetric;
};

export type HealthScoreDimension = {
  name: string;
  score: number;
  maxScore: number;
  rationale: string;
  keyMetrics: string[];
};

export type FinancialHealthScore = {
  symbol: string;
  overallScore: number;
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'F';
  summary: string;
  dimensions: {
    profitability: HealthScoreDimension;
    liquidity: HealthScoreDimension;
    leverage: HealthScoreDimension;
    cashFlow: HealthScoreDimension;
    growth: HealthScoreDimension;
  };
  dataQualityWarnings: string[];
  asOfPeriod: string;
  scoredAt: string;
};

export type FinancialAnalysisPeriod = 'annual' | 'quarterly' | 'ttm';

export type StatementScopeStatus = 'unverified' | 'consolidated' | 'standalone';

export type ValuationHistoryPoint = {
  periodEndDate: string;
  price: number | null;
  peRatio: number | null;
  priceToBook: number | null;
  evToEbitda: number | null;
  peNotMeaningful: boolean;
};

export type ValuationHistoryResponse = {
  symbol: string;
  exchange: string;
  currency: string;
  source: string;
  retrievedAt: string;
  isStale: boolean;
  points: ValuationHistoryPoint[];
};

export type ShareholdingPatternBreakdown = {
  promoterPercent: number | null;
  fiiPercent: number | null;
  diiPercent: number | null;
  publicPercent: number | null;
  asOfDate: string | null;
};

export type ShareholdingResearchResponse = {
  instrumentId: string | null;
  symbol: string;
  exchange: string;
  availability: 'structured' | 'announcements_only' | 'unavailable';
  structuredPattern: ShareholdingPatternBreakdown | null;
  relatedAnnouncements: Array<{
    id: string;
    title: string;
    publishedAt: string;
    source: string;
    category: string;
    url: string | null;
  }>;
  disclaimer: string;
  retrievedAt: string;
};

export type CorporateActionItem = {
  id: string;
  actionType: string;
  announcementDate: string | null;
  exDate: string | null;
  recordDate: string | null;
  effectiveDate: string | null;
  ratioNumerator: number | null;
  ratioDenominator: number | null;
  amountPerShare: number | null;
  currency: string | null;
  title?: string | null;
  sourceUrl?: string | null;
};

export type CorporateActionsResearchResponse = {
  instrumentId: string | null;
  symbol: string;
  exchange: string;
  items: CorporateActionItem[];
  source: 'corporate_actions' | 'announcements' | 'unavailable';
  retrievedAt: string;
};

export type SegmentFinancialsResponse = {
  symbol: string;
  exchange: string;
  availability: 'unavailable' | 'available';
  segments: Array<{
    name: string;
    revenue: number | null;
    operatingProfit: number | null;
    periodEndDate: string | null;
  }>;
  disclaimer: string;
  retrievedAt: string;
};

export type BenchmarkHistoryResponse = {
  symbol: string;
  name: string;
  candles: Array<{ timestamp: string; close: number }>;
  source: string;
  retrievedAt: string;
};

/** Fully assembled financial analysis for one symbol */
export type FinancialAnalysis = {
  symbol: string;
  name: string;
  currency: string;
  latestAnnual: FinancialStatements;
  ttm: FinancialStatements | null;
  annualHistory: FinancialStatements[];
  quarterlyHistory: FinancialStatements[];
  profitability: ProfitabilityMetrics;
  liquidity: LiquidityMetrics;
  leverage: LeverageMetrics;
  cashFlow: CashFlowMetrics;
  growth: GrowthMetrics;
  valuation: ValuationMetrics;
  healthScore: FinancialHealthScore;
  source: string;
  retrievedAt: string;
  isStale: boolean;
  analysisPeriod?: FinancialAnalysisPeriod;
  statementScope?: StatementScopeStatus;
  scopeNote?: string;
};

// ─── Phase 6: Authentication, User Profiles, Watchlists, Favorites & Preferences ───

export type AuthUser = {
  id: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  emailConfirmed?: boolean;
  createdAt: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number | null;
  tokenType?: string;
};

export type UserProfile = {
  id: string;
  authUserId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export const SUPPORTED_EXCHANGES = ['NSE', 'BSE', 'US'] as const;
export type SupportedExchange = (typeof SUPPORTED_EXCHANGES)[number];

export const SUPPORTED_CURRENCIES = ['INR', 'USD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const SUPPORTED_PERIODS = ['annual', 'ttm'] as const;
export type SupportedPeriod = (typeof SUPPORTED_PERIODS)[number];

export const SUPPORTED_LANDING_PAGES = [
  '/watchlists',
  '/market',
  '/screener',
  '/research',
  '/favorites',
] as const;
export type SupportedLandingPage = (typeof SUPPORTED_LANDING_PAGES)[number];

export const THEME_OPTIONS = ['dark', 'light', 'system'] as const;
export type ThemeOption = (typeof THEME_OPTIONS)[number];

export const TABLE_DENSITY_OPTIONS = ['compact', 'comfortable'] as const;
export type TableDensityOption = (typeof TABLE_DENSITY_OPTIONS)[number];

export type UserPreferences = {
  userId: string;
  defaultExchange: SupportedExchange;
  preferredCurrency: SupportedCurrency;
  preferredPeriod: SupportedPeriod;
  defaultLandingPage: SupportedLandingPage;
  theme: ThemeOption;
  tableDensity: TableDensityOption;
  updatedAt: string;
};

export type WatchlistSummary = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type WatchlistItemWithQuote = {
  id: string;
  watchlistId: string;
  symbol: string;
  exchange: string;
  name: string;
  assetType: AssetType;
  currency: string;
  addedAt: string;
  sortOrder: number;
  quote: NormalizedQuote | null;
};

export type WatchlistDetail = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  items: WatchlistItemWithQuote[];
};

export type FavoriteItemWithQuote = {
  id: string;
  userId: string;
  symbol: string;
  exchange: string;
  name: string;
  assetType: AssetType;
  currency: string;
  addedAt: string;
  quote: NormalizedQuote | null;
};

// ─── Phase 7: Stock Detail & Company Intelligence ──────────────────────────

/** Verified company profile information */
export type CompanyProfile = {
  symbol: string;
  name: string;
  exchange: string;
  market: Market;
  assetType: AssetType;
  currency: string;
  isin: string | null;
  sector: string | null;
  industry: string | null;
  description: string | null;
  website: string | null;
  headquarters: string | null;
  employees: number | null;
  sharesOutstanding: number | null;
  floatShares: number | null;
  fiscalYearEnd: string | null;
  source: string;
  retrievedAt: string;
};

export const PERFORMANCE_PERIODS = ['1M', '3M', '6M', '1Y', '3Y', '5Y', 'MAX'] as const;
export type PerformancePeriodCode = (typeof PERFORMANCE_PERIODS)[number];

/** Calculated historical performance metrics for a specific window */
export type HistoricalPerformancePeriod = {
  period: PerformancePeriodCode;
  label: string;
  startDate: string;
  endDate: string;
  startPrice: number;
  endPrice: number;
  cumulativeReturnPercent: number;
  annualizedReturnPercent: number | null;
  annualizedVolatilityPercent: number | null;
  maxDrawdownPercent: number | null;
  high: number;
  low: number;
  observations: number;
  priceType: 'adjusted' | 'unadjusted';
  isSufficient: boolean;
};

/** Full multi-period performance intelligence */
export type StockPerformanceResponse = {
  symbol: string;
  exchange: string;
  source: string;
  retrievedAt: string;
  periods: HistoricalPerformancePeriod[];
  methodology: {
    cumulativeReturn: string;
    annualizedReturn: string;
    volatility: string;
    maxDrawdown: string;
    disclaimer: string;
  };
};

// ─── Phase 8: Market News, Corporate Announcements & Event Intelligence ────

export const SOURCE_TYPES = [
  'official_exchange',
  'news_publisher',
  'company_ir',
  'regulatory',
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const ANNOUNCEMENT_CATEGORIES = [
  'financial_results',
  'board_meetings',
  'dividend',
  'bonus_issue',
  'stock_split',
  'rights_issue',
  'fundraising',
  'mergers_acquisitions',
  'shareholding_pattern',
  'management_changes',
  'credit_rating',
  'governance',
  'regulatory',
  'updates',
  'general',
] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export type CompanyAssociation = {
  symbol: string;
  exchange: string;
  companyName?: string;
  confidence: number;
  method: 'isin' | 'token' | 'symbol_exchange' | 'symbol_exact' | 'name_match';
};

export type GroundedAiSummary = {
  summary: string;
  keyPoints?: string[];
  sentiment?: 'positive' | 'negative' | 'neutral' | 'unspecified';
  generatedAt: string;
  model: string;
  isHeadlineOnly: boolean;
  disclaimer: string;
};

/** Normalized market news item from verified news publishers */
export type NewsItem = {
  id: string;
  providerId: string;
  externalId?: string | null;
  title: string;
  canonicalUrl: string;
  sourceName: string;
  sourceType: SourceType;
  publishedAt: string | null;
  retrievedAt: string;
  language?: string | null;
  contentExcerpt?: string | null;
  category?: string | null;
  symbols: CompanyAssociation[];
  aiSummary?: GroundedAiSummary | null;
};

/** Verified official corporate announcement from stock exchanges or company filings */
export type CorporateAnnouncement = {
  id: string;
  providerId: string;
  externalId?: string | null;
  symbol: string;
  companyName: string;
  exchange: string;
  isin?: string | null;
  title: string;
  category: AnnouncementCategory;
  description: string | null;
  publishedAt: string;
  receivedAt?: string | null;
  sourceUrl: string;
  documentUrl?: string | null;
  fileSize?: string | null;
  retrievedAt: string;
  aiSummary?: GroundedAiSummary | null;
};

export type NewsFeedResponse = {
  items: NewsItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
  freshness: {
    lastRetrievedAt: string;
    provider: string;
    isStale: boolean;
  };
};

export type AnnouncementsFeedResponse = {
  items: CorporateAnnouncement[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
  freshness: {
    lastRetrievedAt: string;
    provider: string;
    isStale: boolean;
  };
};

export type WatchlistNewsResponse = {
  items: NewsItem[];
  symbolsWatched: string[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
  };
  freshness: {
    lastRetrievedAt: string;
    provider: string;
    isStale: boolean;
  };
};

export type ProviderHealthInfo = {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'unavailable';
  lastSuccessAt: string | null;
  lastError: string | null;
  coverage: string;
};

export type NewsIngestionStatus = {
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  status: 'idle' | 'running' | 'success' | 'failed';
  itemsRetrieved: number;
  itemsInserted: number;
  duplicatesCount: number;
  providers: ProviderHealthInfo[];
};

// ==========================================
// Phase 9: Alerts & Notifications System
// ==========================================

export const ALERT_TYPES = [
  'price',
  'percentage_change',
  'volume',
  'financial_metric',
  'announcement',
  'news',
  'corporate_event',
  'watchlist_metric',
] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const PRICE_CONDITIONS = [
  'rises_above',
  'falls_below',
  'crosses_above',
  'crosses_below',
] as const;
export type PriceCondition = (typeof PRICE_CONDITIONS)[number];

export const PERCENTAGE_CHANGE_PERIODS = ['1d', '1w', '1m'] as const;
export type PercentageChangePeriod = (typeof PERCENTAGE_CHANGE_PERIODS)[number];

export const PERCENTAGE_DIRECTIONS = ['up', 'down', 'any'] as const;
export type PercentageDirection = (typeof PERCENTAGE_DIRECTIONS)[number];

export const FINANCIAL_ALERT_METRICS = [
  'roe',
  'roce',
  'debtToEquity',
  'operatingMargin',
  'netMargin',
  'freeCashFlow',
  'peRatio',
  'pbRatio',
  'currentRatio',
] as const;
export type FinancialAlertMetric = (typeof FINANCIAL_ALERT_METRICS)[number];

export const COMPARISON_OPERATORS = ['gt', 'lt', 'gte', 'lte'] as const;
export type ComparisonOperator = (typeof COMPARISON_OPERATORS)[number];

export type PriceAlertConfig = {
  condition: PriceCondition;
  targetPrice: number;
  currency?: string | undefined;
};

export type PercentageChangeAlertConfig = {
  period: PercentageChangePeriod;
  targetPercent: number;
  direction: PercentageDirection;
};

export type VolumeAlertConfig = {
  condition: 'exceeds';
  targetVolume: number;
};

export type FinancialMetricAlertConfig = {
  metric: FinancialAlertMetric;
  operator: ComparisonOperator;
  thresholdValue: number;
  periodType?: 'annual' | 'quarterly' | 'ttm' | undefined;
};

export type AnnouncementAlertConfig = {
  scope: 'stock' | 'watchlist';
  categories?: AnnouncementCategory[] | undefined;
};

export type NewsAlertConfig = {
  scope: 'stock' | 'watchlist';
  keywords?: string[] | undefined;
};

export type CorporateEventAlertConfig = {
  eventTypes?: string[] | undefined;
  daysBefore?: number | undefined;
};

export type WatchlistMetricAlertConfig = {
  metric: 'pe_ratio' | 'market_cap';
  operator: ComparisonOperator;
  thresholdValue: number;
};

export type AlertRuleConfig =
  | ({ type: 'price' } & PriceAlertConfig)
  | ({ type: 'percentage_change' } & PercentageChangeAlertConfig)
  | ({ type: 'volume' } & VolumeAlertConfig)
  | ({ type: 'financial_metric' } & FinancialMetricAlertConfig)
  | ({ type: 'announcement' } & AnnouncementAlertConfig)
  | ({ type: 'news' } & NewsAlertConfig)
  | ({ type: 'corporate_event' } & CorporateEventAlertConfig)
  | ({ type: 'watchlist_metric' } & WatchlistMetricAlertConfig);

export type AlertRule = {
  id: string;
  userId: string;
  name: string;
  alertType: AlertType;
  symbol: string | null;
  exchange: SupportedExchange | null;
  ruleConfig: AlertRuleConfig;
  enabled: boolean;
  cooldownMinutes: number;
  lastEvaluatedAt: string | null;
  lastObservationAt: string | null;
  lastObservedValue: number | null;
  lastTriggeredAt: string | null;
  lastState: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AlertEvent = {
  id: string;
  ruleId: string;
  userId: string;
  alertType: AlertType;
  symbol: string | null;
  exchange: SupportedExchange | null;
  triggerTimestamp: string;
  observedValue: number | null;
  thresholdContext: Record<string, unknown>;
  source: string;
  deduplicationKey: string;
  status: 'triggered' | 'acknowledged' | 'failed';
  createdAt: string;
};

export const NOTIFICATION_CATEGORIES = [
  'price_alert',
  'percentage_alert',
  'volume_alert',
  'financial_alert',
  'announcement_alert',
  'news_alert',
  'corporate_event_alert',
  'watchlist_alert',
  'system',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export type AppNotification = {
  id: string;
  userId: string;
  alertEventId?: string | null;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  readAt?: string | null;
  symbol?: string | null;
  exchange?: SupportedExchange | null;
  sourceUrl?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type UserAlertPreferences = {
  userId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  emailAddress?: string | null;
  priceAlerts: boolean;
  percentageAlerts: boolean;
  volumeAlerts: boolean;
  financialAlerts: boolean;
  announcementAlerts: boolean;
  newsAlerts: boolean;
  digestFrequency: 'realtime' | 'daily' | 'off';
  updatedAt: string;
};

// ─── Phase 10: Portfolio Tracking & Investment Performance Analytics ─────────

export const PORTFOLIO_TRANSACTION_TYPES = [
  'BUY',
  'SELL',
  'DIVIDEND',
  'FEE',
  'DEPOSIT',
  'WITHDRAWAL',
  'SPLIT',
] as const;
export type PortfolioTransactionType = (typeof PORTFOLIO_TRANSACTION_TYPES)[number];

export const PORTFOLIO_PERFORMANCE_RANGES = ['1M', '3M', '6M', '1Y', '3Y', 'ALL'] as const;
export type PortfolioPerformanceRange = (typeof PORTFOLIO_PERFORMANCE_RANGES)[number];

export type Portfolio = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  baseCurrency: SupportedCurrency;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export const PORTFOLIO_INSTRUMENT_KINDS = [
  'equity',
  'etf',
  'mutual_fund',
  'cash',
  'other',
] as const;
export type PortfolioInstrumentKind = (typeof PORTFOLIO_INSTRUMENT_KINDS)[number];

export type PortfolioTransaction = {
  id: string;
  portfolioId: string;
  type: PortfolioTransactionType;
  symbol: string | null;
  exchange: SupportedExchange | null;
  quantity: number;
  price: number;
  currency: SupportedCurrency;
  fees: number;
  taxes: number;
  totalAmount: number;
  tradeDate: string;
  settlementDate?: string | null;
  notes?: string | null;
  splitRatio?: number | null;
  externalReference?: string | null;
  brokerAccountId?: string | null;
  instrumentKind?: PortfolioInstrumentKind;
  transactionSource?: 'manual' | 'import' | 'broker_feed';
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type FxStatus = 'VERIFIED' | 'STALE' | 'UNAVAILABLE' | 'INVALID';

export type PortfolioHolding = {
  symbol: string;
  exchange: SupportedExchange;
  name: string;
  assetType: AssetType;
  quantity: number;
  averageBuyPrice: number;
  totalCostBasis: number;
  currentPrice: number | null;
  currency: string;
  originalCurrency: string;
  originalCurrentPrice: number | null;
  originalMarketValue: number | null;
  originalCostBasis: number;
  marketValue: number | null;
  unrealizedPnL: number | null;
  unrealizedPnLPercent: number | null;
  realizedPnL: number;
  dividendIncome: number;
  allocationPercent: number | null;
  quoteFreshness: DataFreshness;
  quoteSource: string | null;
  quoteObservedAt: string | null;
  isStale: boolean;
  unpriced: boolean;
  fxStatus: FxStatus;
  fxRate: number | null;
  fxSource: string | null;
  fxObservedAt: string | null;
};

export type PortfolioSummary = {
  portfolioId: string;
  name: string;
  baseCurrency: SupportedCurrency;
  holdingsCount: number;
  totalCostBasis: number;
  currentHoldingsValue: number | null;
  cashBalance: number;
  totalPortfolioValue: number | null;
  unrealizedPnL: number | null;
  unrealizedPnLPercent: number | null;
  realizedPnL: number;
  totalDividends: number;
  totalFees: number;
  totalReturn: number | null;
  totalReturnPercent: number | null;
  netDeposits: number;
  valuationStatus: 'complete' | 'partial' | 'empty' | 'unavailable';
  valuationCoveragePercent: number;
  unpricedHoldingsCount: number;
  lastValuationAt: string;
  fxStatus: FxStatus;
  fxUnavailableHoldingsCount: number;
};

export type PortfolioAllocation = {
  portfolioId: string;
  assetAllocation: Array<{
    category: string;
    marketValue: number;
    percentage: number;
  }>;
  sectorAllocation: Array<{
    sector: string;
    marketValue: number;
    percentage: number;
  }>;
  concentration: {
    topHoldingWeight: number | null;
    top5HoldingsWeight: number | null;
    top10HoldingsWeight?: number | null;
    totalHoldings: number;
  };
  sectorCoveragePercent: number;
  unclassifiedValue: number;
};

export type PortfolioPerformancePoint = {
  date: string;
  portfolioValue: number;
  investedCapital: number;
  benchmarkValue?: number | null;
  benchmarkReturnPercent?: number | null;
  portfolioReturnPercent?: number | null;
};

export type PortfolioPerformance = {
  portfolioId: string;
  timeRange: PortfolioPerformanceRange;
  history: PortfolioPerformancePoint[];
  metrics: {
    startValue: number;
    endValue: number;
    netCashFlow: number;
    totalReturn: number;
    totalReturnPercent: number;
    annualizedReturnPercent?: number | null;
    benchmarkSymbol: string;
    benchmarkName: string;
    benchmarkReturnPercent?: number | null;
    alpha?: number | null;
  };
  valuationCoveragePercent: number;
  calculationNotes: string[];
};

export type PortfolioSnapshot = {
  id: string;
  portfolioId: string;
  valuationDate: string;
  holdingsValue: number;
  cashBalance: number;
  totalValue: number;
  totalCostBasis: number;
  realizedPnL: number;
  unrealizedPnL: number;
  currency: SupportedCurrency;
  coveragePercent: number;
  createdAt: string;
};

export type PortfolioXirrResult = {
  portfolioId: string;
  status: 'ok' | 'insufficient_flows' | 'non_converged' | 'invalid_flows';
  xirrPercent: number | null;
  cashFlowCount: number;
  firstFlowDate: string | null;
  lastFlowDate: string | null;
  terminalValueIncluded: boolean;
  calculationDate: string;
  message?: string;
};

export type PortfolioTwrResult = {
  portfolioId: string;
  timeRange: PortfolioPerformanceRange;
  status: 'ok' | 'insufficient_data' | 'partial';
  twrPercent: number | null;
  linkedPeriodCount: number;
  coveragePercent: number;
  calculationNotes: string[];
};

export type BrokerAccount = {
  id: string;
  userId: string;
  portfolioId: string;
  brokerName: string;
  accountLabel: string | null;
  accountNumberMasked: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DividendEvent = {
  id: string;
  instrumentId: string | null;
  symbol: string;
  exchange: string;
  status: 'announced' | 'ex_dividend' | 'payable' | 'received' | 'cancelled';
  dividendPerShare: number | null;
  exDate: string | null;
  recordDate: string | null;
  paymentDate: string | null;
  currency: string;
  sourceProvider: string;
  sourceReference: string | null;
  ingestedAt: string;
};

export type DividendReceipt = {
  id: string;
  userId: string;
  portfolioId: string;
  transactionId: string | null;
  dividendEventId: string | null;
  symbol: string;
  exchange: string;
  quantityEligible: number;
  amountReceived: number;
  receivedDate: string;
  currency: string;
  createdAt: string;
};

export type TaxRuleVersion = {
  id: string;
  versionCode: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  rules: Record<string, unknown>;
  createdAt: string;
};

export const INVESTMENT_EVENT_TYPES = [
  'earnings',
  'quarterly_results',
  'dividend',
  'bonus_issue',
  'stock_split',
  'rights_issue',
  'buyback',
  'merger',
  'demerger',
  'agm',
  'egm',
  'board_meeting',
  'record_date',
  'ex_date',
  'other',
] as const;
export type InvestmentEventType = (typeof INVESTMENT_EVENT_TYPES)[number];

export type InvestmentEvent = {
  id: string;
  instrumentId: string | null;
  symbol: string;
  exchange: string;
  eventType: InvestmentEventType;
  title: string;
  description: string | null;
  eventDate: string;
  eventDateConfirmed: boolean;
  eventStatus: 'scheduled' | 'completed' | 'cancelled' | 'estimated';
  sourceProvider: string;
  sourceReference: string | null;
  sourceUrl?: string | null;
  verificationStatus: 'verified' | 'unverified' | 'provider';
  timezone: string;
  ingestedAt: string;
  updatedAt: string;
};

export type EventSubscription = {
  id: string;
  userId: string;
  symbol: string;
  exchange: string;
  eventTypes: InvestmentEventType[];
  enabled: boolean;
  createdAt: string;
};

export type EventReminder = {
  id: string;
  userId: string;
  eventId: string;
  remindAt: string;
  delivered: boolean;
  createdAt: string;
};

export type PortfolioImportBatch = {
  id: string;
  userId: string;
  portfolioId: string;
  brokerAccountId: string | null;
  status: 'preview' | 'committed' | 'failed' | 'reconciled';
  fileName: string | null;
  totalRows: number;
  validRows: number;
  reconciliation: Record<string, unknown>;
  createdAt: string;
};

// ─── Phase 11: Advanced Stock Screener & Saved Strategies ────────────────────

export const SCREENER_METRIC_DOMAINS = [
  'profitability',
  'growth',
  'valuation',
  'leverage',
  'liquidity',
  'cash_flow',
  'financial_health',
  'classification',
  'size',
  'performance',
] as const;
export type ScreenerMetricDomain = (typeof SCREENER_METRIC_DOMAINS)[number];

export const SCREENER_SUPPORTED_METRICS = [
  'roe',
  'roa',
  'roce',
  'gross_margin',
  'operating_margin',
  'net_margin',
  'debt_to_equity',
  'current_ratio',
  'quick_ratio',
  'interest_coverage',
  'revenue_growth',
  'net_income_growth',
  'eps_growth',
  'free_cash_flow_margin',
  'pe_ratio',
  'price_to_book',
  'price_to_sales',
  'ev_to_ebitda',
  'financial_health_score',
  'market_cap',
  'return_1y',
  'return_3y',
  'sector',
  'industry',
] as const;
export type ScreenerMetric = (typeof SCREENER_SUPPORTED_METRICS)[number];

export const SCREENER_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
] as const;
export type ScreenerOperator = (typeof SCREENER_OPERATORS)[number];
export type ScreenerPeriod = SupportedPeriod;

export type ScreenerCondition = {
  id?: string | undefined;
  field: ScreenerMetric;
  operator: ScreenerOperator;
  value: number | string;
  upperValue?: number | null | undefined;
};

export type ScreenerFilterGroup = {
  id?: string | undefined;
  logic: 'AND' | 'OR';
  conditions: Array<ScreenerCondition | ScreenerFilterGroup>;
};

export type ScreenerStrategyDefinition = {
  schemaVersion: 1;
  rootGroup: ScreenerFilterGroup;
  exchange?: SupportedExchange | null;
  period: SupportedPeriod;
  sort: {
    field: string | null;
    direction: 'asc' | 'desc';
  };
  selectedColumns?: string[];
};

export type SavedScreen = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  definition: ScreenerStrategyDefinition;
  lastRunAt: string | null;
  lastResultCount: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ScreenerTemplateCategory =
  | 'quality'
  | 'value'
  | 'growth'
  | 'conservative'
  | 'cash_flow'
  | 'health';

export type ScreenerTemplate = {
  id: string;
  name: string;
  description: string;
  category: ScreenerTemplateCategory;
  definition: ScreenerStrategyDefinition;
  highlights: string[];
  assumptions: string;
};

export type ScreenerRunRecord = {
  id: string;
  userId: string;
  savedScreenId?: string | null;
  definition: ScreenerStrategyDefinition;
  resultCount: number;
  durationMs: number;
  executedAt: string;
  calculationVersion?: string;
  universeVersion?: string;
  resultSnapshot?: unknown;
  coverage: {
    indexedCompanies: number;
    staleIndexedCompanies: number;
    expectedCompanies: number;
    refreshCompleted: boolean;
    refreshedAt: string | null;
    isPartial: boolean;
  };
  warnings: string[];
};

export type ScreenerMetricCatalogItem = {
  id: ScreenerMetric;
  label: string;
  description: string;
  category: ScreenerMetricDomain;
  unit: 'percent' | 'ratio' | 'score' | 'currency' | 'text';
  valueType?: 'number' | 'text';
  aliases: readonly string[];
  analysisPath: string;
  periods: readonly SupportedPeriod[];
  minimum: number;
  maximum: number;
  availableInFinancialAnalysis: boolean;
  availableForScreenerExecution: boolean;
  statementScope: string;
  missingDataBehavior: string;
};

// ─── Phase 12: Comparative Company Analysis & Peer Benchmarking ─────────────

export type ComparisonCompanyTarget = {
  symbol: string;
  exchange: string;
};

export type ComparisonCompanySummary = {
  symbol: string;
  exchange: string;
  name: string;
  currency: string;
  statementCurrency?: string | null;
  marketCap: number | null;
  price: number | null;
  quoteObservedAt: string | null;
  sector: string | null;
  industry: string | null;
  description: string | null;
  isStale: boolean;
};

export type CompanyComparisonMetricRow = {
  metricId: string;
  label: string;
  category: string;
  unit: 'percent' | 'ratio' | 'score' | 'currency' | 'number';
  description: string;
  values: Record<string, number | null>;
};

export type CompanyComparisonRequest = {
  symbols: ComparisonCompanyTarget[];
  period?: SupportedPeriod | 'quarterly' | undefined;
  scope?: 'consolidated' | 'standalone' | undefined;
  metrics?: string[] | undefined;
};

export type CompanyComparisonResult = {
  companies: ComparisonCompanySummary[];
  period: SupportedPeriod | 'quarterly';
  scope: 'consolidated' | 'standalone';
  metricsRows: CompanyComparisonMetricRow[];
  retrievedAt: string;
  warnings: string[];
};

export type SuggestedPeer = {
  symbol: string;
  exchange: string;
  name: string;
  sector: string | null;
  industry: string | null;
  marketCap: number | null;
  matchScore: number;
  matchRationale: string;
};

export type PeerDiscoveryResult = {
  baseCompany: {
    symbol: string;
    exchange: string;
    name: string;
    sector: string | null;
    industry: string | null;
  };
  peers: SuggestedPeer[];
  matchingMethod: 'industry_exact' | 'sector_match' | 'market_cap_tier' | 'manual';
  warnings: string[];
};

export type BenchmarkMetricStat = {
  metricId: string;
  label: string;
  unit: string;
  sampleSize: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  ranks: Record<
    string,
    {
      value: number | null;
      rank: number | null;
      percentile: number | null;
      diffFromMedian: number | null;
      diffFromMean: number | null;
    }
  >;
};

export type PeerBenchmarkResponse = {
  symbols: string[];
  period: SupportedPeriod | 'quarterly';
  benchmarks: BenchmarkMetricStat[];
  calculatedAt: string;
  warnings: string[];
};

export type HistoricalFinancialPoint = {
  periodEndDate: string;
  fiscalYear?: string | undefined;
  revenue: number | null;
  netIncome: number | null;
  operatingMargin: number | null;
  roe: number | null;
  debtToEquity: number | null;
  freeCashFlow: number | null;
};

export type NormalizedPricePoint = {
  date: string;
  values: Record<string, number | null>;
};

export type HistoricalComparisonResult = {
  period: SupportedPeriod | 'quarterly';
  financialTrends: Record<string, HistoricalFinancialPoint[]>;
  pricePerformance: {
    interval: '1M' | '3M' | '6M' | '1Y' | '5Y';
    startDate: string;
    endDate: string;
    points: NormalizedPricePoint[];
    summaryReturns: Record<string, number | null>;
  };
};

export type AiComparisonSection = {
  title: string;
  content: string;
  evidenceIds: string[];
};

export type AiComparisonAnalysis = {
  summary: string;
  sections: AiComparisonSection[];
  disclaimer: string;
  model: string;
  generatedAt: string;
};

export type SavedComparison = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  symbols: ComparisonCompanyTarget[];
  metrics?: string[] | undefined;
  period: SupportedPeriod | 'quarterly';
  scope: 'consolidated' | 'standalone';
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
};

// ─── Phase 13: Research Workbench, Investment Reports & Exportable Analysis ──

export const RESEARCH_PROJECT_STATUSES = [
  'draft',
  'in_progress',
  'ready_for_review',
  'finalized',
  'archived',
] as const;
export type ResearchProjectStatus = (typeof RESEARCH_PROJECT_STATUSES)[number];

export const RESEARCH_REPORT_STATUSES = [
  'draft',
  'in_progress',
  'ready_for_review',
  'finalized',
  'archived',
] as const;
export type ResearchReportStatus = (typeof RESEARCH_REPORT_STATUSES)[number];

export const REPORT_TEMPLATE_IDS = [
  'fundamental_analysis',
  'financial_statement_review',
  'valuation_multiples',
  'peer_comparison',
  'growth_profitability',
  'financial_risk',
  'announcement_impact',
  'comprehensive_research',
] as const;
export type ReportTemplateId = (typeof REPORT_TEMPLATE_IDS)[number];

export const REPORT_SECTION_TYPES = [
  'cover_metadata',
  'executive_summary',
  'company_profile',
  'market_overview',
  'financial_analysis',
  'income_statement_review',
  'balance_sheet_review',
  'cash_flow_review',
  'quarterly_analysis',
  'profitability_analysis',
  'growth_analysis',
  'valuation_analysis',
  'comparative_analysis',
  'news_and_developments',
  'bull_bear_analysis',
  'risks_and_uncertainties',
  'red_flag_review',
  'research_notes',
  'conclusion_open_questions',
  'sources_and_methodology',
  'custom',
] as const;
export type ReportSectionType = (typeof REPORT_SECTION_TYPES)[number];

export const NOTE_TAGS = ['observation', 'assumption', 'question', 'risk'] as const;
export type NoteTag = (typeof NOTE_TAGS)[number];

export const EVIDENCE_TYPES = [
  'quote',
  'financial_statement',
  'financial_ratio',
  'health_score',
  'company_profile',
  'peer_benchmark',
  'corporate_announcement',
  'news_item',
  'user_note',
] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export type ResearchEvidenceItem = {
  id: string;
  evidenceType: EvidenceType;
  title: string;
  sourceReference: string;
  sourceUrl?: string | null | undefined;
  observedAt?: string | null | undefined;
  reportingPeriod?: string | null | undefined;
  currency?: string | null | undefined;
  units?: string | null | undefined;
  value?: string | number | boolean | null | undefined;
  metadata?: Record<string, unknown> | undefined;
};

export type ResearchReportSection = {
  id: string;
  sectionType: ReportSectionType;
  title: string;
  content: string;
  structuredData?: Record<string, unknown> | undefined;
  position: number;
  status: 'draft' | 'reviewed' | 'final';
  generatedBy: 'system' | 'ai' | 'user';
  evidenceIds: string[];
  updatedAt: string;
};

export type ResearchNote = {
  id: string;
  researchProjectId: string;
  reportId?: string | null | undefined;
  sectionId?: string | null | undefined;
  userId: string;
  tag: NoteTag;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type ResearchReport = {
  id: string;
  researchProjectId: string;
  userId: string;
  title: string;
  templateId: ReportTemplateId | string;
  status: ResearchReportStatus;
  schemaVersion: number;
  sections: ResearchReportSection[];
  evidence: ResearchEvidenceItem[];
  notes: ResearchNote[];
  version: number;
  createdAt: string;
  updatedAt: string;
  generatedAt?: string | null | undefined;
  lastRefreshedAt?: string | null | undefined;
};

export type ResearchReportVersion = {
  id: string;
  reportId: string;
  versionNumber: number;
  contentSnapshot: {
    title: string;
    templateId: string;
    sections: ResearchReportSection[];
    evidence: ResearchEvidenceItem[];
    notes: ResearchNote[];
  };
  summaryNotes?: string | null | undefined;
  createdAt: string;
  createdBy: string;
};

export type ResearchProject = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  symbol: string;
  exchange: string;
  companyName: string;
  status: ResearchProjectStatus;
  reportsCount?: number | undefined;
  notesCount?: number | undefined;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null | undefined;
};

export type ReportTemplateDefinition = {
  id: ReportTemplateId;
  name: string;
  description: string;
  recommendedFor: string;
  defaultSections: Array<{
    sectionType: ReportSectionType;
    title: string;
    description: string;
    required: boolean;
  }>;
  supportedDataSources: string[];
  limitations: string[];
};

export type RefreshReportDiff = {
  reportId: string;
  generatedAt: string;
  refreshedAt: string;
  hasChanges: boolean;
  changesSummary: {
    priceChanged: boolean;
    oldPrice: number | null;
    newPrice: number | null;
    priceChangePct: number | null;
    newFinancialsAvailable: boolean;
    latestPeriod: string | null;
    newAnnouncementsCount: number;
    newNewsCount: number;
  };
  affectedSections: ReportSectionType[];
  disclaimer: string;
};

// ─── Phase 4: Copilot, Red Flags, Valuation Studio ──

export const COPILOT_INTENTS = [
  'COMPANY',
  'FINANCIALS',
  'NEWS',
  'VALUATION',
  'PEER_ANALYSIS',
  'ANNUAL_REPORTS',
  'QUARTERLY_RESULTS',
  'RISK_ANALYSIS',
  'GENERAL_RESEARCH',
] as const;
export type CopilotIntent = (typeof COPILOT_INTENTS)[number];

export type CopilotEvidenceItem = {
  id: string;
  type: string;
  metric: string;
  value: number | string | null;
  unit: string | null;
  period: string | null;
  source: string;
  timestamp: string | null;
};

export type ResearchSession = {
  id: string;
  userId: string;
  symbol: string;
  exchange: string;
  title: string;
  researchProjectId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ResearchMessage = {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  intent: CopilotIntent | null;
  model: string | null;
  modelVersion: string | null;
  evidenceIds: string[];
  createdAt: string;
};

export type CopilotTurnResponse = {
  session: ResearchSession;
  userMessage: ResearchMessage;
  assistantMessage: ResearchMessage;
  intent: CopilotIntent;
  answer: string;
  evidence: CopilotEvidenceItem[];
  limitations: string[];
  suggestedFollowUps: string[];
  disclaimer: string;
};

export type DocumentUpload = {
  id: string;
  userId: string;
  symbol: string | null;
  exchange: string | null;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentExtraction = {
  id: string;
  documentId: string;
  extractedText: string | null;
  pageCount: number | null;
  identifiedCompany: string | null;
  identifiedFiscalYear: string | null;
  identifiedPeriod: string | null;
  identificationStatus: 'identified' | 'unidentified';
  tablesStatus: 'extracted' | 'unavailable';
  analysis: Record<string, unknown> | null;
  createdAt: string;
};

export type RedFlagSeverity = 'info' | 'watch' | 'elevated' | 'critical' | 'unavailable';
export type RedFlagStatus = 'active' | 'resolved' | 'unavailable' | 'skipped';

export type RedFlag = {
  id: string;
  symbol: string;
  exchange: string;
  ruleId: string;
  ruleVersion: string;
  period: string | null;
  severity: RedFlagSeverity;
  status: RedFlagStatus;
  title: string;
  explanation: string;
  inputs: Record<string, unknown>;
  evidence: Array<Record<string, unknown>>;
  firstDetectedAt: string;
  lastEvaluatedAt: string;
  resolvedAt: string | null;
};

export type RedFlagSummary = {
  symbol: string;
  exchange: string;
  activeCount: number;
  unavailableCount: number;
  highestSeverity: RedFlagSeverity | null;
  flags: RedFlag[];
  evaluatedAt: string | null;
};

export type ValuationMethod = 'dcf' | 'pe' | 'pb' | 'ev_ebitda' | 'peers';

export type ValuationFinancialInputs = {
  symbol: string;
  exchange: string;
  statementCurrency: string;
  listingCurrency: string | null;
  mixedCurrency: boolean;
  periodEndDate: string | null;
  source: string;
  revenue: number | null;
  ebit: number | null;
  ebitda: number | null;
  taxExpense: number | null;
  incomeBeforeTax: number | null;
  depreciationAmortization: number | null;
  capex: number | null;
  workingCapitalChange: number | null;
  cash: number | null;
  shortTermDebt: number | null;
  longTermDebt: number | null;
  netDebt: number | null;
  sharesOutstanding: number | null;
  eps: number | null;
  bookValue: number | null;
  bookValuePerShare: number | null;
  freeCashFlow: number | null;
  trailingPe: number | null;
  trailingPb: number | null;
  trailingEvEbitda: number | null;
  limitations: string[];
};

export type ValuationModel = {
  id: string;
  userId: string;
  symbol: string;
  exchange: string;
  name: string;
  method: ValuationMethod;
  engineVersion: string;
  createdAt: string;
  updatedAt: string;
};

export type DcfAssumptions = {
  forecastYears: number;
  revenueGrowth: number;
  ebitMargin: number;
  taxRate: number;
  daPercentOfRevenue: number | null;
  capexPercentOfRevenue: number | null;
  nwcPercentOfRevenue: number | null;
  wacc: number;
  terminalGrowth: number;
};

export type ValuationCalculationResult = {
  method: ValuationMethod;
  engineVersion: string;
  available: boolean;
  currency: string | null;
  enterpriseValue: number | null;
  equityValue: number | null;
  perShareValue: number | null;
  details: Record<string, unknown>;
  limitations: string[];
};


