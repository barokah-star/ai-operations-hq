# Trading AI Implementation Plan

**Workspace:** `TRADING_AI`
**Status:** Read-only foundation added on isolated feature branch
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
- [ ] Run full Worker test suite and migration checks in CI.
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
- Account snapshot contract and read-only INDODAX adapter.
- Source timestamp, data freshness, and account reconciliation.
- Positions, orders, fees, realized/unrealized P&L.
- Read-only admin chat grounded in persisted and provider-sourced data.


## 2A. Multi-source market intelligence layer

- [x] Define source roles and authority hierarchy in architecture.
- [ ] Implement INDODAX public market adapter: pair metadata, ticker, order book, trades, and candles.
- [ ] Implement one global reference provider (CoinGecko or CoinMarketCap) for market cap, global volume, dominance, and asset metadata.
- [ ] Add stable asset/pair mapping and quote-currency conversion records.
- [ ] Persist source timestamps, ingestion timestamps, raw references, and normalized observations.
- [ ] Add stale-data, outlier, missing-field, and cross-source discrepancy checks.
- [ ] Add official news / exchange announcement ingestion with publication time and source URL.
- [ ] Add derivatives and on-chain providers only after their usefulness and API terms are validated.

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

The previous 3–6 week estimate remains indicative only. The current delivered scope is documentation plus read-only workspace status foundation, not a trading MVP or exchange integration.

## 10. Next actions

1. Run Worker tests and validate migration 0022.
2. Add INDODAX public market-data adapter with freshness checks.
3. Design the read-only private account adapter without exposing credentials.
4. Persist verified account snapshots and reconcile provider timestamps.
5. Build quantitative research and paper-trading ledger before any order execution work.
