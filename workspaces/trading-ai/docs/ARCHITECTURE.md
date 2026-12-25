# Trading AI Architecture

**Workspace:** `TRADING_AI`  
**Status:** Design baseline  
**Parent:** AI Operations HQ

## 1. Architecture decision

Trading AI is a new workspace under the existing AI Operations HQ. It uses the existing HQ command, orchestration, provider-routing, logging, cost-control, and owner-interface capabilities where verified. It must not duplicate HQ-wide services.

Trading decisions are made by a hybrid system:

- AI models: contextual reasoning, research synthesis, explanation, hypothesis generation, and post-trade review.
- Quantitative engine: market features, statistical calculations, backtesting, portfolio/risk calculations, and deterministic signal evaluation.
- Strategy registry: versioned strategies with explicit applicability and validation status.
- Risk gateway: deterministic, non-bypassable order authorization.
- Execution adapters: provider-specific order submission and reconciliation.
- Owner interface: chat, account monitoring, reports, and emergency stop.

An LLM is never the sole authority for order sizing or permission to trade.

## 2. Logical topology

```text
OWNER
  |
  +-- AI Virtual Office: Trading AI page + admin chat
  +-- Existing Telegram HQ command/notifications
  |
EXISTING AI OPERATIONS HQ
  |
  +-- Authentication / Owner authorization
  +-- Existing orchestrator and agent registry
  +-- Existing model router / provider adapters
  +-- Existing task, event, cost and audit services
  |
TRADING_AI WORKSPACE
  |
  +-- Trading Orchestrator
  +-- Market Data Service
  +-- Market Regime Classifier
  +-- Strategy Research Agent
  +-- Quantitative Engine
  +-- Strategy Evaluator / Model Validator
  +-- Risk Manager
  +-- Execution Supervisor
  +-- Portfolio & Reconciliation Service
  +-- Learning / Trade Review Agent
  +-- Reporting and Owner Chat Tools
  |
RISK GATEWAY (deterministic; mandatory)
  |
EXECUTION ADAPTERS
  +-- INDODAX Spot API (first connector candidate)
  +-- MT5 Python integration (later; broker-specific)
  +-- Stock broker API (later; only after verification)
```

## 3. Agent responsibilities

### Trading Orchestrator
Coordinates the workspace workflow, selects specialist agents, tracks state, and presents the final decision record. It cannot override the risk gateway.

### Market Analyst
Summarizes market state using timestamped, validated market data. It must identify stale, missing, or contradictory inputs.

### Strategy Researcher
Proposes hypotheses and candidate strategies. It cannot deploy a strategy directly to production.

### Quantitative Analyst
Calculates indicators, volatility, returns, correlations, costs, slippage assumptions, and statistical measures using reproducible code.

### Strategy Evaluator
Runs backtests, out-of-sample tests, walk-forward validation, and paper-trading comparisons. It records the data window, assumptions, fees, and version.

### Risk Manager
Calculates exposure and order constraints. The final enforcement is deterministic code, not an LLM judgement.

### Execution Supervisor
Submits only orders approved by the Risk Gateway. Handles idempotency, timeouts, order status, partial fills, cancellation, and reconciliation.

### Learning & Audit Agent
Classifies outcomes and reviews decisions after execution. It can propose changes for research but cannot edit production strategy parameters or permissions.

### Owner Reporting Agent
Answers questions using account and transaction records. It must distinguish realized P&L, unrealized P&L, fees, deposits, withdrawals, and equity changes.

## 4. Decision cycle

1. Collect market data and verify timestamps, completeness, and source.
2. Classify market regime and uncertainty.
3. Generate candidate strategy signals.
4. Calculate expected value after fees and slippage assumptions.
5. Compare the signal against strategy eligibility and recent validation.
6. Calculate position size and exposure using deterministic rules.
7. Risk Gateway approves or rejects the proposed order.
8. Execution adapter submits the approved order.
9. Reconcile exchange/broker response with local state.
10. Record the decision, inputs, model/strategy versions, order, fills, costs, and outcome.
11. Review outcomes and send learning hypotheses to the research environment.

No-trade is a valid and expected decision.

## 5. Research and production separation

Two environments are required:

- **Research:** may create and modify candidate strategies, run experiments, and analyze failures. No live trading credentials or order-submission permission.
- **Production:** may run only approved, version-pinned strategies. It cannot self-modify strategy code, risk limits, or connector permissions.

Promotion requires reproducible validation, paper-trading evidence, review of fees/slippage, regression tests, and Owner approval. A losing trade alone is not sufficient evidence to replace a strategy.

## 6. Owner chat and dashboard

The Trading AI page in the existing AI Virtual Office should display:

- Connection status per exchange/broker.
- Trading mode: RESEARCH / PAPER / LIVE.
- Account equity and available balance, with source and timestamp.
- Realized and unrealized P&L, separately.
- Open positions and pending orders.
- Fees and trade history.
- Current strategy and version.
- Recent signals and decision explanations.
- Risk status, drawdown, and exposure.
- Agent/service health and last data update.
- Audit events and execution errors.

The admin chat uses read-only query tools by default. Example questions:

- "Berapa realized profit hari ini?"
- "Apa posisi yang masih terbuka?"
- "Kenapa order terakhir ditolak?"
- "Strategi versi berapa yang sedang aktif?"
- "Berapa biaya trading minggu ini?"

Chat responses must query the authoritative trading records. They must not invent account figures. Chat must not expose API secrets or provide an unrestricted natural-language path to execute orders.

## 7. Data ownership and persistence

Use the existing HQ operational database and API conventions only after confirming the deployed D1 schema and migration practices. Add workspace-scoped tables/migrations rather than a parallel database by default.

Trading records should include:
- Connector and account identifiers (non-secret references only).
- Market data snapshots or source references.
- Strategy and model versions.
- Signals and decision records.
- Risk assessments and rejection reasons.
- Orders, fills, cancellations, and reconciliation records.
- Fees and P&L calculations.
- Paper-trading ledger.
- Audit events and owner actions.

Secrets are never stored in ordinary task records, chat history, logs, browser code, or repository files.

## 8. Connector interface

Each connector must implement a documented adapter contract:

- `get_account_snapshot()`
- `get_market_metadata()`
- `get_market_data()`
- `get_open_orders()`
- `get_positions_or_balances()`
- `place_order(order, idempotency_key)`
- `cancel_order(order_id)`
- `get_order_status(order_id)`
- `get_fills()`

Only supported operations are exposed. Withdrawal, transfer, payout-address management, and account-security changes are deliberately absent from the interface.

A connector is not "supported" until its actual account type and API permissions are tested. Documentation or a successful mock test is not proof of live broker access.

## 9. Failure handling

- Stale or invalid market data: block new orders.
- Unknown order outcome: reconcile before retry; never blindly resubmit.
- API outage or rate limit: pause new orders and alert Owner.
- Position mismatch: halt the affected connector and reconcile.
- Risk service unavailable: fail closed; no order.
- Strategy/model unavailable: no fallback to unvalidated strategy.
- Daily loss or exposure limit reached: block new orders according to configured policy.
- Kill switch activated: block all new orders; cancellation/close actions follow separately defined and tested emergency procedures.

## 10. Explicit boundaries

- Trading AI is a workspace, not a new HQ.
- PRB and Nara workspaces are not modified by this project.
- No guaranteed return or fixed weekly profit promise.
- No leverage in the initial experiment.
- No withdrawal or transfer capability.
- No production self-modification.
- No live mode until release gates are met.


## 11. Multi-source market intelligence

Trading AI must not treat one external feed as universal truth. Use source-specific adapters and keep raw observations, normalized observations, and derived features distinct.

### Source roles and authority

| Data domain | Preferred source | Role / authority |
|---|---|---|
| Local execution price, order book, recent trades, pair rules | INDODAX public market API | Execution venue truth for INDODAX IDR pairs |
| Account balances, open orders, fills, account trade history | INDODAX private API | Account truth; read-only permission first |
| Global price, market cap, circulating supply, volume, BTC/ETH dominance | CoinGecko or CoinMarketCap | Independent global context and cross-check |
| Historical candles | INDODAX for local pair history; global provider for broader comparison | Research and backtesting, preserving source identity |
| Derivatives: funding, open interest, liquidations | Dedicated derivatives provider or supported CMC endpoint | Context only; never substitute for spot order-book data |
| On-chain metrics | Blockchain-native sources / reputable on-chain data provider | Network and flow context |
| News, exchange notices, regulation, macro events | Official exchange / regulator / project sources, then reputable news feeds | Event context; source and publication time required |
| Social sentiment / trending | Reputable aggregator | Low-confidence contextual feature, not a direct trade trigger |

### Data pipeline

`Source adapters -> ingestion scheduler -> raw observation store -> normalization & asset mapping -> validation / freshness / outlier checks -> feature store -> quant engine -> agents -> risk gateway`

- Keep original source, market/pair, quote currency, source timestamp, ingestion timestamp, and retrieval status for every observation.
- Normalize all timestamps to UTC internally; render WIB in the Owner dashboard.
- Normalize units and quote currencies explicitly. Never compare IDR, USD, and USDT values without a recorded conversion rate and timestamp.
- Map assets by stable provider IDs and exchange pair identifiers, not ticker symbol alone.
- Keep raw source payloads or auditable references so a decision can be reconstructed.
- Store calculated indicators as derived data with formula/version and input window.

### Conflict and confidence policy

- INDODAX order book and last-trade data govern INDODAX order execution decisions.
- Global aggregators are reference prices, not executable quotes.
- If sources diverge beyond configured thresholds, flag the discrepancy, lower confidence, and block affected strategies until resolved.
- Stale, incomplete, malformed, or outlier data must not silently be replaced by a different source.
- News and sentiment are explanatory context. They cannot independently authorize orders.
- Every signal and report records which sources contributed and their timestamps.

### Cost and reliability policy

Start with public endpoints and free tiers where permitted. Add API keys only in server-side secrets after checking terms, quotas, attribution, and retention conditions. Cache by endpoint-specific refresh requirements, rate-limit every adapter, and pause/queue analysis when quotas are exhausted. No paid plan or paid fallback without Owner approval.

### First implementation order

1. INDODAX public market data: pair metadata, ticker, trades, depth, candles.
2. CoinGecko or CoinMarketCap global metrics and asset mapping, with one selected primary and the other optional cross-check.
3. Historical data storage and freshness/outlier validation.
4. News and official-announcement ingestion.
5. Derivatives and on-chain feeds only when they add measurable value to a tested strategy.
6. INDODAX private account adapter with read-only permission, after secure secret storage is ready.

Do not scrape arbitrary websites as a primary real-time trading feed. Prefer documented APIs, official announcements, and RSS feeds with clear provenance.
