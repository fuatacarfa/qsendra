# Qsendra · Historical releases

Screenshots on this page illustrate older versions. [Current interface](../README.md)

## 1.9.11 · One liquidity window

When adding liquidity with **Qsendra Wallet**, [review and sign inside the liquidity window](lp-sign1911.webp). If token access is required, the same window shows the permission, network confirmation and deposit in sequence. Each transaction needs your signature. Closing the second prompt leaves the deposit unsigned. External wallets control their own prompts.

### Withdraw liquidity without starting over

Open **Portfolio → Remove liquidity**, choose a share and review both token amounts. The minimums show the least the transaction will accept. The first wallet prompt may grant Qwap permission to spend the selected LP amount. That permission alone does not withdraw tokens.

| 1 · Review LP access | 2 · Review an updated quote |
| --- | --- |
| ![LP approval and expected amounts in light mode](lp-approval1911.webp) | ![Separate withdrawal confirmation after the pool quote changed](lp-review1911.webp) |

The images show simulated test transactions. The right-hand example deliberately changes the pool quote.

- With sufficient permission, the wallet asks only for the withdrawal. Otherwise, Qsendra waits for the matching successful approval and reads the allowance, balance, minimums and pool amounts again.
- An unchanged quote can open a second wallet prompt within two minutes while the review is visible. You still sign separately. Leaving the portfolio stops this handoff. A changed quote requires another review. A changed LP balance returns you to the positions list.
- If you decline the withdrawal, your LP allowance may remain active. Review it under Wallet → Qwap → Spending permissions. Check the pending panel before retrying an uncertain transaction.
- The offline demo keeps both steps in the same review and requires an explicit simulated confirmation. Swaps retain manual confirmation after any required token approval.

[Withdrawal regression tests](../withdrawal-test.cjs) · [Proposed v2.0 roadmap in Turkish](V2-PLAN-TR.md)

## 1.9.10 · Two signatures, one liquidity flow

**A token approval is permission, not a deposit.** For a first tQMS/USDT deposit, keep the liquidity panel open. After the permission confirms, Qsendra checks the allowance, pool quote and network again. When the route, amounts and minimums are unchanged, the wallet prompts separately for the deposit. A closed panel, hidden app at handoff, expired two-minute continuation or changed quote requires manual review. Another token may require its own permission. Each signature is optional and may incur a separate testnet fee. Rejecting the deposit leaves the confirmed permission in place. Manage it in Wallet → Qwap → Spending permissions.

- Wallet review separates amounts, minimum received, spender or destination contract, and the maximum network fee. The local signer checks the transaction again before signing.
- The minimized progress indicator replaces duplicate trade banners. Receipts remain in Activity.
- Analytics shows confirmed amounts from supported pool events. Approval values are spending limits. Missing event data displays a dash. Transfer totals still count native transfers only.
- Network status and transaction lookups can fall back to the chain-checked QMS explorer RPC after transport outages. Signing and broadcasting are never retried through this fallback.
- The offline demo shares the review card, activity view and notification center. It simulates confirmations locally, without contacting a wallet or network.

| Simulated review | Notifications |
| --- | --- |
| ![Separate amount and minimum received](wallet1910.webp) | ![Recent activity in the offline demo](notices1910.webp) |

[Liquidity after permission](deposit1910.webp) · [Analytics with testnet receipt amounts](amounts1910.webp)

## 1.9.9 · Portfolio stability and spending permissions

Changing tabs now unmounts Portfolio cleanly. Switching back while a read is still running reuses the in-flight request for that wallet and account. Token balances load independently of liquidity positions. If a refresh fails, a timestamp identifies the last complete snapshot. A partial first load does not produce a misleading total.

Open your connected wallet and expand **Qwap → Spending permissions** to check supported tokens and LP pairs. Only positive allowances appear. The [confirmation dialog](revoke199.webp) identifies the wallet, token contract, authorized router and estimated fee. Revoking sets a specific spending limit to zero. It does not withdraw liquidity, cancel pending transactions or move tokens. A later swap or withdrawal may require a fresh approval.

[Wallet panel](wallet199.webp) · [Regression checks](TESTS.md)

## 1.9.8 · Quiet confirmations and legacy swap review

A [five-second notification](notice198.webp) opens the confirmed transaction in Activity without moving the dashboard. To get a PDF later, select **Activity → confirmed transaction → Download receipt**. The wallet panel now groups wallet security, account actions and network links. Portfolio totals appear near the top of the page.

Earlier Qwap releases set a five-minute swap deadline before signing but omitted the deadline from local records. For matching legacy router swaps, Qsendra skips the repeated warning only when a fresh network check finds neither a transaction nor a receipt and the latest block is more than six minutes past the saved submission time. This leaves history and confirmation checks intact. It never cancels or resubmits a transaction. Follow any remaining warnings and check the explorer.

| Wallet | Activity | Legacy swap review |
| --- | --- | --- |
| ![Wallet security shortcut](wallet198.webp) | ![Dark activity and date range](activity198.webp) | ![Expired missing swaps no longer trigger a duplicate prompt](review198.webp) |

Screenshots show local test wallets or simulated balances.

## 1.9.7 · Transaction checks, receipts and Qwap permissions

Scan the QR in a non-demo PDF or open [Verify transaction](https://qsendra.vercel.app/verify). Qsendra compares the transaction and receipt returned by the QMS Testnet RPC. Check the recipient, network, amount and status yourself. For token swaps, compare the events in the explorer. The QR identifies a transaction. It cannot authenticate the rest of a PDF.

In the connected wallet, expand **Qwap → Spending permissions** and refresh to inspect the supported tokens and LP pairs. Revoking requests a wallet signature for a zero allowance to the Qwap router. A network fee applies. Refresh after confirmation. Other spenders and custom tokens are outside this view.

| Verify a transaction | Review a swap | Track confirmation |
| --- | --- | --- |
| ![Mobile transaction verification](verify.webp) | ![Swap review and duplicate warning](review.webp) | ![Confirmation progress](confirmation.webp) |

These screenshots use test fixtures. [View the current permission review](revoke199.webp).

- Pending transactions show elapsed time. A typical wait uses the median of at least three recent local observations of the same operation. Wallet, polling and network delays can affect the result.
- Activity measures success within loaded history. The public analytics view covers confirmed transactions only. UTC comparisons include the partial current day. Network samples cover the current page session.
- Payment requests support manual payment marks on this device. Confirm incoming transfers independently. CSV separates quoted and settled quantities when available.
- Share a receipt using the system share sheet. Devices without file sharing can share the verification link. Simulation receipts remain offline.
- Browser checks cover connection recovery, mobile QR codes, swap and liquidity flows, receipt generation and allowance revocation with test wallets.

## 1.9.6 · Swap review and receipts

Connect a wallet to access Swap and Liquidity, or try them in the demo. The home screen now groups the network name and connection status together.

If an earlier swap cannot be found, [review the warning](review.webp) and check the explorer before continuing. Both swaps could settle. A changed quote requires fresh consent.

Open a confirmed transaction in Activity to select **Download receipt**. Recipients can download their own copy once the explorer indexes the transfer. Qsendra does not send PDFs automatically. Swap and liquidity receipts distinguish quoted amounts from settled amounts.

## 1.9.5 · Market confirmations and network checks

Swap, liquidity and approval submissions open a progress card. Minimize it to continue using the dashboard and reopen it from the bottom corner. A successful receipt closes the card after a short confirmation. Approval only authorizes spending. Review the actual swap or liquidity transaction separately.

On refresh, a verified session restores the last dashboard tab. Payment links still open the transfer form. In Portfolio, select a withdrawal percentage and review the details before confirming.

An expired trade no longer blocks a fresh quote after the latest block passes its deadline. If an older swap has no verified expiry and is missing from the RPC for the current check, a fresh review after five minutes requires explicit acceptance of the risk that both swaps could execute. Qsendra never resends automatically.

[Confirmation card](confirmation.webp) · [Withdrawal controls](withdrawal.webp)

[About](https://qsendra.vercel.app/about) links to [GitHub Issues](https://github.com/fuatacarfa/qsendra/issues) and [X](https://x.com/0xFAlpha) for feedback. Please use [private reporting](https://qsendra.vercel.app/security#report) for security issues. Never share keys, passwords or backups.

Hiding a pending transfer or liquidity withdrawal preserves duplicate checks. A stale network pauses withdrawal confirmation. Analytics keeps the last successful snapshot visible and flags refresh failures. Updates cover English, Turkish, Spanish, Portuguese, Chinese, Indonesian and Russian.

[About screenshot](about.webp) · [Security screenshot](security.webp) · [Analytics screenshot](analytics.webp) · [Test guide](TESTS.md)

## 1.9.4 · QR payments

Receive and share payment codes with a high-contrast card, an address shortcut and scalable SVG downloads. Wallet addresses, pairing codes and invoice exports keep their original payloads.

## 1.9.3 · Network recovery

When the latest QMS block is at least two minutes old or the network cannot be verified, Qsendra pauses swap review and confirmation. The pending drawer shows the age of the last known block when available. It groups transactions the RPC cannot find separately. A missing hash may still confirm.

Removing an entry hides it from the pending drawer on this device. Qsendra continues checking receipts while the app is open and the wallet is connected. When the network recovers, Qsendra checks again automatically. It never resubmits a swap automatically.

| Pending transactions | Swap paused |
| --- | --- |
| ![Pending drawer with an unavailable transaction](queue193.jpg) | ![Swap review paused during a block delay](swap193.jpg) |

These screenshots use simulated wallet and network data. Run `APP_URL=http://localhost:3000 node release193-test.cjs` against a local production build to reproduce the recovery test.
