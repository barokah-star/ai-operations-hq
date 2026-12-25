# Trading AI Implementation Plan

**Workspace:** `TRADING_AI`  
**Status:** Planning baseline  
**Execution principle:** one verified component at a time

## 0. Repository and integration baseline

- [x] Create isolated feature branch.
- [x] Confirm existing HQ README and workspace integration map.
- [x] Confirm current direction: reuse Cloudflare Worker + D1; do not create parallel backend/database/task manager.
- [x] Define Trading AI workspace boundaries.
- [x] Document architecture and security baseline.
- [ ] Inspect current Worker migrations, authorization, agent registry, and deployment configuration before coding.
- [ ] Inspect existing AI Virtual Office frontend structure and route/navigation conventions.

## 1. Workspace foundation

Deliverables:
- Workspace registration using existing HQ conventions.
- Workspace-scoped configuration and permissions.
- Trading-specific event and audit categories.
- Explicit mode state: RESEARCH / PAPER / LIVE.
- LIVE disabled by default.

Acceptance:
- Existing PRB and Nara workflows continue unchanged.
- Trading records cannot be read or modified by unrelated workspace agents.
- No duplicate orchestrator, task manager, agent registry, or approval ledger is introduced.

## 2. Owner dashboard and chat

Deliverables:
- Trading AI page in existing AI Virtual Office.
- Summary cards for equity, available balance, realized/unrealized P&L, positions, and connection state.
- Agent/strategy status and recent decision log.
- Read-only admin chat connected to authenticated backend query tools.
- Loading, empty, stale-data, disconnected, and error states.

Acceptance:
- All account figures originate from provider data or persisted trading ledger.
- UI shows source and update time.
- Chat cannot execute orders or reveal credentials.
- Existing dashboard behavior remains intact.

## 3. Market data and research engine

Deliverables:
- First connector candidate: INDODAX market data.
- Market metadata and minimum order constraints.
- Timestamp and freshness checks.
- Market regime features and strategy signal interface.
- Data-quality monitoring.

Acceptance:
- Invalid/stale data blocks signals.
- All data is traceable to source and timestamp.
- No live order capability is present in this phase.

## 4. Quantitative and strategy research

Deliverables:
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

Deliverables:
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

Deliverables:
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

Prerequisites: all release gates in SECURITY_AND_RISK.md must pass.

Deliverables:
- One verified spot connector.
- Owner-funded dedicated account.
- Small fixed notional cap.
- No leverage or derivatives.
- Daily reporting and incident alerts.
- Immediate Owner kill switch.

Acceptance:
- Test orders and fills reconcile with provider records.
- Net P&L includes fees.
- No withdrawal/transfer capability is granted.
- Owner can stop new orders and revoke credentials.

## 8. Later connectors

### MT5 / Forex
Do not start until a specific broker is selected and verified for:
- Account eligibility and local regulatory status.
- Python/terminal compatibility.
- Automated trading permission.
- Minimum lot, margin, spread, commissions, and swap.
- Broker-side withdrawal controls.
- Demo account and test environment.

### Indonesian equities
Do not mark supported until a named broker provides an accessible, documented order API for the relevant retail account type and the integration is tested. Market-data API access alone is not order execution.

## 9. Estimated schedule

Indicative calendar estimate, subject to repository condition, provider access, and test results:

- Foundation and codebase audit: 2–4 days.
- Dashboard/chat integration: 3–6 days.
- Market data and strategy research: 5–8 days.
- Backtesting and paper trading: 5–8 days.
- Risk gateway and connector integration: 4–8 days.
- Verification and controlled pilot preparation: 3–7 days.

Estimated MVP path: approximately 3–6 weeks. This is not a commitment to enable live trading within that period; provider access and release gates may extend the schedule.

## 10. Current next actions

1. Audit the current Worker code and D1 migrations for workspace and auth extension points.
2. Audit the existing AI Virtual Office frontend.
3. Propose the smallest additive schema migration.
4. Implement workspace registration and read-only dashboard API first.
5. Add tests before any exchange credentials or execution code.
