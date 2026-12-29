# Phase 4 known limits

Phase 4 adds an authenticated research copilot, document upload, deterministic red flags, and a Valuation Studio. The following limits remain in force:

- Structured shareholding percentages and promoter pledge data require a licensed feed. RED-007 and RED-008 stay unavailable and are not inferred from filing titles or PDFs.
- Segment financials are unavailable. Quarterly analysis does not invent segment performance.
- Statement scope remains unverified.
- Mixed listing and statement currencies do not produce price-based studio outputs.
- Live financials continue to come from the existing Yahoo-backed financial service and in-memory cache.
- Gemini features stay optional behind `AI_RESEARCH_ENABLED` and a backend-only API key.
- Copilot output length is controlled by `COPILOT_MAX_OUTPUT_TOKENS`.
- PDF table extraction is marked unavailable when tables cannot be recovered; narrative text may still be stored. Page or section locations are reported only when extraction can recover them.
- DCF / intrinsic value is cited only when a saved or calculated Valuation Studio result exists.
- RED-009 uses compatible valuation history and does not treat a high or low multiple as distress. It is skipped when history is insufficient.
- Portfolio notifications for newly critical flags remain unimplemented.
- Screener execution still requires the Phase 3 database migration if that table is unapplied.
- Development persistence for sessions, documents, flags, and models requires Supabase. Automated tests use in-memory stores.
- This workspace currently has no `backend/.env`, no Supabase CLI, and a running API that returns `DATABASE_NOT_CONFIGURED`. Live create/list/reopen against Postgres and Gemini-backed browser flows cannot be completed until those services are configured and `supabase/migrations/20261230120000_phase4_copilot_risk_valuation.sql` is applied.

Existing `POST /api/v1/ai/research` and `/api/v1/research` workbench routes are unchanged.
