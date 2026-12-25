# Trading AI Implementation Plan

**Workspace:** `TRADING_AI`
**Status:** Read-only foundation, INDODAX Trade API 2.0 ticker/depth/trades adapters, and separate legacy public pair metadata adapter
**Execution principle:** one verified component at a time

## 0. Repository and integration baseline

- [x] Create isolated feature branch.
- [x] Confirm existing HQ Worker + D1 architecture.
- [x] Audit existing Telegram WebApp Owner authentication and dashboard API.
- [x] Audit GitHub Pages assembly workflow.
- [x] Confirm existing task/workspace enums are limited to HQ, PRB, NARA.
- [x] Add isolated Trading AI state migration with RESEARCH-only defaults.
- [x] Add authenticated read-only `GET /api/trading/status`.
- [x] Add initial Trading AI mobile dashboard with explicit unavailable-data states.
- [x] Add authentication and default-state tests.
- [x] Add first INDODAX public 24-hour ticker adapter and deterministic tests.
- [ ] Run full Worker test suite and migration checks in CI for the latest commit.
- [ ] Review and merge the feature branch.
- [ ] Deploy Worker migration/API and GitHub Pages only after review.

## 1. Workspace foundation

Current deliverables:
- Dedicated `trading_workspace_state` table.
- Default mode `RESEARCH`.
- INDODAX connector status `NOT_CONFIGURED`.
- Live execution disabled.
- No account credentials, balances, positions, or orders stored.
- Trading state remains separate from existing HQ, PRB, and NARA task enums.

Acceptance:
- Existing PRB and Nara workflows remain unchanged.
- Trading status endpoint requires authenticated Owner session.
- No live execution path is exposed.

## 2. Owner dashboard

Current deliverables:
- Separate mobile-first Trading AI page.
- Workspace mode, connector ID/status, and live-enabled state.
- Explicit placeholders for unavailable account balance and P&L.
- Authenticated read-only Worker API integration.

Remaining:
- Account snapshot contract and read-only INDODAX private-account adapter.
- Source timestamp, data freshness, and account reconciliation.
- Positions, orders, fees, realized/unrealized P&L.
- Read-only admin chat grounded in persisted and provider-sourced data.

## 2A. Multi-source market intelligence layer

- [x] Define source roles and authority hierarchy in architecture.
- [x] Implement INDODAX public 24-hour ticker adapter with strict symbol validation, numeric normalization, source/ingestion timestamps, and freshness rejection.
- [x] Add order-book depth adapter with bid/ask ordering checks, crossed-book rejection, spread calculation, and explicit ingestion-only timestamp quality.
- [x] Add recent-trades adapter with trade ID/field validation, newest-first validation, source timestamp freshness checks, and bounded request limits.
- [x] Add INDODAX legacy public REST pair metadata and price-increment adapter, kept separate from Trade API 2.0.
- [ ] Add historical candles after verifying a supported, documented endpoint.
- [x] Add CoinGecko `/global` read-only adapter for total market cap, 24h volume, BTC/ETH dominance, optional fear-and-greed, and source timestamp normalization.
- [ ] Configure a CoinGecko Demo API key as a server-side Worker secret and verify live provider response/quota before enabling ingestion.
- [ ] Add stable asset/pair mapping and quote-currency conversion records.
- [ ] Persist source timestamps, ingestion timestamps, raw references, and normalized observations.
- [ ] Add outlier, missing-field, and cross-source discrepancy checks.
- [ ] Add official news / exchange announcement ingestion with publication time and source URL.
- [ ] Add derivatives and on-chain providers only after their usefulness and API terms are validated.

The INDODAX Trade API 2.0 public adapters use `GET /api/v2/ticker/24hr`, `GET /api/v2/depth`, and `GET /api/v2/trades`. The separate legacy public REST metadata adapter uses `GET https://indodax.com/api/pairs` and `GET https://indodax.com/api/price_increments`. Public endpoints do not require API-key authentication. Ticker and trade timestamps are validated in milliseconds. The depth response has no exchange timestamp in the documented payload, so the adapter explicitly marks its timestamp quality as ingestion-only rather than pretending it can verify source age. The adapters reject malformed, stale, mismatched, unsorted, or crossed data. Pair metadata maps the exchange's `traded_currency` to base asset and `base_currency` to quote asset, validates the pair symbol, and joins price increments only by exact `ticker_id`. Metadata has ingestion-time provenance only, because the documented payload has no source timestamp. Missing increments remain null, never guessed. These are ingestion components only and have no order or account capability. A CoinGecko `/global` adapter is also implemented, but intentionally remains inactive until its Demo API key is configured as a server-side secret. It uses the documented `x-cg-demo-api-key` header, normalizes USD global market cap/volume and BTC/ETH dominance, and preserves the provider's `updated_at` timestamp. Stale snapshots are explicitly labeled; no API key is embedded in code or browser assets.

Source authority:
- INDODAX governs executable price, local order book, and account/order records for INDODAX pairs.
- Global aggregators provide market-wide context and price cross-checks, not executable prices.
- Official notices and reputable news feeds provide event context, not direct order authorization.
- Social sentiment is low-confidence context and cannot independently trigger a trade.

All source adapters must preserve provenance, UTC timestamps, units, quote currency, endpoint identity, and quota status. Conflicting or stale observations lower confidence or block a strategy; do not silently blend feeds.

## 2B. Admin market intelligence view

- [ ] Global market snapshot: total market cap, 24h volume, BTC/ETH dominance, sentiment if available.
- [ ] Local market snapshot: INDODAX pair price, spread, order-book depth, volume, and freshness.
- [ ] Cross-source discrepancy indicator with source timestamps.
- [ ] News and event feed grouped by asset/topic.
- [ ] Explainable source panel: show which observations influenced each AI analysis.

## 3. Market data and research engine

- INDODAX market data adapter.
- Market metadata and minimum order constraints.
- Timestamp and freshness checks.
- Strategy signal interface and data-quality monitoring.

Acceptance:
- Invalid/stale data blocks signals.
- All data is traceable to source and timestamp.
- No live order capability is present in this phase.

## 4. Quantitative and strategy research

- Versioned strategy interface.
- Reproducible backtest runner.
- Fee/slippage-aware performance metrics.
- Out-of-sample and walk-forward evaluation.
- Trade journal and failure classification.
- Research-only candidate strategy registry.

Acceptance:
- Backtests can be reproduced from recorded inputs and version.
- Candidate strategies cannot modify production state.
- Results include drawdown, exposure, net returns, costs, and sample size; win rate alone is insufficient.

## 5. Paper trading

- Simulated order and fill ledger.
- Paper portfolio and balance.
- Order lifecycle simulation.
- Live-market paper execution.
- Reconciliation and performance reports.

Acceptance:
- Paper mode cannot call the live order endpoint.
- Paper and live balances are visibly separate.
- Duplicate signals do not create duplicate simulated orders.
- Fees and slippage assumptions are recorded.

## 6. Risk gateway and execution adapter

- Connector contract.
- INDODAX account-read adapter.
- Permission verification checklist.
- Order validation and idempotency.
- Order status, cancellation, fill retrieval, and reconciliation.
- Kill switch and fail-closed behavior.

Acceptance:
- Withdrawal and transfer operations are absent from adapter methods.
- API key has only required read/trade permissions.
- Risk rejection cannot be overridden by an LLM.
- Unknown order status is reconciled before any retry.
- No LIVE mode until Owner release approval.

## 7. Restricted live pilot

Prerequisites: all release gates in `SECURITY_AND_RISK.md` must pass. Live trading is not part of the current implementation.

## 8. Later connectors

MT5/Forex and Indonesian equities remain deferred until a named provider, eligible account type, documented API, and test environment are verified.

## 9. Schedule

The previous 3–6 week estimate remains indicative only. The current delivered scope is documentation, read-only workspace status foundation, and a tested public ticker adapter. It is not yet a complete market-data service or trading MVP.

## 10. Next actions

1. Extend INDODAX public ingestion with documented pair metadata; investigate and verify a supported historical candle source before implementation.
2. Add one global reference feed for market cap and dominance.
3. Add dedicated D1 storage for raw observations and normalized market snapshots.
4. Expose an authenticated read-only market-data endpoint to the Trading AI dashboard.
5. Design the read-only private account adapter only after secret storage and permission handling are verified.
6. Build quantitative research and paper-trading ledger before any order execution work.
