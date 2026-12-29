import { ASSET_TYPES, MARKETS } from '@equitylensai/shared';

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'EquityLensAI API',
    version: '0.1.0',
    description:
      'AI-powered market intelligence and equity research platform API.\n\n' +
      'Delivers low-latency health monitoring, market indices, asset quotes, AI research generation with Gemini, and user watchlists. Built with production-grade TypeScript, Express, Zod validation, and structured observability.',
    contact: {
      name: 'EquityLensAI Engineering',
      url: 'https://github.com/Sreshtha13/EquitylensAI',
    },
    license: {
      name: 'Proprietary / Private',
    },
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Local development server',
    },
    {
      url: '/',
      description: 'Current host root',
    },
  ],
  tags: [
    {
      name: 'System',
      description: 'Health checks, root metadata, and operational status endpoints',
    },
    {
      name: 'Instruments',
      description:
        'Global equity, ETF, index, crypto, and commodity security information and search',
    },
    {
      name: 'Market Intelligence',
      description: 'Broad market indices, breadth metrics, and sector performance',
    },
    {
      name: 'Company Comparison & Peer Benchmarking',
      description:
        'Side-by-side financial comparison, peer discovery, statistical benchmarks, and historical trends',
    },
    {
      name: 'AI Research',
      description:
        'Automated equity research, fundamental synthesis, and earnings review powered by Gemini',
    },
    {
      name: 'Authentication',
      description:
        'User registration, sign-in, session lookup, password recovery, and account management',
    },
    {
      name: 'User Profile & Preferences',
      description:
        'User profiles and personal application configurations (exchange, currency, period, theme)',
    },
    {
      name: 'Watchlists',
      description:
        'User-managed instrument watchlists with coordinated real-time market data quotes',
    },
    {
      name: 'Favorites',
      description: 'Persistent user favorite equities on supported stock exchanges',
    },
    {
      name: 'Financial Intelligence',
      description:
        'Deterministic fundamental analysis, financial statement ingestion, ratio computation, and automated health scores',
    },
    {
      name: 'Market News & Corporate Announcements',
      description:
        'Official exchange corporate announcements, market news, and grounded intelligence without fabrication',
    },
    {
      name: 'Alerts & Monitoring',
      description:
        'Customizable rule-based stock price, percentage change, volume, and financial metric alerts',
    },
    {
      name: 'Notification Center',
      description:
        'In-app notification delivery, unread counter badges, and alert preferences',
    },
    { name: 'Portfolios', description: 'Portfolio tracking, transactions, valuation, and performance' },
    { name: 'Alerts', description: 'User alert rules, evaluation, and event history' },
    { name: 'Notifications', description: 'In-app notifications and delivery preferences' },
    { name: 'Research', description: 'Research projects, notes, reports, and exports' },
    { name: 'Copilot', description: 'Authenticated multi-turn research copilot, documents, and analysis products' },
    { name: 'Risk', description: 'Deterministic company red-flag evaluation' },
    { name: 'Valuation Studio', description: 'Deterministic DCF and multiple-based valuation models' },
    { name: 'Calendar', description: 'Investment calendar events, subscriptions, and reminders' },
    { name: 'Admin', description: 'Operator ingestion, job, and data-quality endpoints' },
  ],
  paths: {
    '/': {
      get: {
        tags: ['System'],
        summary: 'Root service discovery',
        description:
          'Returns service identity, version, status, and navigation links to health and API documentation.',
        responses: {
          '200': {
            description: 'Service operational metadata',
            headers: {
              'X-Request-ID': {
                $ref: '#/components/headers/X-Request-ID',
              },
            },
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/RootServiceResponse',
                },
                example: {
                  success: true,
                  data: {
                    service: 'equitylensai-api',
                    status: 'ok',
                    version: 'v1',
                    health: '/api/v1/health',
                    docs: '/docs',
                    openapi: '/openapi.json',
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1': {
      get: {
        tags: ['System'],
        summary: 'API v1 index and discovery',
        description: 'Returns versioned router metadata and registered endpoint links.',
        responses: {
          '200': {
            description: 'API v1 directory',
            headers: {
              'X-Request-ID': {
                $ref: '#/components/headers/X-Request-ID',
              },
            },
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/V1IndexResponse',
                },
                example: {
                  success: true,
                  data: {
                    service: 'equitylensai-api',
                    status: 'ok',
                    version: 'v1',
                    endpoints: {
                      health: '/api/v1/health',
                      docs: '/docs',
                      openapi: '/api/v1/openapi.json',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness probe',
        description:
          'Reports whether the API process is running. This endpoint does not verify database connectivity. Use /api/v1/health/ready for readiness.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
        ],
        responses: {
          '200': {
            description: 'Service is healthy and responding to requests',
            headers: {
              'X-Request-ID': {
                $ref: '#/components/headers/X-Request-ID',
              },
            },
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthResponse',
                },
                example: {
                  success: true,
                  data: {
                    status: 'ok',
                    service: 'equitylensai-api',
                    timestamp: '2026-10-14T13:45:00.000Z',
                  },
                },
              },
            },
          },
          '500': {
            description: 'Internal server error',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/search': {
      get: {
        tags: ['Instruments'],
        summary: 'Search instruments and equities',
        description:
          'Search for stocks, ETFs, indices, and financial instruments across supported exchanges with symbol or name autocomplete and pagination.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'q',
            in: 'query',
            required: true,
            description:
              'Search keyword, ticker symbol, or company name (e.g., "RELIANCE", "Apple", "TCS")',
            schema: {
              type: 'string',
              minLength: 1,
            },
            example: 'RELIANCE',
          },
          {
            name: 'market',
            in: 'query',
            required: false,
            description: 'Filter by market jurisdiction',
            schema: {
              $ref: '#/components/schemas/Market',
            },
          },
          {
            name: 'type',
            in: 'query',
            required: false,
            description: 'Filter by instrument asset type',
            schema: {
              $ref: '#/components/schemas/AssetType',
            },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Pagination page number (1-based)',
            schema: {
              type: 'integer',
              minimum: 1,
              default: 1,
            },
          },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            description: 'Number of results per page',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 20,
            },
          },
        ],
        responses: {
          '200': {
            description: 'Paginated search results',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/InstrumentSearchResponse',
                },
                example: {
                  success: true,
                  data: {
                    items: [
                      {
                        symbol: 'RELIANCE',
                        name: 'Reliance Industries Ltd.',
                        type: 'equity',
                        market: 'nse',
                        exchange: 'NSE',
                        currency: 'INR',
                      },
                    ],
                    pagination: {
                      page: 1,
                      pageSize: 20,
                      total: 1,
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Validation error (e.g. invalid query or pagination parameter)',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ValidationError',
                },
              },
            },
          },
          '501': {
            description: 'Not yet implemented in Phase 1 (foundation boundary active)',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/{ticker}': {
      get: {
        tags: ['Instruments'],
        summary: 'Get instrument quote and profile',
        description:
          'Retrieves comprehensive overview, price quotation, and fundamental profile for a specific instrument ticker symbol.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'ticker',
            in: 'path',
            required: true,
            description: 'Security ticker symbol (e.g., "AAPL", "RELIANCE.NS", "INFY")',
            schema: {
              type: 'string',
            },
            example: 'AAPL',
          },
        ],
        responses: {
          '200': {
            description: 'Instrument details and pricing overview',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/InstrumentDetailResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/{symbol}/profile': {
      get: {
        tags: ['Instruments'],
        summary: 'Get verified company profile and corporate metadata',
        description:
          'Returns sector, industry, description, website, headquarters, shares outstanding, and listing info. Zero dummy data.',
        parameters: [
          { $ref: '#/components/parameters/RequestIdHeader' },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Security trading symbol (e.g., RELIANCE, AAPL)',
            schema: { type: 'string' },
            example: 'RELIANCE',
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Trading exchange (e.g., NSE, BSE, NASDAQ)',
            schema: { type: 'string', default: 'NSE' },
            example: 'NSE',
          },
        ],
        responses: {
          '200': {
            description: 'Verified company profile',
          },
          '404': {
            description: 'Instrument not found',
          },
        },
      },
    },
    '/api/v1/stocks/{symbol}/performance': {
      get: {
        tags: ['Instruments'],
        summary: 'Get deterministic historical performance intelligence',
        description:
          'Computes cumulative price returns, annualized CAGR, volatility, and maximum drawdown across 1M, 3M, 6M, 1Y, 3Y, 5Y, and MAX from observed candles.',
        parameters: [
          { $ref: '#/components/parameters/RequestIdHeader' },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Security trading symbol',
            schema: { type: 'string' },
            example: 'RELIANCE',
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Trading exchange',
            schema: { type: 'string', default: 'NSE' },
            example: 'NSE',
          },
        ],
        responses: {
          '200': {
            description: 'Historical performance metrics',
          },
        },
      },
    },
    '/api/v1/stocks/{symbol}/shareholding': {
      get: {
        tags: ['Instruments'],
        summary: 'Shareholding filings for a listed symbol',
        description:
          'Returns structured shareholding only when a licensed feed is available. Otherwise returns related exchange filings or an unavailable payload. Percentages are never estimated.',
        parameters: [
          { name: 'symbol', in: 'path', required: true, schema: { type: 'string' }, example: 'RELIANCE' },
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string', default: 'NSE' } },
        ],
        responses: {
          '200': { description: 'Shareholding research payload without fabricated percentages' },
        },
      },
    },
    '/api/v1/stocks/{symbol}/corporate-actions': {
      get: {
        tags: ['Instruments'],
        summary: 'Corporate action timeline for a listed symbol',
        description:
          'Returns structured corporate actions when available, otherwise dated exchange announcements for dividends, splits, bonuses, and rights.',
        parameters: [
          { name: 'symbol', in: 'path', required: true, schema: { type: 'string' }, example: 'RELIANCE' },
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string', default: 'NSE' } },
        ],
        responses: {
          '200': { description: 'Corporate action timeline' },
        },
      },
    },
    '/api/v1/stocks/{symbol}/resolve': {
      get: {
        tags: ['Instruments'],
        summary: 'Resolve stock symbol and exchange to instrument master record',
        description:
          'Resolves trading symbol against verified instrument database. Returns 404 if unknown.',
        parameters: [
          { $ref: '#/components/parameters/RequestIdHeader' },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Security trading symbol',
            schema: { type: 'string' },
            example: 'RELIANCE',
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Trading exchange',
            schema: { type: 'string', default: 'NSE' },
            example: 'NSE',
          },
        ],
        responses: {
          '200': {
            description: 'Resolved instrument master record',
          },
          '404': {
            description: 'Instrument not found',
          },
        },
      },
    },
    '/api/v1/market': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'Get market overview and indices',
        description:
          'Fetch snapshot of benchmark index levels, market breadth (advances/declines), and sector performance.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'market',
            in: 'query',
            required: false,
            description: 'Target market jurisdiction',
            schema: {
              $ref: '#/components/schemas/Market',
            },
          },
        ],
        responses: {
          '200': {
            description: 'Market overview snapshot',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/MarketOverviewResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/{symbol}/quote': {
      get: {
        tags: ['Instruments'],
        summary: 'Get live or delayed stock quote',
        description:
          'Retrieves genuine, normalized price quotation from supported market data providers (Angel One SmartAPI primary for NSE, Yahoo Finance fallback). Includes explicit data provenance (source, observed timestamp, retrieved timestamp, freshness level, staleness flag).',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Ticker symbol (e.g. RELIANCE, TCS, AAPL, MSFT)',
            schema: {
              type: 'string',
            },
            example: 'RELIANCE',
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Exchange code (NSE, BSE, NASDAQ, NYSE)',
            schema: {
              type: 'string',
            },
            example: 'NSE',
          },
        ],
        responses: {
          '200': {
            description: 'Normalized quote with data provenance',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/NormalizedQuoteResponse',
                },
              },
            },
          },
          '404': {
            description: 'Quote not found for the requested symbol',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/{symbol}/history': {
      get: {
        tags: ['Instruments'],
        summary: 'Get historical price candles',
        description:
          'Retrieves genuine OHLCV candlestick historical data with specified candle interval.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Ticker symbol (e.g. RELIANCE, AAPL)',
            schema: {
              type: 'string',
            },
            example: 'RELIANCE',
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Exchange code (NSE, BSE, NASDAQ)',
            schema: {
              type: 'string',
            },
            example: 'NSE',
          },
          {
            name: 'interval',
            in: 'query',
            required: false,
            description: 'Candle interval',
            schema: {
              type: 'string',
              enum: [
                'ONE_MINUTE',
                'THREE_MINUTE',
                'FIVE_MINUTE',
                'TEN_MINUTE',
                'FIFTEEN_MINUTE',
                'THIRTY_MINUTE',
                'ONE_HOUR',
                'ONE_DAY',
              ],
              default: 'ONE_DAY',
            },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Start date / timestamp',
            schema: {
              type: 'string',
            },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'End date / timestamp',
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          '200': {
            description: 'Historical OHLCV prices',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HistoricalPricesResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/stocks/ingest': {
      post: {
        tags: ['Instruments'],
        summary: 'Trigger instrument master ingestion',
        description:
          'Downloads latest Angel One scrip master, normalizes active equities and indices, and updates local cache. Requires authentication.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': {
            description: 'Ingestion result',
          },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/stocks/ingest/status': {
      get: {
        tags: ['Instruments'],
        summary: 'Get instrument ingestion status',
        description:
          'Returns progress, last ingested timestamp, total instruments count, and errors.',
        responses: {
          '200': {
            description: 'Ingestion status',
          },
        },
      },
    },
    '/api/v1/market/benchmark-history': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'Benchmark index history',
        description:
          'Returns daily closes for NIFTY 50 on NSE/BSE listings or S&P 500 for other supported exchanges.',
        parameters: [
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string', default: 'NSE' } },
          { name: 'from', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: {
          '200': { description: 'Benchmark candle history' },
          '502': { description: 'Benchmark history provider failure' },
        },
      },
    },
    '/api/v1/market/overview': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'Get market overview and indices',
        description:
          'Fetch snapshot of benchmark index levels with verified market data provenance.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
          {
            name: 'market',
            in: 'query',
            required: false,
            description: 'Target market jurisdiction',
            schema: {
              $ref: '#/components/schemas/Market',
            },
          },
        ],
        responses: {
          '200': {
            description: 'Market overview snapshot',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/MarketOverviewResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/market/providers': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'List market data providers',
        description: 'Returns configured market data providers and availability status.',
        responses: {
          '200': {
            description: 'Provider list',
          },
        },
      },
    },
    '/api/v1/instruments': {
      get: {
        tags: ['Instruments'],
        summary: 'Search canonical instruments',
        description: 'Queries the canonical instruments registry with exchange listings.',
        responses: { '200': { description: 'Instrument search results' } },
      },
    },
    '/api/v1/instruments/{id}': {
      get: {
        tags: ['Instruments'],
        summary: 'Get canonical instrument by id',
        responses: {
          '200': { description: 'Instrument detail' },
          '404': { description: 'Instrument not found' },
        },
      },
    },
    '/api/v1/instruments/{id}/quote': {
      get: {
        tags: ['Instruments'],
        summary: 'Live quote for canonical instrument',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Quote with optional provider reconciliation status' } },
      },
    },
    '/api/v1/instruments/{id}/historical-prices': {
      get: {
        tags: ['Instruments'],
        summary: 'Historical prices for canonical instrument',
        responses: { '200': { description: 'Historical OHLCV' } },
      },
    },
    '/api/v1/instruments/{id}/observations': {
      get: {
        tags: ['Instruments'],
        summary: 'Market observations (EOD series)',
        responses: { '200': { description: 'Observation series' } },
      },
    },
    '/api/v1/instruments/{id}/financial-statements': {
      get: {
        tags: ['Instruments'],
        summary: 'Financial statements',
        responses: { '200': { description: 'Provider financial statements' } },
      },
    },
    '/api/v1/instruments/{id}/metrics': {
      get: {
        tags: ['Instruments'],
        summary: 'Normalized financial metrics',
        responses: { '200': { description: 'Derived metrics bundle' } },
      },
    },
    '/api/v1/instruments/{id}/news': {
      get: {
        tags: ['Instruments'],
        summary: 'News for instrument',
        responses: { '200': { description: 'News feed' } },
      },
    },
    '/api/v1/instruments/{id}/announcements': {
      get: {
        tags: ['Instruments'],
        summary: 'Corporate announcements',
        responses: { '200': { description: 'Announcements feed' } },
      },
    },
    '/api/v1/data/providers': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'Financial data provider registry',
        description: 'Combines PostgreSQL data_providers with live market provider configuration.',
        responses: { '200': { description: 'Provider registry' } },
      },
    },
    '/api/v1/data/freshness/{instrumentId}': {
      get: {
        tags: ['Market Intelligence'],
        summary: 'Dataset freshness for an instrument',
        responses: { '200': { description: 'Freshness snapshot' } },
      },
    },
    '/api/v1/instruments/{id}/shareholding': {
      get: {
        tags: ['Instruments'],
        summary: 'Shareholding pattern',
        responses: {
          '200': { description: 'Shareholding data without fabricated percentages' },
        },
      },
    },
    '/api/v1/instruments/{id}/corporate-actions': {
      get: {
        tags: ['Instruments'],
        summary: 'Structured corporate actions',
        responses: { '200': { description: 'Corporate actions list' } },
      },
    },
    '/api/v1/instruments/{id}/ingest/historical-prices': {
      post: {
        tags: ['Instruments'],
        summary: 'Enqueue historical price backfill job',
        security: [{ BearerAuth: [] }],
        responses: { '202': { description: 'Job enqueued' } },
      },
    },
    '/api/v1/admin/ingestion/jobs': {
      get: {
        tags: ['Admin'],
        summary: 'List ingestion jobs',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Job list' } },
      },
    },
    '/api/v1/admin/ingestion/jobs/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get ingestion job',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Job detail' } },
      },
    },
    '/api/v1/admin/ingestion/jobs/stock-master': {
      post: {
        tags: ['Admin'],
        summary: 'Enqueue stock master sync',
        security: [{ BearerAuth: [] }],
        responses: { '202': { description: 'Job enqueued' } },
      },
    },
    '/api/v1/admin/ingestion/jobs/eod-batch': {
      post: {
        tags: ['Admin'],
        summary: 'Enqueue EOD observation batch (fans out historical backfill jobs)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  daysBack: { type: 'integer', default: 5 },
                  batchSize: { type: 'integer', default: 25, maximum: 100 },
                },
              },
            },
          },
        },
        responses: { '202': { description: 'Batch job enqueued' } },
      },
    },
    '/api/v1/admin/data-quality': {
      get: {
        tags: ['Admin'],
        summary: 'List recent data quality checks',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Quality checks' } },
      },
    },
    '/api/v1/admin/providers/health': {
      get: {
        tags: ['Admin'],
        summary: 'Provider health (admin)',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Health aggregate' } },
      },
    },
    '/api/v1/ai/research': {
      post: {
        tags: ['AI Research'],
        summary: 'Generate evidence-grounded financial research',
        description:
          'Uses Gemini to interpret a bounded context assembled from verified market data and deterministic financial metrics. Model claims cite backend evidence IDs. Does not provide investment recommendations, news, or earnings-call analysis.',
        parameters: [
          {
            $ref: '#/components/parameters/RequestIdHeader',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/AiResearchRequest',
              },
              example: {
                symbol: 'RELIANCE',
                exchange: 'NSE',
                question: 'Explain the available profitability and financial risk evidence.',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Validated research and backend-owned evidence registry',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AiResearchResponse',
                },
              },
            },
          },
          '400': {
            description: 'Invalid request body or validation failure',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ValidationError',
                },
              },
            },
          },
          '429': {
            description: 'AI research request or provider rate limit reached',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiError',
                },
              },
            },
          },
          '413': {
            description: 'Research request body exceeds the AI endpoint size limit',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ApiError' },
              },
            },
          },
          '504': { description: 'Gemini request timed out' },
          '404': { description: 'Instrument was not found in the supported instrument repository' },
          '502': { description: 'Provider unavailable or invalid structured model output' },
          '503': { description: 'AI disabled or verified financial context unavailable' },
        },
      },
    },
    '/api/v1/ai/screener/metrics': {
      get: {
        tags: ['AI Research'],
        summary: 'List screener interpretation metrics',
        description:
          'Returns the backend-owned allowlist of real metrics from individual-company financial analysis. Catalog metrics are not available for universe-wide execution until a queryable financial data index exists.',
        responses: {
          '200': { description: 'Metric catalog with units, periods, and execution availability' },
        },
      },
    },
    '/api/v1/ai/screener/interpret': {
      post: {
        tags: ['AI Research'],
        summary: 'Interpret natural-language screening criteria',
        description:
          'Uses Gemini structured output to interpret criteria only. It returns validated filters, not company results or match counts. The AI has no database or SQL execution access.',
        parameters: [{ $ref: '#/components/parameters/RequestIdHeader' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  query: { type: 'string', minLength: 1, maxLength: 500 },
                  exchange: { type: 'string', enum: ['NSE', 'BSE'] },
                  period: { type: 'string', enum: ['annual', 'ttm'], default: 'annual' },
                },
                required: ['query'],
                additionalProperties: false,
              },
            },
          },
        },
        responses: {
          '200': { description: 'Validated filter interpretation without screening results' },
          '400': { description: 'Invalid or unsafe query' },
          '422': { description: 'Unsupported metric or reporting period' },
          '429': { description: 'AI request rate limit reached' },
          '502': { description: 'Provider unavailable or invalid structured output' },
          '503': { description: 'AI is disabled or unavailable' },
        },
      },
    },
    '/api/v1/ai/screener': {
      post: {
        tags: ['AI Research'],
        summary: 'Execute a validated screener request',
        description:
          'Validates an allowlisted filter set and queries the persisted financial-metrics index. Success responses include paginated matches, provenance, freshness, and coverage. The index must be migrated and ingested; database errors are returned explicitly.',
        parameters: [{ $ref: '#/components/parameters/RequestIdHeader' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  query: { type: 'string', minLength: 1, maxLength: 500 },
                  exchange: { type: 'string', enum: ['NSE', 'BSE'] },
                  assetType: { type: 'string', enum: ['equity'], default: 'equity' },
                  period: { type: 'string', enum: ['annual', 'ttm'], default: 'annual' },
                  filters: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 5,
                    items: {
                      type: 'object',
                      properties: {
                        field: {
                          type: 'string',
                          enum: [
                            'roe',
                            'roa',
                            'roce',
                            'net_margin',
                            'debt_to_equity',
                            'revenue_growth',
                            'net_income_growth',
                            'free_cash_flow_margin',
                            'current_ratio',
                            'pe_ratio',
                            'price_to_book',
                            'financial_health_score',
                          ],
                        },
                        operator: {
                          type: 'string',
                          enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between'],
                        },
                        value: { type: 'number' },
                        upperValue: { type: 'number', nullable: true },
                      },
                      required: ['field', 'operator', 'value'],
                      additionalProperties: false,
                    },
                  },
                  logic: { type: 'string', enum: ['AND', 'OR'] },
                  sort: {
                    type: 'object',
                    properties: {
                      field: {
                        type: 'string',
                        enum: [
                          'roe',
                          'roa',
                          'roce',
                          'net_margin',
                          'debt_to_equity',
                          'revenue_growth',
                          'net_income_growth',
                          'free_cash_flow_margin',
                          'current_ratio',
                          'pe_ratio',
                          'price_to_book',
                          'financial_health_score',
                          'symbol',
                        ],
                        nullable: true,
                      },
                      direction: { type: 'string', enum: ['asc', 'desc'] },
                    },
                    required: ['field', 'direction'],
                    additionalProperties: false,
                  },
                  limit: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
                  offset: { type: 'integer', minimum: 0, maximum: 100000, default: 0 },
                },
                required: ['query', 'filters', 'logic'],
                additionalProperties: false,
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Screen results with pagination, provenance, freshness, and coverage',
          },
          '400': { description: 'Invalid or unsupported filter definition' },
          '429': { description: 'Request rate limit reached' },
          '502': { description: 'Financial-metrics database returned an invalid response' },
          '503': { description: 'Financial-metrics database is unavailable or not configured' },
        },
      },
    },

    '/api/v1/screener/metrics': {
      get: {
        tags: ['Stock Screener'],
        summary: 'List all supported screening metrics with metadata',
        description:
          'Returns the complete metric registry including identifiers, categories, units, formulas, supported operators, and period availability.',
        responses: {
          '200': { description: 'Metric catalog with units, periods, bounds, and descriptions' },
        },
      },
    },

    '/api/v1/screener/templates': {
      get: {
        tags: ['Stock Screener'],
        summary: 'List verified prebuilt screening strategy templates',
        description:
          'Returns curated starter strategies (Quality, Value, Growth, Conservative Balance Sheet, Cash Flow) using allowlisted metrics.',
        responses: {
          '200': { description: 'List of screening templates' },
        },
      },
    },

    '/api/v1/screener/run': {
      post: {
        tags: ['Stock Screener'],
        summary: 'Execute a structured or nested filter stock screen',
        description:
          'Evaluates allowlisted conditions with AND/OR logic and nested groups against the financial-metrics index.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  query: { type: 'string' },
                  exchange: { type: 'string', enum: ['NSE', 'BSE'] },
                  period: { type: 'string', enum: ['annual', 'ttm'], default: 'annual' },
                  rootGroup: { type: 'object' },
                  sort: {
                    type: 'object',
                    properties: {
                      field: { type: 'string' },
                      direction: { type: 'string', enum: ['asc', 'desc'] },
                    },
                  },
                  limit: { type: 'integer', default: 25 },
                  offset: { type: 'integer', default: 0 },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Screen results with matches, pagination, and data coverage' },
          '400': { description: 'Invalid filter or query complexity exceeded' },
          '502': { description: 'Database execution error' },
          '503': { description: 'Financial-metrics database unavailable' },
        },
      },
    },

    '/api/v1/screener/saved': {
      get: {
        tags: ['Stock Screener'],
        summary: 'List authenticated user saved screens',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'List of saved screens' },
          '401': { description: 'Authentication required' },
        },
      },
      post: {
        tags: ['Stock Screener'],
        summary: 'Create a saved screening strategy',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'definition'],
                properties: {
                  name: { type: 'string', minLength: 1, maxLength: 120 },
                  description: { type: 'string', maxLength: 500, nullable: true },
                  definition: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Saved screen created successfully' },
          '400': { description: 'Invalid strategy definition or name' },
          '401': { description: 'Authentication required' },
          '409': { description: 'Duplicate strategy name' },
        },
      },
    },

    '/api/v1/screener/saved/{screenId}': {
      get: {
        tags: ['Stock Screener'],
        summary: 'Get saved screening strategy by ID',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Saved screen details' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Saved screen not found' },
        },
      },
      patch: {
        tags: ['Stock Screener'],
        summary: 'Update saved screening strategy',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Saved screen updated successfully' },
          '400': { description: 'Validation error' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Saved screen not found' },
        },
      },
      delete: {
        tags: ['Stock Screener'],
        summary: 'Delete saved screening strategy',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Saved screen deleted' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Saved screen not found' },
        },
      },
    },

    '/api/v1/screener/saved/{screenId}/run': {
      post: {
        tags: ['Stock Screener'],
        summary: 'Run saved strategy against current eligible market data',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Screen results and updated run metadata' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Saved screen not found' },
        },
      },
    },

    '/api/v1/screener/saved/{screenId}/duplicate': {
      post: {
        tags: ['Stock Screener'],
        summary: 'Duplicate an existing saved strategy',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '201': { description: 'Duplicated saved screen' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Saved screen not found' },
        },
      },
    },

    '/api/v1/screener/runs': {
      get: {
        tags: ['Stock Screener'],
        summary: 'List user screening run history',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'List of executed screening runs' },
          '401': { description: 'Authentication required' },
        },
      },
    },

    '/api/v1/screener/runs/{runId}': {
      get: {
        tags: ['Stock Screener'],
        summary: 'Get run execution record by ID',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'runId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Run record details' },
          '401': { description: 'Authentication required' },
          '404': { description: 'Run record not found' },
        },
      },
    },

    '/api/v1/financial/{symbol}/analysis': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Full financial analysis and metrics',
        description:
          'Retrieves normalized annual and TTM financial statements, deterministic financial ratios (profitability, liquidity, leverage, cash flow, growth, valuation), and the composite Financial Health Score (0-100).',
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Ticker symbol (e.g., RELIANCE, AAPL, TCS, INFY)',
            schema: { type: 'string', example: 'RELIANCE' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            description: 'Optional exchange code (e.g., NSE, BSE, NASDAQ, NYSE)',
            schema: { type: 'string', example: 'NSE' },
          },
          {
            name: 'periods',
            in: 'query',
            required: false,
            description: 'Number of annual historical periods to retrieve (1-8, default 4)',
            schema: { type: 'integer', default: 4, example: 4 },
          },
        ],
        responses: {
          '200': {
            description:
              'Comprehensive financial analysis payload with statement history and calculated metrics',
          },
          '400': {
            description: 'Validation error: invalid symbol or period parameter',
          },
          '502': {
            description: 'Financial provider upstream failure or no statements available',
          },
        },
      },
    },
    '/api/v1/financial/{symbol}/valuation-history': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Historical valuation multiples',
        description:
          'Computes P/E, P/B, and EV/EBITDA from annual statements and the closing price on or before each period end. Missing inputs stay null.',
        parameters: [
          { name: 'symbol', in: 'path', required: true, schema: { type: 'string' }, example: 'RELIANCE' },
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'years', in: 'query', required: false, schema: { type: 'integer', default: 5 } },
        ],
        responses: {
          '200': { description: 'Valuation history points' },
          '502': { description: 'Statements unavailable' },
        },
      },
    },
    '/api/v1/financial/{symbol}/segments': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Business segment financials',
        description:
          'Returns segment revenue and profit only when a provider reports them. Current providers return an unavailable payload rather than estimated segments.',
        parameters: [
          { name: 'symbol', in: 'path', required: true, schema: { type: 'string' }, example: 'RELIANCE' },
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Segment availability payload' },
        },
      },
    },
    '/api/v1/financial/{symbol}/statements': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Raw financial statements',
        description:
          'Retrieves multi-period income statements, balance sheets, and cash flow statements without calculated ratios.',
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            description: 'Ticker symbol',
            schema: { type: 'string', example: 'TCS' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', example: 'NSE' },
          },
          {
            name: 'period',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['annual', 'quarterly', 'ttm'], default: 'annual' },
          },
          {
            name: 'periods',
            in: 'query',
            required: false,
            schema: { type: 'integer', default: 4 },
          },
        ],
        responses: {
          '200': { description: 'Statement history across reported periods' },
          '400': { description: 'Validation error' },
          '502': { description: 'Provider error' },
        },
      },
    },
    '/api/v1/financial/{symbol}/health-score': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Financial Health Score (0-100)',
        description:
          'Lightweight endpoint providing 0-100 composite financial health score, letter grade (A+ through F), dimension breakdown (profitability, liquidity, leverage, cash flow, growth), and transparent evaluation summary.',
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'INFY' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', example: 'NSE' },
          },
        ],
        responses: {
          '200': { description: 'Financial Health Score and dimension evaluations' },
          '400': { description: 'Validation error' },
          '502': { description: 'Data unavailable' },
        },
      },
    },
    '/api/v1/financial/cache-stats': {
      get: {
        tags: ['Financial Intelligence'],
        summary: 'Financial cache statistics',
        description:
          'Returns in-memory cache operational telemetry (size, hits, misses, stale hits) for financial datasets.',
        responses: {
          '200': { description: 'Cache statistics' },
        },
      },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register new user account',
        description: 'Creates a new user profile with email and password via Supabase Auth.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email', example: 'investor@example.com' },
                  password: { type: 'string', minLength: 8, example: 'SecurePassword123!' },
                  displayName: { type: 'string', example: 'Aarav Sharma' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: {
          '201': { description: 'User registered successfully' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'User sign-in',
        description:
          'Authenticates user with email and password, returning Supabase JWT session tokens.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email', example: 'investor@example.com' },
                  password: { type: 'string', example: 'SecurePassword123!' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Authenticated successfully' },
          '400': { description: 'Validation error' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Refresh an access token',
        description:
          'Exchanges a refresh token for a new access token. Invalid or expired refresh tokens return HTTP 401.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  refreshToken: { type: 'string' },
                },
                required: ['refreshToken'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Session refreshed' },
          '400': { description: 'Validation error' },
          '401': { description: 'Invalid or expired refresh token' },
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'User sign-out',
        description: 'Terminates the current user session and invalidates access tokens.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Logged out successfully' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Request password reset email',
        description: 'Sends a secure password reset link to the registered email address.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email', example: 'investor@example.com' },
                },
                required: ['email'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Reset instructions sent if account exists' },
          '400': { description: 'Validation error' },
        },
      },
    },
    '/api/v1/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset password with recovery token',
        description:
          'Updates the user password. The recovery access token must be sent as a Bearer token. Missing tokens return HTTP 401.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  password: { type: 'string', minLength: 8, example: 'NewSecurePassword123!' },
                },
                required: ['password'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Password reset successfully' },
          '400': { description: 'Validation error' },
          '401': { description: 'Missing or invalid recovery token' },
        },
      },
    },
    '/api/v1/users/me': {
      get: {
        tags: ['User Profile & Preferences'],
        summary: 'Get current user profile',
        description: 'Returns the authenticated user profile.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'User profile' },
          '401': { description: 'Unauthorized' },
        },
      },
      patch: {
        tags: ['User Profile & Preferences'],
        summary: 'Update user profile',
        description: 'Updates display name or avatar URL for the authenticated user.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  displayName: { type: 'string', example: 'Aarav Sharma' },
                  avatarUrl: {
                    type: 'string',
                    nullable: true,
                    example: 'https://example.com/avatar.png',
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Profile updated successfully' },
          '400': { description: 'Validation error' },
          '401': { description: 'Unauthorized' },
        },
      },
      delete: {
        tags: ['Authentication'],
        summary: 'Delete user account',
        description:
          'Permanently deletes the authenticated user after explicit DELETE_ACCOUNT confirmation.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['confirm'],
                properties: {
                  confirm: { type: 'string', enum: ['DELETE_ACCOUNT'] },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Account deleted permanently' },
          '400': { description: 'Missing or invalid confirmation' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/users/me/preferences': {
      get: {
        tags: ['User Profile & Preferences'],
        summary: 'Get application preferences',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Current user preferences' },
          '401': { description: 'Unauthorized' },
        },
      },
      patch: {
        tags: ['User Profile & Preferences'],
        summary: 'Update application preferences',
        description:
          'Updates user settings such as default exchange, currency, period, theme, and table density.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  defaultExchange: { type: 'string', enum: ['NSE', 'BSE', 'US'] },
                  preferredCurrency: { type: 'string', enum: ['INR', 'USD'] },
                  preferredPeriod: { type: 'string', enum: ['annual', 'ttm'] },
                  defaultLandingPage: {
                    type: 'string',
                    enum: ['/watchlists', '/market', '/screener', '/research', '/favorites'],
                  },
                  theme: { type: 'string', enum: ['dark', 'light', 'system'] },
                  tableDensity: { type: 'string', enum: ['compact', 'comfortable'] },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Preferences updated successfully' },
          '400': { description: 'Validation error' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/watchlists': {
      get: {
        tags: ['Watchlists'],
        summary: 'List user watchlists',
        description:
          'Returns all watchlists owned by the authenticated user with item counts and summary info.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'List of watchlists' },
          '401': { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Watchlists'],
        summary: 'Create a new watchlist',
        description: 'Creates a named watchlist (up to 50 per user). Name must be unique per user.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 1, maxLength: 80, example: 'Growth Tech' },
                  description: { type: 'string', maxLength: 300, example: 'High ROE tech stocks' },
                },
                required: ['name'],
              },
            },
          },
        },
        responses: {
          '201': { description: 'Watchlist created' },
          '400': { description: 'Validation error or limit exceeded' },
          '409': { description: 'Watchlist name already exists' },
        },
      },
    },
    '/api/v1/watchlists/{watchlistId}': {
      get: {
        tags: ['Watchlists'],
        summary: 'Get watchlist details with live quotes',
        description:
          'Retrieves a single watchlist by ID including items and real-time coordinated market quotes.',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          '200': { description: 'Watchlist with items and quotes' },
          '404': { description: 'Watchlist not found' },
        },
      },
      patch: {
        tags: ['Watchlists'],
        summary: 'Update watchlist name and description',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 1, maxLength: 80 },
                  description: { type: 'string', maxLength: 300 },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Watchlist updated' },
          '404': { description: 'Watchlist not found' },
        },
      },
      delete: {
        tags: ['Watchlists'],
        summary: 'Delete watchlist',
        description: 'Deletes a watchlist and all contained items.',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          '200': { description: 'Watchlist deleted' },
          '404': { description: 'Watchlist not found' },
        },
      },
    },
    '/api/v1/watchlists/{watchlistId}/items': {
      post: {
        tags: ['Watchlists'],
        summary: 'Add stock to watchlist',
        description:
          'Adds an exchange-listed instrument to the watchlist (up to 100 items per watchlist).',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbol: { type: 'string', example: 'RELIANCE' },
                  exchange: { type: 'string', enum: ['NSE', 'BSE'], example: 'NSE' },
                  notes: { type: 'string', maxLength: 200, example: 'Core energy holding' },
                },
                required: ['symbol', 'exchange'],
              },
            },
          },
        },
        responses: {
          '201': { description: 'Item added to watchlist' },
          '400': { description: 'Limit exceeded or invalid instrument' },
          '409': { description: 'Item already exists in watchlist' },
        },
      },
    },
    '/api/v1/watchlists/{watchlistId}/items/reorder': {
      patch: {
        tags: ['Watchlists'],
        summary: 'Reorder watchlist items',
        description: 'Reorders instruments in a watchlist using an ordered symbols array.',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['symbols'],
                properties: {
                  symbols: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['RELIANCE', 'TCS'],
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Watchlist items reordered' },
          '400': { description: 'Symbols array is required' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/watchlists/{watchlistId}/items/{symbol}': {
      delete: {
        tags: ['Watchlists'],
        summary: 'Remove item from watchlist',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'watchlistId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE', 'US'] },
          },
        ],
        responses: {
          '200': { description: 'Item removed' },
          '404': { description: 'Item not found' },
        },
      },
    },
    '/api/v1/favorites': {
      get: {
        tags: ['Favorites'],
        summary: 'List user favorites with market quotes',
        description: 'Retrieves all user favorite equities with coordinated market quotes.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Favorites with quotes' },
          '401': { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Favorites'],
        summary: 'Add stock to favorites',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbol: { type: 'string', example: 'TCS' },
                  exchange: { type: 'string', enum: ['NSE', 'BSE'], example: 'NSE' },
                },
                required: ['symbol', 'exchange'],
              },
            },
          },
        },
        responses: {
          '201': { description: 'Added to favorites' },
          '400': { description: 'Invalid stock symbol' },
          '409': { description: 'Already in favorites' },
        },
      },
    },
    '/api/v1/favorites/{symbol}': {
      delete: {
        tags: ['Favorites'],
        summary: 'Remove stock from favorites',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'TCS' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE'] },
          },
        ],
        responses: {
          '200': { description: 'Removed from favorites' },
          '404': { description: 'Favorite not found' },
        },
      },
    },
    '/api/v1/news': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Market news feed',
        description:
          'Returns genuine verified market news with provenance and pagination. No fabricated news.',
        parameters: [
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE'] },
          },
          { name: 'symbol', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'category', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20 } },
          { name: 'offset', in: 'query', required: false, schema: { type: 'integer', default: 0 } },
        ],
        responses: {
          '200': { description: 'Market news feed response with data provenance' },
        },
      },
    },
    '/api/v1/news/status': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'News ingestion & provider health status',
        description: 'Returns provider health, telemetry, and last ingestion metrics.',
        responses: {
          '200': { description: 'News ingestion status' },
        },
      },
    },
    '/api/v1/news/ingest': {
      post: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Trigger news and announcements ingestion job',
        description:
          'Executes idempotent ingestion cycle across all active news and exchange announcement providers. Requires authentication.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Ingestion outcome report' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/stocks/{symbol}/news': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Company-specific market news',
        description: 'Returns verified news associated with the company symbol.',
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'RELIANCE' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE'], default: 'NSE' },
          },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10 } },
        ],
        responses: {
          '200': { description: 'Company news feed' },
        },
      },
    },
    '/api/v1/announcements': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Corporate disclosures feed',
        description: 'Official exchange filings and disclosures from NSE and BSE.',
        parameters: [
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE'] },
          },
          { name: 'symbol', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'category', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20 } },
          { name: 'offset', in: 'query', required: false, schema: { type: 'integer', default: 0 } },
        ],
        responses: {
          '200': { description: 'Announcements feed' },
        },
      },
    },
    '/api/v1/announcements/{announcementId}': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Announcement detail',
        description: 'Returns filing detail, metadata, source URL, and document attachment link.',
        parameters: [
          { name: 'announcementId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Announcement detail' },
          '404': { description: 'Announcement not found' },
        },
      },
    },
    '/api/v1/stocks/{symbol}/announcements': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Company-specific corporate announcements',
        description: 'Returns official exchange disclosures filed by the company.',
        parameters: [
          {
            name: 'symbol',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'TCS' },
          },
          {
            name: 'exchange',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['NSE', 'BSE'], default: 'NSE' },
          },
          { name: 'category', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 10 } },
        ],
        responses: {
          '200': { description: 'Company announcements feed' },
        },
      },
    },
    '/api/v1/users/me/watchlist-news': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Authenticated user watchlist news intelligence',
        description:
          'Returns deduplicated news for companies present in the authenticated user watchlists.',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'Watchlist intelligence news items' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/compare': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Compare multiple companies side-by-side',
        description: 'Retrieves verified financial, valuation, profitability, growth, and leverage metrics across 2 to 5 companies.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbols: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string', example: 'TCS' },
                        exchange: { type: 'string', example: 'NSE' },
                      },
                      required: ['symbol', 'exchange'],
                    },
                    minItems: 2,
                    maxItems: 5,
                  },
                  period: { type: 'string', enum: ['annual', 'quarterly', 'ttm'], default: 'annual' },
                  scope: { type: 'string', enum: ['consolidated', 'standalone'], default: 'consolidated' },
                },
                required: ['symbols'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Side-by-side company comparison result' },
          '400': { description: 'Validation error' },
        },
      },
    },
    '/api/v1/compare/peers/{symbol}': {
      get: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Discover verified peer companies',
        description: 'Discovers comparable companies sharing the same verified industry or sector classification with transparent match rationales.',
        parameters: [
          { name: 'symbol', in: 'path', required: true, schema: { type: 'string', example: 'INFY' } },
          { name: 'exchange', in: 'query', required: false, schema: { type: 'string', default: 'NSE' } },
        ],
        responses: {
          '200': { description: 'Suggested peers with match score and classification metadata' },
          '404': { description: 'Company not found' },
        },
      },
    },
    '/api/v1/compare/benchmarks': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Compute statistical peer group benchmarks',
        description: 'Calculates deterministic peer mean, median, min, max, percentile, and company ranks within the comparison set.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbols: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string' },
                        exchange: { type: 'string' },
                      },
                      required: ['symbol', 'exchange'],
                    },
                    minItems: 2,
                  },
                  period: { type: 'string', enum: ['annual', 'quarterly', 'ttm'] },
                },
                required: ['symbols'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Statistical benchmarks and company percentile rankings' },
        },
      },
    },
    '/api/v1/compare/history': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Multi-company historical trends and normalized price performance',
        description: 'Extracts historical financial statement trends and normalized price performance series (base=100) across selected companies.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbols: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string' },
                        exchange: { type: 'string' },
                      },
                      required: ['symbol', 'exchange'],
                    },
                    minItems: 1,
                    maxItems: 5,
                  },
                  period: { type: 'string', enum: ['annual', 'quarterly', 'ttm'] },
                  interval: { type: 'string', enum: ['1M', '3M', '6M', '1Y', '5Y'] },
                },
                required: ['symbols'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Historical financial trends and normalized performance points' },
        },
      },
    },
    '/api/v1/ai/comparison-analysis': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'AI-grounded comparative company analysis',
        description: 'Generates evidence-grounded comparative synthesis explaining differences in profitability, leverage, growth, and valuation.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  symbols: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string' },
                        exchange: { type: 'string' },
                      },
                      required: ['symbol', 'exchange'],
                    },
                    minItems: 2,
                    maxItems: 5,
                  },
                  period: { type: 'string', enum: ['annual', 'quarterly', 'ttm'] },
                },
                required: ['symbols'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Evidence-backed comparative synthesis' },
        },
      },
    },
    '/api/v1/compare/saved': {
      get: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'List user saved comparisons',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'User saved comparisons list' },
          '401': { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Save a company comparison configuration',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'IT Giants Comparison' },
                  description: { type: 'string' },
                  symbols: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string' },
                        exchange: { type: 'string' },
                      },
                      required: ['symbol', 'exchange'],
                    },
                    minItems: 2,
                    maxItems: 5,
                  },
                  period: { type: 'string', enum: ['annual', 'quarterly', 'ttm'] },
                },
                required: ['name', 'symbols'],
              },
            },
          },
        },
        responses: {
          '201': { description: 'Saved comparison created' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/health/ready': {
      get: {
        tags: ['System'],
        summary: 'Readiness probe',
        description:
          'Returns ready only when mandatory dependencies, including the database, are available. Optional cache or worker degradation does not by itself mark the service unready.',
        responses: {
          '200': { description: 'Application is ready to serve requests' },
          '503': { description: 'A mandatory dependency is unavailable' },
        },
      },
    },
    '/api/v1/health/dependencies': {
      get: {
        tags: ['System'],
        summary: 'Dependency status',
        description: 'Returns sanitized dependency status without credentials or connection strings.',
        responses: {
          '200': { description: 'Dependency status payload' },
        },
      },
    },
    '/api/v1/metrics': {
      get: {
        tags: ['System'],
        summary: 'Operational metrics',
        responses: {
          '200': { description: 'Process and HTTP metrics snapshot' },
        },
      },
    },
    '/api/v1/auth/session': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current authenticated session',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Authenticated user' },
          '401': { description: 'Missing, invalid, or expired session' },
        },
      },
    },
    '/api/v1/news/{newsId}': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'News item detail',
        parameters: [{ name: 'newsId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'News item' },
          '404': { description: 'News item not found' },
        },
      },
    },
    '/api/v1/news/{newsId}/summarize': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Grounded news summary',
        parameters: [{ name: 'newsId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Summary generated from the stored news item' },
          '404': { description: 'News item not found' },
        },
      },
    },
    '/api/v1/announcements/{announcementId}/summarize': {
      get: {
        tags: ['Market News & Corporate Announcements'],
        summary: 'Grounded announcement summary',
        parameters: [
          { name: 'announcementId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Summary generated from the stored announcement' },
          '404': { description: 'Announcement not found' },
        },
      },
    },
    '/api/v1/compare/saved/{id}': {
      get: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Get a saved comparison',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Saved comparison' },
          '401': { description: 'Unauthorized' },
          '404': { description: 'Not found' },
        },
      },
      patch: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Update a saved comparison',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Updated saved comparison' },
          '401': { description: 'Unauthorized' },
        },
      },
      delete: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Delete a saved comparison',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Deleted' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/compare/saved/{id}/duplicate': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'Duplicate a saved comparison',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Duplicated comparison' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/compare/ai-analysis': {
      post: {
        tags: ['Company Comparison & Peer Benchmarking'],
        summary: 'AI comparison analysis alias',
        responses: {
          '200': { description: 'Evidence-backed comparative synthesis' },
        },
      },
    },
    '/api/v1/portfolios': {
      get: {
        tags: ['Portfolios'],
        summary: 'List portfolios',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Portfolio list' },
          '401': { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Portfolios'],
        summary: 'Create a portfolio',
        security: [{ BearerAuth: [] }],
        responses: {
          '201': { description: 'Portfolio created' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/portfolios/{portfolioId}': {
      get: {
        tags: ['Portfolios'],
        summary: 'Get a portfolio',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Portfolio detail' },
          '401': { description: 'Unauthorized' },
          '404': { description: 'Not found' },
        },
      },
      patch: {
        tags: ['Portfolios'],
        summary: 'Update a portfolio',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Updated portfolio' },
          '401': { description: 'Unauthorized' },
        },
      },
      delete: {
        tags: ['Portfolios'],
        summary: 'Delete a portfolio',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Deleted' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/portfolios/{portfolioId}/holdings': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio holdings with FX status',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Holdings. Converted values are omitted when FX is unavailable.' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/portfolios/{portfolioId}/summary': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio valuation summary',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Summary including fxStatus' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/portfolios/{portfolioId}/allocation': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio allocation',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Allocation breakdown' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/performance': {
      get: {
        tags: ['Portfolios'],
        summary: 'Historical portfolio performance',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Performance series. Coverage is reduced when prices or FX are unavailable.' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/v1/portfolios/{portfolioId}/performance/xirr': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio XIRR',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'XIRR result' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/performance/twr': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio time-weighted return',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'range', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'TWR result' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/risk': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio risk analytics',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Risk analytics' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/tax/capital-gains': {
      get: {
        tags: ['Portfolios'],
        summary: 'Preliminary capital gains estimate',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Capital gains' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/tax/lots': {
      get: {
        tags: ['Portfolios'],
        summary: 'Tax lots',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Tax lots' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/dividends': {
      get: {
        tags: ['Portfolios'],
        summary: 'Portfolio dividend summary',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Dividend summary' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/holdings/consolidated': {
      get: {
        tags: ['Portfolios'],
        summary: 'Consolidated holdings across broker accounts',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Consolidated holdings' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/import/reconciliation': {
      get: {
        tags: ['Portfolios'],
        summary: 'Import reconciliation',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Reconciliation result' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/brokers': {
      get: {
        tags: ['Portfolios'],
        summary: 'List broker accounts',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Broker accounts' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Portfolios'],
        summary: 'Create broker account',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Broker account created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/brokers/{brokerId}': {
      delete: {
        tags: ['Portfolios'],
        summary: 'Delete broker account',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'brokerId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Broker account removed' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/calendar/events': {
      get: {
        tags: ['Calendar'],
        summary: 'List investment calendar events',
        parameters: [
          { name: 'from', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'to', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'symbol', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Calendar events' } },
      },
    },
    '/api/v1/calendar/events/ingest/{symbol}': {
      get: {
        tags: ['Calendar'],
        summary: 'Ingest calendar events for a symbol (admin, deprecated GET alias)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'symbol', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Ingested events' },
          '401': { description: 'Unauthorized' },
          '403': { description: 'Admin required' },
        },
      },
      post: {
        tags: ['Calendar'],
        summary: 'Ingest calendar events for a symbol (admin)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'symbol', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Ingested events' },
          '401': { description: 'Unauthorized' },
          '403': { description: 'Admin required' },
        },
      },
    },
    '/api/v1/calendar/subscriptions': {
      get: {
        tags: ['Calendar'],
        summary: 'List event subscriptions',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Subscriptions' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Calendar'],
        summary: 'Create or update an event subscription',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Subscription saved' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/calendar/reminders': {
      get: {
        tags: ['Calendar'],
        summary: 'List event reminders',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Reminders' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Calendar'],
        summary: 'Create an event reminder',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Reminder created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/transactions': {
      get: {
        tags: ['Portfolios'],
        summary: 'List portfolio transactions',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Transactions' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Portfolios'],
        summary: 'Record a portfolio transaction',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Transaction recorded' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/transactions/export': {
      get: {
        tags: ['Portfolios'],
        summary: 'Export transactions as CSV',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'CSV export' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/transactions/{transactionId}': {
      get: {
        tags: ['Portfolios'],
        summary: 'Get a transaction',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'transactionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Transaction' }, '401': { description: 'Unauthorized' } },
      },
      patch: {
        tags: ['Portfolios'],
        summary: 'Update a transaction',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'transactionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Updated transaction' }, '401': { description: 'Unauthorized' } },
      },
      delete: {
        tags: ['Portfolios'],
        summary: 'Delete a transaction',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'transactionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/import/preview': {
      post: {
        tags: ['Portfolios'],
        summary: 'Preview a transaction import',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Import preview' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/portfolios/{portfolioId}/import/confirm': {
      post: {
        tags: ['Portfolios'],
        summary: 'Confirm a transaction import',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'portfolioId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Import committed' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/supported-types': {
      get: {
        tags: ['Alerts'],
        summary: 'Supported alert types',
        responses: { '200': { description: 'Alert type catalog' } },
      },
    },
    '/api/v1/alerts': {
      get: {
        tags: ['Alerts'],
        summary: 'List alert rules',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Alert rules' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Alerts'],
        summary: 'Create an alert rule',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Alert created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/preview': {
      post: {
        tags: ['Alerts'],
        summary: 'Preview an alert rule',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Preview result' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/evaluate': {
      post: {
        tags: ['Alerts'],
        summary: 'Evaluate alert rules',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Evaluation result' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/scheduler-status': {
      get: {
        tags: ['Alerts'],
        summary: 'Alert scheduler status',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Scheduler status' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/{alertId}': {
      get: {
        tags: ['Alerts'],
        summary: 'Get an alert rule',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Alert rule' }, '401': { description: 'Unauthorized' } },
      },
      patch: {
        tags: ['Alerts'],
        summary: 'Update an alert rule',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated alert' }, '401': { description: 'Unauthorized' } },
      },
      delete: {
        tags: ['Alerts'],
        summary: 'Delete an alert rule',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/{alertId}/enable': {
      post: {
        tags: ['Alerts'],
        summary: 'Enable an alert rule',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Enabled' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/{alertId}/disable': {
      post: {
        tags: ['Alerts'],
        summary: 'Disable an alert rule',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Disabled' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/alerts/{alertId}/events': {
      get: {
        tags: ['Alerts'],
        summary: 'List alert events',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'alertId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Alert events' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List notifications',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Notifications' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Unread notification count',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Unread count' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark all notifications read',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Updated' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications/preferences': {
      get: {
        tags: ['Notifications'],
        summary: 'Get notification preferences',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Preferences' }, '401': { description: 'Unauthorized' } },
      },
      patch: {
        tags: ['Notifications'],
        summary: 'Update notification preferences',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Updated preferences' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications/{notificationId}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark a notification read',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'notificationId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/notifications/{notificationId}': {
      delete: {
        tags: ['Notifications'],
        summary: 'Delete a notification',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'notificationId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/templates': {
      get: {
        tags: ['Research'],
        summary: 'List research report templates',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Templates' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research': {
      get: {
        tags: ['Research'],
        summary: 'List research projects',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Projects' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Research'],
        summary: 'Create a research project',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Project created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}': {
      get: {
        tags: ['Research'],
        summary: 'Get a research project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Project' }, '401': { description: 'Unauthorized' } },
      },
      patch: {
        tags: ['Research'],
        summary: 'Update a research project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated project' }, '401': { description: 'Unauthorized' } },
      },
      delete: {
        tags: ['Research'],
        summary: 'Delete a research project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/notes': {
      get: {
        tags: ['Research'],
        summary: 'List research notes',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Notes' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Research'],
        summary: 'Create a research note',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Note created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/notes/{noteId}': {
      patch: {
        tags: ['Research'],
        summary: 'Update a research note',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'noteId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Updated note' }, '401': { description: 'Unauthorized' } },
      },
      delete: {
        tags: ['Research'],
        summary: 'Delete a research note',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'noteId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports': {
      get: {
        tags: ['Research'],
        summary: 'List research reports',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Reports' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Research'],
        summary: 'Create a research report',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'researchId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Report created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}': {
      get: {
        tags: ['Research'],
        summary: 'Get a research report',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Report' }, '401': { description: 'Unauthorized' } },
      },
      patch: {
        tags: ['Research'],
        summary: 'Update a research report',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Updated report' }, '401': { description: 'Unauthorized' } },
      },
      delete: {
        tags: ['Research'],
        summary: 'Delete a research report',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Deleted' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}/generate-section': {
      post: {
        tags: ['Research'],
        summary: 'Generate a report section',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Generated section' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}/refresh': {
      post: {
        tags: ['Research'],
        summary: 'Refresh a research report',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Refresh diff' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}/versions': {
      get: {
        tags: ['Research'],
        summary: 'List report versions',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Versions' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}/export/pdf': {
      get: {
        tags: ['Research'],
        summary: 'Export report PDF',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'PDF document' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/research/{researchId}/reports/{reportId}/export/csv': {
      get: {
        tags: ['Research'],
        summary: 'Export report CSV',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'researchId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'reportId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'CSV document' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/copilot/sessions': {
      get: {
        tags: ['Copilot'],
        summary: 'List copilot sessions',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Sessions' }, '401': { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Copilot'],
        summary: 'Create copilot session',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Created' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/copilot/sessions/{id}': {
      get: {
        tags: ['Copilot'],
        summary: 'Get copilot session',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Session' }, '404': { description: 'Not found' } },
      },
      delete: {
        tags: ['Copilot'],
        summary: 'Delete copilot session',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' }, '404': { description: 'Not found' } },
      },
    },
    '/api/v1/copilot/sessions/{id}/messages': {
      post: {
        tags: ['Copilot'],
        summary: 'Ask a copilot question',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Turn' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/v1/copilot/documents': {
      get: {
        tags: ['Copilot'],
        summary: 'List uploaded documents',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Documents' } },
      },
      post: {
        tags: ['Copilot'],
        summary: 'Upload annual report PDF',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Uploaded' } },
      },
    },
    '/api/v1/copilot/documents/{id}': {
      get: {
        tags: ['Copilot'],
        summary: 'Get uploaded document',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Document' }, '404': { description: 'Not found' } },
      },
    },
    '/api/v1/copilot/documents/{id}/download': {
      get: {
        tags: ['Copilot'],
        summary: 'Download private PDF',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'PDF' }, '404': { description: 'Not found' } },
      },
    },
    '/api/v1/copilot/documents/{id}/ask': {
      post: {
        tags: ['Copilot'],
        summary: 'Ask a question about an uploaded document',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Answer' } },
      },
    },
    '/api/v1/copilot/documents/{id}/analyze': {
      post: {
        tags: ['Copilot'],
        summary: 'Analyze uploaded annual report',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Analysis' } },
      },
    },
    '/api/v1/copilot/analysis/quarterly': {
      post: {
        tags: ['Copilot'],
        summary: 'Deterministic quarterly QoQ and YoY analysis',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Quarterly tables' } },
      },
    },
    '/api/v1/copilot/analysis/news': {
      post: {
        tags: ['Copilot'],
        summary: 'News and disclosure analysis',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'News analysis' } },
      },
    },
    '/api/v1/copilot/analysis/bull-bear': {
      post: {
        tags: ['Copilot'],
        summary: 'Evidence-bounded bull and bear arguments',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Bull bear' } },
      },
    },
    '/api/v1/copilot/analysis/peers': {
      post: {
        tags: ['Copilot'],
        summary: 'Peer analysis',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Peers' } },
      },
    },
    '/api/v1/copilot/analysis/risk': {
      post: {
        tags: ['Copilot'],
        summary: 'Risk explanation from deterministic flags',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Risk' } },
      },
    },
    '/api/v1/copilot/analysis/explain': {
      post: {
        tags: ['Copilot'],
        summary: 'Deterministic financial metric explanation',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Explanation' } },
      },
    },
    '/api/v1/risk/company/{companyId}': {
      get: {
        tags: ['Risk'],
        summary: 'Company red flags',
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Flags' } },
      },
    },
    '/api/v1/risk/company/{companyId}/history': {
      get: {
        tags: ['Risk'],
        summary: 'Red flag history',
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'History' } },
      },
    },
    '/api/v1/risk/company/{companyId}/summary': {
      get: {
        tags: ['Risk'],
        summary: 'Red flag summary',
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Summary' } },
      },
    },
    '/api/v1/risk/company/{companyId}/evaluate': {
      post: {
        tags: ['Risk'],
        summary: 'Evaluate company red flags',
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Evaluated flags' } },
      },
    },
    '/api/v1/risk/flags/{flagId}': {
      get: {
        tags: ['Risk'],
        summary: 'Red flag detail',
        parameters: [{ name: 'flagId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Flag' }, '404': { description: 'Not found' } },
      },
    },
    '/api/v1/valuation/company/{companyId}/financial-inputs': {
      get: {
        tags: ['Valuation Studio'],
        summary: 'Valuation financial inputs',
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Inputs' } },
      },
    },
    '/api/v1/valuation/company/{companyId}/peers': {
      get: {
        tags: ['Valuation Studio'],
        summary: 'Peer multiples for studio',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Peers' } },
      },
    },
    '/api/v1/valuation/models': {
      get: {
        tags: ['Valuation Studio'],
        summary: 'List valuation models',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Models' } },
      },
      post: {
        tags: ['Valuation Studio'],
        summary: 'Create valuation model',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Created' } },
      },
    },
    '/api/v1/valuation/models/{id}': {
      get: {
        tags: ['Valuation Studio'],
        summary: 'Get valuation model',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Model' }, '404': { description: 'Not found' } },
      },
      patch: {
        tags: ['Valuation Studio'],
        summary: 'Update valuation model',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated' }, '404': { description: 'Not found' } },
      },
      delete: {
        tags: ['Valuation Studio'],
        summary: 'Delete valuation model',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/api/v1/valuation/models/{id}/reproduce': {
      post: {
        tags: ['Valuation Studio'],
        summary: 'Reproduce valuation from stored snapshot',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Reproduced result' } },
      },
    },
    '/api/v1/valuation/models/{id}/calculate': {
      post: {
        tags: ['Valuation Studio'],
        summary: 'Calculate valuation model',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Result' } },
      },
    },
    '/api/v1/valuation/models/{id}/scenarios': {
      post: {
        tags: ['Valuation Studio'],
        summary: 'Run bull base bear scenarios',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Scenarios' } },
      },
    },
    '/api/v1/valuation/models/{id}/sensitivity': {
      post: {
        tags: ['Valuation Studio'],
        summary: 'Run sensitivity tables',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Sensitivity' } },
      },
    },
    '/api/v1/valuation/models/{id}/duplicate': {
      post: {
        tags: ['Valuation Studio'],
        summary: 'Duplicate valuation model',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Duplicated' } },
      },
    },
  },
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT authorization token (obtained via Supabase auth)',
      },
    },
    headers: {
      'X-Request-ID': {
        description: 'Unique UUID correlation identifier for tracing and structured logs',
        schema: {
          type: 'string',
          format: 'uuid',
          example: '8df9a8b1-3450-4847-a859-f9c1b4b1a456',
        },
      },
    },
    parameters: {
      RequestIdHeader: {
        name: 'X-Request-ID',
        in: 'header',
        required: false,
        description:
          'Optional caller-supplied request correlation ID. If omitted, the API generates a new UUID.',
        schema: {
          type: 'string',
        },
      },
    },
    schemas: {
      AssetType: {
        type: 'string',
        enum: ASSET_TYPES,
        description: 'Supported financial instrument asset classifications',
        example: 'equity',
      },
      Market: {
        type: 'string',
        enum: MARKETS,
        description: 'Supported market jurisdictions and asset exchanges',
        example: 'nse',
      },
      Pagination: {
        type: 'object',
        properties: {
          page: {
            type: 'integer',
            example: 1,
          },
          pageSize: {
            type: 'integer',
            example: 20,
          },
          total: {
            type: 'integer',
            example: 154,
          },
        },
        required: ['page', 'pageSize', 'total'],
      },
      ApiError: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [false],
            example: false,
          },
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'string',
                example: 'NOT_FOUND',
              },
              message: {
                type: 'string',
                example: 'Requested resource was not found',
              },
              details: {
                type: 'object',
                description: 'Optional error details or validation breakdowns',
              },
            },
            required: ['code', 'message'],
          },
        },
        required: ['success', 'error'],
      },
      ValidationError: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [false],
            example: false,
          },
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'string',
                enum: ['VALIDATION_ERROR'],
                example: 'VALIDATION_ERROR',
              },
              message: {
                type: 'string',
                example: 'Invalid request data',
              },
              details: {
                type: 'object',
                description: 'Zod validation issue breakdown grouped by target field',
              },
            },
            required: ['code', 'message'],
          },
        },
        required: ['success', 'error'],
      },
      RootServiceResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              service: {
                type: 'string',
                example: 'equitylensai-api',
              },
              status: {
                type: 'string',
                example: 'ok',
              },
              version: {
                type: 'string',
                example: 'v1',
              },
              health: {
                type: 'string',
                example: '/api/v1/health',
              },
              docs: {
                type: 'string',
                example: '/docs',
              },
              openapi: {
                type: 'string',
                example: '/openapi.json',
              },
            },
            required: ['service', 'status', 'version', 'health', 'docs', 'openapi'],
          },
        },
        required: ['success', 'data'],
      },
      V1IndexResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              service: {
                type: 'string',
                example: 'equitylensai-api',
              },
              status: {
                type: 'string',
                example: 'ok',
              },
              version: {
                type: 'string',
                example: 'v1',
              },
              endpoints: {
                type: 'object',
                properties: {
                  health: {
                    type: 'string',
                    example: '/api/v1/health',
                  },
                  docs: {
                    type: 'string',
                    example: '/docs',
                  },
                  openapi: {
                    type: 'string',
                    example: '/api/v1/openapi.json',
                  },
                },
                required: ['health', 'docs', 'openapi'],
              },
            },
            required: ['service', 'status', 'version', 'endpoints'],
          },
        },
        required: ['success', 'data'],
      },
      HealthResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                example: 'ok',
              },
              service: {
                type: 'string',
                example: 'equitylensai-api',
              },
              timestamp: {
                type: 'string',
                format: 'date-time',
                example: '2026-10-14T13:45:00.000Z',
              },
            },
            required: ['status', 'service', 'timestamp'],
          },
        },
        required: ['success', 'data'],
      },
      Instrument: {
        type: 'object',
        properties: {
          symbol: {
            type: 'string',
            example: 'RELIANCE',
          },
          name: {
            type: 'string',
            example: 'Reliance Industries Ltd.',
          },
          type: {
            $ref: '#/components/schemas/AssetType',
          },
          market: {
            $ref: '#/components/schemas/Market',
          },
          exchange: {
            type: 'string',
            example: 'NSE',
          },
          currency: {
            type: 'string',
            example: 'INR',
          },
        },
        required: ['symbol', 'name', 'type', 'market', 'exchange', 'currency'],
      },
      InstrumentSearchResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  $ref: '#/components/schemas/Instrument',
                },
              },
              pagination: {
                $ref: '#/components/schemas/Pagination',
              },
            },
            required: ['items', 'pagination'],
          },
        },
        required: ['success', 'data'],
      },
      InstrumentDetailResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              symbol: {
                type: 'string',
                example: 'AAPL',
              },
              name: {
                type: 'string',
                example: 'Apple Inc.',
              },
              price: {
                type: 'number',
                example: 228.45,
              },
              change: {
                type: 'number',
                example: 1.25,
              },
              changePercent: {
                type: 'number',
                example: 0.55,
              },
              currency: {
                type: 'string',
                example: 'USD',
              },
              marketCap: {
                type: 'number',
                example: 3480000000000,
              },
              peRatio: {
                type: 'number',
                example: 34.2,
              },
            },
            required: ['symbol', 'name', 'price', 'change', 'changePercent', 'currency'],
          },
        },
        required: ['success', 'data'],
      },
      NormalizedQuoteResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              symbol: { type: 'string', example: 'RELIANCE' },
              name: { type: 'string', example: 'Reliance Industries Ltd' },
              exchange: { type: 'string', example: 'NSE' },
              market: { type: 'string', example: 'nse' },
              assetType: { type: 'string', example: 'equity' },
              currency: { type: 'string', example: 'INR' },
              price: { type: 'number', nullable: true, example: 1174.6 },
              change: { type: 'number', nullable: true, example: 7.9 },
              changePercent: { type: 'number', nullable: true, example: 0.68 },
              open: { type: 'number', nullable: true, example: 1167.0 },
              high: { type: 'number', nullable: true, example: 1188.0 },
              low: { type: 'number', nullable: true, example: 1162.7 },
              previousClose: { type: 'number', nullable: true, example: 1166.7 },
              volume: { type: 'number', nullable: true, example: 10938195 },
              source: { type: 'string', example: 'angel' },
              observedAt: { type: 'string', format: 'date-time' },
              retrievedAt: { type: 'string', format: 'date-time' },
              freshness: {
                type: 'string',
                enum: ['live', 'delayed', 'eod', 'historical', 'stale', 'unavailable'],
              },
              isStale: { type: 'boolean', example: false },
            },
            required: [
              'symbol',
              'name',
              'exchange',
              'market',
              'currency',
              'source',
              'observedAt',
              'retrievedAt',
              'freshness',
              'isStale',
            ],
          },
        },
        required: ['success', 'data'],
      },
      HistoricalPricesResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              symbol: { type: 'string', example: 'RELIANCE' },
              exchange: { type: 'string', example: 'NSE' },
              interval: { type: 'string', example: 'ONE_DAY' },
              fromDate: { type: 'string' },
              toDate: { type: 'string' },
              source: { type: 'string', example: 'angel' },
              retrievedAt: { type: 'string', format: 'date-time' },
              candles: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    timestamp: { type: 'string', format: 'date-time' },
                    open: { type: 'number' },
                    high: { type: 'number' },
                    low: { type: 'number' },
                    close: { type: 'number' },
                    volume: { type: 'number', nullable: true },
                    adjustedClose: { type: 'number', nullable: true },
                  },
                  required: ['timestamp', 'open', 'high', 'low', 'close'],
                },
              },
            },
            required: [
              'symbol',
              'exchange',
              'interval',
              'fromDate',
              'toDate',
              'candles',
              'source',
              'retrievedAt',
            ],
          },
        },
        required: ['success', 'data'],
      },
      AiResearchRequest: {
        type: 'object',
        properties: {
          symbol: {
            type: 'string',
            maxLength: 30,
            example: 'RELIANCE',
            description: 'Supported instrument ticker symbol',
          },
          exchange: {
            type: 'string',
            maxLength: 10,
            description: 'Exchange code; required if symbol resolves ambiguously',
          },
          question: {
            type: 'string',
            minLength: 10,
            maxLength: 800,
            example: 'Explain the available profitability and financial risk evidence.',
          },
          comparisonInstrument: {
            type: 'object',
            properties: {
              symbol: { type: 'string', maxLength: 30 },
              exchange: { type: 'string', maxLength: 10 },
            },
            required: ['symbol'],
          },
        },
        required: ['symbol', 'question'],
        additionalProperties: false,
      },
      AiResearchResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              schemaVersion: { type: 'string', enum: ['1.0'] },
              instrument: { $ref: '#/components/schemas/AiResearchInstrument' },
              comparisonInstrument: {
                $ref: '#/components/schemas/AiResearchInstrument',
                nullable: true,
              },
              question: { type: 'string' },
              intent: {
                type: 'string',
                enum: [
                  'GENERAL',
                  'PROFITABILITY',
                  'GROWTH',
                  'VALUATION',
                  'LIQUIDITY',
                  'CASH_FLOW',
                  'DEBT',
                  'RISK',
                  'HISTORICAL_PERFORMANCE',
                  'COMPARISON',
                ],
              },
              summary: { $ref: '#/components/schemas/AiResearchClaim' },
              overallAssessment: { $ref: '#/components/schemas/AiResearchAssessment' },
              sections: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchSection' },
              },
              strengths: { type: 'array', items: { $ref: '#/components/schemas/AiResearchClaim' } },
              riskFactors: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchClaim' },
              },
              growthSignals: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchClaim' },
              },
              valuationObservations: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchClaim' },
              },
              financialObservations: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchClaim' },
              },
              missingData: { type: 'array', items: { type: 'string' } },
              evidence: {
                type: 'array',
                items: { $ref: '#/components/schemas/AiResearchEvidence' },
              },
              confidence: { $ref: '#/components/schemas/AiResearchConfidence' },
              disclaimer: { type: 'string' },
            },
            required: [
              'schemaVersion',
              'instrument',
              'comparisonInstrument',
              'question',
              'intent',
              'summary',
              'overallAssessment',
              'sections',
              'strengths',
              'riskFactors',
              'growthSignals',
              'valuationObservations',
              'financialObservations',
              'missingData',
              'evidence',
              'confidence',
              'disclaimer',
            ],
          },
        },
        required: ['success', 'data'],
      },
      AiResearchInstrument: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          exchange: { type: 'string' },
          name: { type: 'string', nullable: true },
        },
        required: ['symbol', 'exchange', 'name'],
      },
      AiResearchClaim: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          evidenceIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['text', 'evidenceIds'],
      },
      AiResearchAssessment: {
        type: 'object',
        properties: {
          label: {
            type: 'string',
            enum: ['POSITIVE', 'NEGATIVE', 'MIXED', 'INSUFFICIENT_DATA'],
          },
          explanation: { type: 'string' },
          evidenceIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['label', 'explanation', 'evidenceIds'],
      },
      AiResearchSection: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          analysis: { $ref: '#/components/schemas/AiResearchClaim' },
          risks: {
            type: 'array',
            items: { $ref: '#/components/schemas/AiResearchClaim' },
          },
          limitations: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'analysis', 'risks', 'limitations'],
      },
      AiResearchConfidence: {
        type: 'object',
        properties: {
          level: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LIMITED', 'LOW'] },
          explanation: { type: 'string' },
          availableEvidence: { type: 'integer', minimum: 0 },
          totalEvidence: { type: 'integer', minimum: 1 },
        },
        required: ['level', 'explanation', 'availableEvidence', 'totalEvidence'],
      },
      AiResearchEvidence: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: ['statement', 'metric', 'health_score', 'market_quote', 'market_history'],
          },
          metric: { type: 'string' },
          value: { nullable: true, oneOf: [{ type: 'number' }, { type: 'string' }] },
          unit: { type: 'string', nullable: true },
          period: { type: 'string', nullable: true },
          periodType: { type: 'string', enum: ['annual', 'quarterly', 'ttm'] },
          source: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time', nullable: true },
          calculationVersion: { type: 'string' },
          freshness: { type: 'string' },
          stale: { type: 'boolean' },
        },
        required: ['id', 'type', 'metric', 'value', 'unit', 'period', 'source', 'timestamp'],
      },
      MarketOverviewResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              market: {
                $ref: '#/components/schemas/Market',
              },
              indices: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: {
                      type: 'string',
                      example: 'NIFTY 50',
                    },
                    value: {
                      type: 'number',
                      example: 25120.35,
                    },
                    change: {
                      type: 'number',
                      example: 84.5,
                    },
                    changePercent: {
                      type: 'number',
                      example: 0.34,
                    },
                  },
                  required: ['name', 'value', 'change', 'changePercent'],
                },
              },
              marketBreadth: {
                type: 'object',
                properties: {
                  advances: {
                    type: 'integer',
                    example: 1420,
                  },
                  declines: {
                    type: 'integer',
                    example: 980,
                  },
                  unchanged: {
                    type: 'integer',
                    example: 110,
                  },
                },
                required: ['advances', 'declines', 'unchanged'],
              },
            },
            required: ['market', 'indices', 'marketBreadth'],
          },
        },
        required: ['success', 'data'],
      },
      Watchlist: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: 'c6a4e321-4f2b-426b-88a4-0e782e4f0a21',
          },
          name: {
            type: 'string',
            example: 'Semiconductor Leaders',
          },
          items: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/Instrument',
            },
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
        },
        required: ['id', 'name', 'items', 'createdAt'],
      },
      WatchlistsResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            enum: [true],
          },
          data: {
            type: 'object',
            properties: {
              watchlists: {
                type: 'array',
                items: {
                  $ref: '#/components/schemas/Watchlist',
                },
              },
            },
            required: ['watchlists'],
          },
        },
        required: ['success', 'data'],
      },
      UserProfile: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' },
          fullName: { type: 'string', nullable: true },
          avatarUrl: { type: 'string', nullable: true },
          bio: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
        required: ['id', 'email', 'createdAt', 'updatedAt'],
      },
      UserPreferences: {
        type: 'object',
        properties: {
          userId: { type: 'string', format: 'uuid' },
          defaultExchange: { type: 'string', enum: ['NSE', 'BSE'] },
          preferredCurrency: { type: 'string', enum: ['INR', 'USD'] },
          statementPeriod: { type: 'string', enum: ['annual', 'quarterly'] },
          landingPage: { type: 'string' },
          theme: { type: 'string', enum: ['dark', 'light', 'system'] },
          tableDensity: { type: 'string', enum: ['compact', 'normal', 'comfortable'] },
          updatedAt: { type: 'string', format: 'date-time' },
        },
        required: [
          'userId',
          'defaultExchange',
          'preferredCurrency',
          'statementPeriod',
          'landingPage',
          'theme',
          'tableDensity',
        ],
      },
      UserFavorite: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          symbol: { type: 'string' },
          exchange: { type: 'string', enum: ['NSE', 'BSE'] },
          companyName: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          quote: {
            type: 'object',
            nullable: true,
            properties: {
              price: { type: 'number' },
              change: { type: 'number' },
              changePercent: { type: 'number' },
              currency: { type: 'string' },
              freshness: { type: 'string' },
            },
          },
        },
        required: ['id', 'userId', 'symbol', 'exchange', 'createdAt'],
      },
    },
  },
} as const;
