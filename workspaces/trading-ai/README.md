# Trading AI Workspace

**Parent:** AI Operations HQ  
**Workspace ID:** `TRADING_AI`  
**Status:** Specification / implementation not started  
**Owner:** Owner-controlled

Trading AI is an independent workspace for market research, strategy evaluation, risk-controlled automated trading, performance reporting, and owner chat/monitoring.

## Isolation boundary

- PRB AI Company and Nara Quiet Studio are unchanged.
- Reuse HQ infrastructure only through documented interfaces.
- Do not create a second HQ orchestrator, agent registry, task manager, approval ledger, or operational database.
- Trading-specific records, credentials, strategies, positions, and reports are scoped to `TRADING_AI`.
- Trading credentials are held only by the server-side execution adapter.

## Product objective

The Owner can ask the Trading AI chat questions about account balances, realized/unrealized P&L, positions, orders, strategy status, fees, and risk. The agent may independently analyze markets and place orders only through explicitly enabled broker/exchange connectors and a deterministic risk gateway.

## Initial scope

1. INDODAX spot connector candidate for crypto.
2. Market data and strategy research.
3. Backtesting and paper trading.
4. Owner chat and monitoring dashboard.
5. Restricted live execution only after security and operational acceptance tests pass.

Forex/MT5 and stock-broker connectors are later integrations. They are not considered available until a specific broker, account type, API, jurisdictional eligibility, and withdrawal separation have been verified.

## Modes

- `RESEARCH`: market analysis only; no orders.
- `PAPER`: simulated orders against live or historical market data; no real funds.
- `LIVE`: real orders, explicitly enabled by the Owner after all release gates pass.

Default mode is `RESEARCH`. No connector may default to LIVE.

## Non-goals

- No guaranteed profit or weekly return target.
- No unrestricted self-modification.
- No AI access to withdrawal, transfer, payout-address, or account-security settings.
- No automatic deposit or increase of capital.
- No live trading during initial development.

## Documents

- [Architecture](docs/ARCHITECTURE.md)
- [Security and Risk Policy](docs/SECURITY_AND_RISK.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)

## Completion standard

A feature is not complete merely because a UI or code path exists. Each connector must pass documented integration tests against the actual provider environment. Paper and live modes must be visibly distinguished. Live mode remains disabled until Owner-approved release checks pass.
