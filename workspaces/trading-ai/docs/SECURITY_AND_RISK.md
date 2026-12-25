# Trading AI Security and Risk Policy

**Workspace:** `TRADING_AI`  
**Status:** Mandatory design baseline

## 1. Capital boundary

The Owner funds a dedicated exchange/broker account or sub-account manually. Trading AI may operate only within that account and the permissions explicitly granted to its connector.

The Owner's primary bank account, e-wallet, and personal wallet must not be connected to the trading agent.

## 2. Credential permissions

For the initial INDODAX spot connector, use only the minimum API permissions needed for account reads and spot order operations. Do not enable IDR withdrawal, crypto withdrawal, transfer, or other fund-movement permissions. Confirm the exact permission names and behavior in the live account's current API-key interface before use.

For MT5, the trading terminal and broker account are separate from the Owner's bank account. Broker-side deposits/withdrawals are not controlled by the MT5 Python trading interface; verify the broker's account controls and never give the agent broker portal credentials.

API credentials must:
- Be created for a dedicated trading account/sub-account where supported.
- Be stored in server-side secret storage.
- Never be committed to GitHub or sent in chat.
- Never be placed in frontend JavaScript or browser storage.
- Use IP restrictions where supported.
- Be revocable by the Owner.
- Be rotated after suspected exposure.
- Be excluded from logs and error messages.

## 3. Allowed and forbidden actions

Allowed only when configured:
- Read account balances and market data.
- Read orders, fills, and positions.
- Submit spot/approved instrument orders.
- Cancel orders.
- Read order status.

Forbidden:
- Withdraw funds or crypto.
- Transfer funds between accounts.
- Add or change withdrawal addresses.
- Change password, 2FA, or account security.
- Deposit or request additional capital.
- Enable leverage or derivatives during the initial spot experiment.
- Change risk limits or connector permissions.
- Delete or alter audit history.

The execution adapter must not implement forbidden operations. Do not rely only on prompt instructions to prevent them.

## 4. Deterministic risk gateway

Every order must pass a server-side deterministic validation step. The gateway must reject orders when:
- Trading mode is not LIVE.
- Connector is not healthy or account identity is not verified.
- Market data is stale or invalid.
- Strategy is not approved and version-pinned.
- Available balance is insufficient.
- Order size violates minimum/maximum constraints.
- Exposure or loss limits would be breached.
- Fee/slippage assumptions are unavailable or unacceptable.
- The same idempotency key/order intent has already been processed.
- Risk service or state store is unavailable.

The LLM cannot override a rejection.

## 5. Initial experiment policy

Initial capital reference: IDR 100,000.

Development starts in RESEARCH and PAPER modes. Live trading is disabled by default. The first live experiment, if approved later, is limited to a single verified spot connector and the Owner-funded dedicated account.

Initial experiment constraints:
- Spot only.
- No leverage.
- No margin.
- No derivatives.
- No borrowing.
- No automatic top-up.
- Small, explicit per-order notional limit.
- Explicit daily loss stop and maximum exposure.
- Fees and slippage included in net P&L.
- No promise or target of weekly profit.

Exact numerical risk limits must be finalized and tested before LIVE mode. A percentage risk rule must also be checked against exchange minimum order size and fee structure; otherwise the rule may be mathematically impossible to enforce at IDR 100,000.

## 6. Kill switch and safe states

A server-side Owner-controlled kill switch must:
- Block new orders immediately.
- Persist its state across restarts.
- Be visible in dashboard and logs.
- Require explicit Owner action to re-enable LIVE mode.

Emergency order cancellation and position liquidation are separate actions. They must not be assumed safe or automatically bundled with the kill switch; behavior depends on exchange/broker support and must be tested.

## 7. Learning safety

Learning is performed in the Research environment.

The system must not:
- Change production strategy after one losing trade.
- Increase risk to recover losses.
- Double position size after losses.
- Optimize only for win rate.
- Select strategies using in-sample performance alone.
- Treat model confidence as a calibrated probability without evidence.

Candidate changes require:
- Root-cause classification.
- Reproducible backtest.
- Out-of-sample evaluation.
- Walk-forward validation where appropriate.
- Fees and slippage.
- Drawdown and tail-risk review.
- Paper-trading observation.
- Regression tests.
- Owner approval before production promotion.

## 8. Audit requirements

Record:
- Timestamp and market-data source.
- Strategy/model version.
- Features and signal.
- Proposed order and size.
- Risk-gateway decision and reason.
- Connector request ID and response.
- Fills, fees, and cancellations.
- Realized/unrealized P&L calculation inputs.
- Owner actions and kill-switch events.

Do not log API secrets, authentication headers, passwords, or private account security data.

## 9. Reporting accuracy

Reports must distinguish:
- Deposits and withdrawals (as account ledger events, not agent actions).
- Realized P&L.
- Unrealized P&L.
- Trading fees.
- Funding/other charges if applicable.
- Net equity change.

Every report must state its time range, currency, source, and last-updated timestamp. If data is missing, report unavailable rather than guessing.

## 10. Release gates

LIVE mode remains disabled until all are satisfied:
1. Connector account and API permissions verified.
2. Withdrawal/transfer permissions absent.
3. Secret storage and IP restrictions reviewed.
4. Paper-trading workflow passes.
5. Order idempotency and reconciliation tests pass.
6. Risk gateway tests pass, including fail-closed behavior.
7. Kill switch tested.
8. P&L and fee calculations reconciled against provider records.
9. Owner dashboard authentication and authorization tested.
10. Owner explicitly authorizes the live pilot.

This policy is a technical control baseline, not a guarantee against market loss or all forms of account compromise.
