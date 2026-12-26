# Qsendra · 2.0 Beta 3

[Testnet analytics](https://qsendra.vercel.app/analytics) · [Try the wallet-free simulation](https://qsendra.vercel.app/demo) · [User guide](https://qsendra.vercel.app/docs) · [Security](SECURITY.md)

Qsendra is an independent payments app for QMS Testnet (chain 19480). Request tQMS, USDT or USDC by link or QR code, check the recipient and network fee, and download a PDF receipt. Use Qsendra Wallet or an external EVM wallet. Swap tokens or add liquidity through Qwap.

[About and Why QMS](https://qsendra.vercel.app/about) · [Roadmap](docs/ROADMAP.md) · [Reviewer walkthrough](docs/BUILDER.md)

> Use test assets only. Cancel any wallet security warning. See [security history and limitations](SECURITY.md). No independent audit or verified public transaction is claimed here.

## Beta 3 · Stablecoin requests and invoice backup

[Request preview](docs/b3-request.webp) · [Backup controls](docs/b3-backup.webp) · [Filtered export](docs/beta3-export.webp)

Choose tQMS, USDT or USDC in Receive. The payment link, QR code and invoice PDF carry the selected asset. Existing links without a token still use tQMS. Token links only accept the two configured QMS Testnet assets, each with six decimals. A direct transfer requires wallet confirmation and gas in tQMS. It does not require an allowance. The demo simulates transfers.

[Partial payment preview](docs/b3-partial.webp) · Open a saved invoice to track the received amount, balance due or excess. Each invoice accepts up to 16 transfers. Unlinking a payment recalculates the balance locally. It never returns funds.

With balances visible and the invoice panel open, Qsendra checks the latest explorer page (up to 50 transfers per requested stablecoin) every 45 seconds while the tab is visible. Suggestions match the outstanding amount. Paste the hash for a partial payment, overpayment or missing suggestion. Only direct transfers are supported. Check the sender and amount before linking. The app verifies the chain, contract, calldata, Transfer event, receipt and block independently. Each transaction can be used once in the current local archive.

Invoice backup saves all local bills for the current account as unencrypted JSON. Keep the file private. CSV and JSON exports follow the active filters. Restore accepts Qsendra invoice JSON for the same wallet, chain and mode. Review the new and skipped counts before confirming. Existing IDs are preserved. Conflicting payment hashes, invalid records and archives exceeding 50 invoices stop the import. Linked payments must pass chain verification again. Manually paid invoices remain manual. A backup is neither a wallet backup nor proof of payment.

## Beta 2 · Portfolio and liquidity

Open Portfolio to see balances first. Select Value history to compare 7 or 30 UTC days, or Breakdown to inspect the token mix, liquidity flows, swaps and fees. The panels open one at a time. The optional chart saves one complete estimate per observed day in this browser. Missing days remain blank. Changes include transfers and deposits. They do not measure investment returns. Demo history is simulated.

Token weights include underlying LP assets once. Costs cover loaded outgoing receipts with known fees, including mined failures. Liquidity totals and swap rates use settled amounts where available. The loaded records can be incomplete. Pool spot prices and the assumed USDT and USDC pegs are indicative testnet values.

Side-by-side token amounts use an arrow for swaps and a plus sign for deposits. Review the rate, minimum amounts and outstanding approvals before signing. Each required approval is a separate wallet decision. Only a confirmed deposit displays the completed pair. Select Done to dismiss it.

[Daily chart](docs/chart1280.webp) · [Mobile chart](docs/chart320.webp) · [Breakdown](docs/mix1280.webp) · [Mobile breakdown](docs/mix320.webp)

Each UTC day is selectable by pointer, keyboard or touch. A dash means no saved observation. On testnet, open Breakdown and choose Pool comparison to request a separate rolling 7 or 30 day model. QMS Explorer resolves the starting block. QMS RPC supplies Qwap reserves and LP supply at both blocks. Missing, stale or inconsistent data suppresses results. For constant-product pools with relative price ratio r, fee-free impermanent loss is 2√r/(1+r) − 1. LP vs holding compares one LP unit with its starting token quantities valued at the final pool price. It includes changes in reserves per LP and cannot isolate trading fees, personal returns or compounded yield. No wallet address is needed for this comparison.

[Compact deposit](docs/compact-lp.webp) · [Swap review](docs/compact-swap.webp)

Open LP history on an active position to load up to 50 LP transfers for that wallet and pool. We reconcile supported Qwap router deposits and withdrawals with receipts and LP balances. Estimated USD uses end-of-block reserve prices at each movement, assumed dollar pegs and current portfolio prices for remaining assets. Each withdrawal realizes its proceeds less the proportional average cost. Unrealized P/L equals current value less remaining cost. Gas is excluded. Pagination, external LP transfers or unavailable historical state suppress the estimate. Simulation tracks session activity only.

The [Qwap pair contract](https://testnet.qmsscan.io/address/0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98) charges 0.30% on swap inputs. [Pool comparison](docs/apy.webp) in Breakdown and Analytics estimates net LP growth from the change in sqrt(reserve0 × reserve1) per outstanding LP. APR scales this change linearly and APY compounds it over 365 days using elapsed seconds. Both assume repeated performance. Donations, dilution and rounding affect this proxy. It cannot isolate trading fees. Invalid snapshots, negative growth or APY above 10,000% suppress annualization. Results are cached in memory for one minute. Each comparison checks 30-day availability and labels a 7-day fallback. The demo stays offline and omits historical yield.

For open positions, each deposit follows a hypothetical fee-free constant product curve at the current pool ratio. Partial exits reduce all lots proportionally. Compare this model with holding at the pool ratio for impermanent loss, and with remaining assets at estimated USD prices for estimated fee effects. These estimates overlap with P/L. Under Pool comparison, select a pair without an active position to request closed history. A zero balance and reconciled movements are required.

### Qwap pool analytics and notifications

[Mobile volume](docs/volume360.webp) · [Mobile TVL](docs/tvl360.webp) · [Desktop volume](docs/volume1100.webp) · [Desktop TVL](docs/tvl1100.webp) · [Notification center](docs/notices.webp)

Select one of six Qwap testnet pools in Analytics. Volume covers the whole pool across interfaces. It uses Qwap's USD estimates, grouped into 24-hour windows from the source start time. A shorter final interval and partial history are possible. Hover, focus or tap for the interval in UTC. Estimated gross fees use 0.30% of the displayed pool volume. They do not represent a wallet payout.

TVL loads on demand. QMS Explorer locates each closing block and QMS RPC provides historical reserves. USD valuations use contemporaneous pool prices and assumed dollar pegs. Missing samples and blocks more than five minutes behind the target time appear as gaps. Up to four snapshots load concurrently. The server shares identical requests and caches results in memory for up to five minutes.

The bell opens the last 20 wallet notifications grouped by local date. The header stays fixed while the list scrolls. Amounts use up to six significant digits. Open the transaction for details. Read state is session-local.

[Mobile portfolio](docs/beta2-mobile.webp) · [Desktop portfolio](docs/beta2-portfolio.webp) · [Deposit review](docs/beta2-review.webp)

## Beta 1 · Invoice payments

Open **Payment link → Invoice** to save a request with a due date and note, export its PDF, or search the archive. Select a suggested incoming transfer or paste its hash. Qsendra checks the network, transaction, receipt, block, recipient, time and actual transfer amount. Confirm the sender before linking. The chain cannot identify which invoice the payer intended.

Each wallet archive keeps up to 50 requests in this browser. A linked transaction can only be used once in that archive. Unlinking changes the record only. Manual status and demo simulations provide no proof of payment. Requests saved before creation timestamps were introduced support manual tracking only.

| Request | Simulated payment |
| --- | --- |
| ![Invoice form](docs/beta-invoice.webp) | ![Demo archive](docs/beta-archive.webp) |

## 1.9.11 · One liquidity window

When adding liquidity with **Qsendra Wallet**, [review and sign inside the liquidity window](docs/lp-sign1911.webp). If token access is required, the same window shows the permission, network confirmation and deposit in sequence. Each transaction needs your signature. Closing the second prompt leaves the deposit unsigned. External wallets control their own prompts.

### Withdraw liquidity without starting over

Open **Portfolio → Remove liquidity**, choose a share and review both token amounts. The minimums show the least the transaction will accept. The first wallet prompt may grant Qwap permission to spend the selected LP amount. That permission alone does not withdraw tokens.

| 1 · Review LP access | 2 · Review an updated quote |
| --- | --- |
| ![LP approval and expected amounts in light mode](docs/lp-approval1911.webp) | ![Separate withdrawal confirmation after the pool quote changed](docs/lp-review1911.webp) |

The images show simulated test transactions. The right-hand example deliberately changes the pool quote.

- With sufficient permission, the wallet asks only for the withdrawal. Otherwise, Qsendra waits for the matching successful approval and reads the allowance, balance, minimums and pool amounts again.
- An unchanged quote can open a second wallet prompt within two minutes while the review is visible. You still sign separately. Leaving the portfolio stops this handoff. A changed quote requires another review. A changed LP balance returns you to the positions list.
- If you decline the withdrawal, your LP allowance may remain active. Review it under Wallet → Qwap → Spending permissions. Check the pending panel before retrying an uncertain transaction.
- The offline demo keeps both steps in the same review and requires an explicit simulated confirmation. Swaps retain manual confirmation after any required token approval.

[Withdrawal regression tests](withdrawal-test.cjs) · [Proposed v2.0 roadmap in Turkish](docs/V2-PLAN-TR.md)

## 1.9.10 · Two signatures, one liquidity flow

**A token approval is permission, not a deposit.** For a first tQMS/USDT deposit, keep the liquidity panel open. After the permission confirms, Qsendra checks the allowance, pool quote and network again. When the route, amounts and minimums are unchanged, the wallet prompts separately for the deposit. A closed panel, hidden app at handoff, expired two-minute continuation or changed quote requires manual review. Another token may require its own permission. Each signature is optional and may incur a separate testnet fee. Rejecting the deposit leaves the confirmed permission in place. Manage it in Wallet → Qwap → Spending permissions.

- Wallet review separates amounts, minimum received, spender or destination contract, and the maximum network fee. The local signer checks the transaction again before signing.
- The notification bell shows up to 20 recent items for this account. Read markers live only in memory. The minimized progress indicator replaces duplicate trade banners. Receipts remain in Activity.
- Analytics shows confirmed amounts from supported pool events. Approval values are spending limits. Missing event data displays a dash. Transfer totals still count native transfers only.
- Network status and transaction lookups can fall back to the chain-checked QMS explorer RPC after transport outages. Signing and broadcasting are never retried through this fallback.
- The offline demo shares the review card, activity view and notification center. It simulates confirmations locally, without contacting a wallet or network.

| Simulated review | Notifications |
| --- | --- |
| ![Separate amount and minimum received](docs/wallet1910.webp) | ![Recent activity in the offline demo](docs/notices1910.webp) |

[Liquidity after permission](docs/deposit1910.webp) · [Analytics with testnet receipt amounts](docs/amounts1910.webp)

## 1.9.9 · Portfolio stability and spending permissions

Changing tabs now unmounts Portfolio cleanly. Switching back while a read is still running reuses the in-flight request for that wallet and account. Token balances load independently of liquidity positions. If a refresh fails, a timestamp identifies the last complete snapshot. A partial first load does not produce a misleading total.

Open your connected wallet and expand **Qwap → Spending permissions** to check supported tokens and LP pairs. Only positive allowances appear. The [confirmation dialog](docs/revoke199.webp) identifies the wallet, token contract, authorized router and estimated fee. Revoking sets a specific spending limit to zero. It does not withdraw liquidity, cancel pending transactions or move tokens. A later swap or withdrawal may require a fresh approval.

[Wallet panel](docs/wallet199.webp) · [Regression checks](docs/TESTS.md)

## 1.9.8 · Quiet confirmations and legacy swap review

A [five-second notification](docs/notice198.webp) opens the confirmed transaction in Activity without moving the dashboard. To get a PDF later, select **Activity → confirmed transaction → Download receipt**. The wallet panel now groups wallet security, account actions and network links. Portfolio totals appear near the top of the page.

Earlier Qwap releases set a five-minute swap deadline before signing but omitted the deadline from local records. For matching legacy router swaps, Qsendra skips the repeated warning only when a fresh network check finds neither a transaction nor a receipt and the latest block is more than six minutes past the saved submission time. This leaves history and confirmation checks intact. It never cancels or resubmits a transaction. Follow any remaining warnings and check the explorer.

| Wallet | Activity | Legacy swap review |
| --- | --- | --- |
| ![Wallet security shortcut](docs/wallet198.webp) | ![Dark activity and date range](docs/activity198.webp) | ![Expired missing swaps no longer trigger a duplicate prompt](docs/review198.webp) |

Screenshots show local test wallets or simulated balances.

## 1.9.7 · Transaction checks, receipts and Qwap permissions

Scan the QR in a non-demo PDF or open [Verify transaction](https://qsendra.vercel.app/verify). Qsendra compares the transaction and receipt returned by the QMS Testnet RPC. Check the recipient, network, amount and status yourself. For token swaps, compare the events in the explorer. The QR identifies a transaction. It cannot authenticate the rest of a PDF.

In the connected wallet, expand **Qwap → Spending permissions** and refresh to inspect the supported tokens and LP pairs. Revoking requests a wallet signature for a zero allowance to the Qwap router. A network fee applies. Refresh after confirmation. Other spenders and custom tokens are outside this view.

| Verify a transaction | Review a swap | Track confirmation |
| --- | --- | --- |
| ![Mobile transaction verification](docs/verify.webp) | ![Swap review and duplicate warning](docs/review.webp) | ![Confirmation progress](docs/confirmation.webp) |

These screenshots use test fixtures. [View the current permission review](docs/revoke199.webp).

- Pending transactions show elapsed time. A typical wait uses the median of at least three recent local observations of the same operation. Wallet, polling and network delays can affect the result.
- Activity measures success within loaded history. The public analytics view covers confirmed transactions only. UTC comparisons include the partial current day. Network samples cover the current page session.
- Payment requests support manual payment marks on this device. Confirm incoming transfers independently. CSV separates quoted and settled quantities when available.
- Share a receipt using the system share sheet. Devices without file sharing can share the verification link. Simulation receipts remain offline.
- Browser checks cover connection recovery, mobile QR codes, swap and liquidity flows, receipt generation and allowance revocation with test wallets.

## 1.9.6 · Swap review and receipts

Connect a wallet to access Swap and Liquidity, or try them in the demo. The home screen now groups the network name and connection status together.

If an earlier swap cannot be found, [review the warning](docs/review.webp) and check the explorer before continuing. Both swaps could settle. A changed quote requires fresh consent.

Open a confirmed transaction in Activity to select **Download receipt**. Recipients can download their own copy once the explorer indexes the transfer. Qsendra does not send PDFs automatically. Swap and liquidity receipts distinguish quoted amounts from settled amounts.

## 1.9.5 · Market confirmations and network checks

Swap, liquidity and approval submissions open a progress card. Minimize it to continue using the dashboard and reopen it from the bottom corner. A successful receipt closes the card after a short confirmation. Approval only authorizes spending. Review the actual swap or liquidity transaction separately.

On refresh, a verified session restores the last dashboard tab. Payment links still open the transfer form. In Portfolio, select a withdrawal percentage and review the details before confirming.

An expired trade no longer blocks a fresh quote after the latest block passes its deadline. If an older swap has no verified expiry and is missing from the RPC for the current check, a fresh review after five minutes requires explicit acceptance of the risk that both swaps could execute. Qsendra never resends automatically.

[Confirmation card](docs/confirmation.webp) · [Withdrawal controls](docs/withdrawal.webp)

[About](https://qsendra.vercel.app/about) links to [GitHub Issues](https://github.com/fuatacarfa/qsendra/issues) and [X](https://x.com/0xFAlpha) for feedback. Please use [private reporting](https://qsendra.vercel.app/security#report) for security issues. Never share keys, passwords or backups.

Hiding a pending transfer or liquidity withdrawal preserves duplicate checks. A stale network pauses withdrawal confirmation. Analytics keeps the last successful snapshot visible and flags refresh failures. Updates cover English, Turkish, Spanish, Portuguese, Chinese, Indonesian and Russian.

[About screenshot](docs/about.webp) · [Security screenshot](docs/security.webp) · [Analytics screenshot](docs/analytics.webp) · [Test guide](docs/TESTS.md)

## 1.9.4 · QR payments

Receive and share payment codes with a high-contrast card, an address shortcut and scalable SVG downloads. Wallet addresses, pairing codes and invoice exports keep their original payloads.

## 1.9.3 · Network recovery

When the latest QMS block is at least two minutes old or the network cannot be verified, Qsendra pauses swap review and confirmation. The pending drawer shows the age of the last known block when available. It groups transactions the RPC cannot find separately. A missing hash may still confirm.

Removing an entry hides it from the pending drawer on this device. Qsendra continues checking receipts while the app is open and the wallet is connected. When the network recovers, Qsendra checks again automatically. It never resubmits a swap automatically.

| Pending transactions | Swap paused |
| --- | --- |
| ![Pending drawer with an unavailable transaction](docs/queue193.jpg) | ![Swap review paused during a block delay](docs/swap193.jpg) |

These screenshots use simulated wallet and network data. Run `APP_URL=http://localhost:3000 node release193-test.cjs` against a local production build to reproduce the recovery test.

![Qsendra home](docs/home.webp)

## Payment dashboard

![Qsendra simulation in dark mode](docs/payments-dark.webp)

[Light mode](docs/demo.webp) · [Mobile home](docs/home390.png) · [Mobile dashboard](docs/demo390.png) · [QR light](docs/qr-light.png) · [QR dark](docs/qr-dark.png)

## Wallet and markets

Portfolio lists tQMS (native QMS on testnet), USDT, WETH, WBTC, WQMS and USDC. Token artwork comes from [Qwap Testnet](https://testnet.qwap.xyz/). Converting tQMS to WQMS or back uses the wrapper contract at a 1:1 ratio, plus network fees. Both forms share the same Qwap pools. Withdrawals from these pools return the native asset.

These screens use sample balances and pools in Simulation.

| Wallet | Swap | Liquidity |
| --- | --- | --- |
| ![Wallet with sample address](docs/wallet.webp) | ![Simulated tQMS swap](docs/swap.webp) | ![Simulated liquidity contribution](docs/liquidity.webp) |

![Portfolio with simulated USD estimate](docs/portfolio.webp)

[Daily chart](docs/chart1280.webp) · [Mobile chart](docs/chart320.webp) · [Breakdown](docs/mix1280.webp) · [Mobile breakdown](docs/mix320.webp)

Each UTC day is selectable by pointer, keyboard or touch. A dash means no saved observation. On testnet, open Breakdown and choose Pool comparison to request a separate rolling 7 or 30 day model. QMS Explorer resolves the starting block. QMS RPC supplies Qwap reserves and LP supply at both blocks. Missing, stale or inconsistent data suppresses results. For constant-product pools with relative price ratio r, fee-free impermanent loss is 2√r/(1+r) − 1. LP vs holding compares one LP unit with its starting token quantities valued at the final pool price. It includes changes in reserves per LP and cannot isolate trading fees, personal returns or compounded yield. No wallet address is needed for this comparison.

[Mobile portfolio](docs/portfolio390.png) · [Dark portfolio](docs/portfolio-dark.png) · [Mobile dark portfolio](docs/portfolio390-dark.png) · [Remove liquidity in Simulation](docs/withdrawal.webp)

[Contacts in simulation](docs/contacts.webp)

[Mobile wallet menu](docs/wallet-entry.png) · [Create a wallet](docs/wallet-create.png)

Tap the dimmed area outside the wallet to dismiss the top panel. Closing the form clears the password fields. You can also use the close button or Escape.

## Version 1.7.0

Review a payment link before connecting. Save a QR invoice from Receive, star frequent recipients, and check the seven-day UTC chart in Activity. Swap review includes the route, rate, price impact including pool fees, estimated network fee and minimum output. Choose 0.1%, 0.5% or 1% slippage. Liquidity withdrawals use 0.5%. Install from a supported browser menu. Testnet operations require connectivity.

The dashboard shows the estimated USD value of the native balance. Portfolio lists the USD value of each wallet balance separately. Its total also includes the underlying tokens in LP positions. Test USDT and USDC use a nominal $1 value. The native and wrapped QMS price uses combined stablecoin pool reserves. WETH and WBTC use their QMS pool ratios. These are indicative testnet values with no cash redemption. Simulation uses sample reserves.

## Activity

![Simulated activity and filters](docs/activity.webp)
[Analytics screenshot](docs/analytics.webp) · Browse confirmed transactions in groups of 15.

Activity combines native payments with swaps and liquidity deposits submitted through Qsendra in this browser. Filter by type or search by token symbol. Qwap pool events provide settlement amounts for new trades, deposits and withdrawals. An approximation sign indicates a quote when no matching event is available. Token approvals are separate permissions and do not count as trades. Simulation history resets on reload.

## Try it in 90 seconds

1. Open the supplied standalone HTML demo or build locally and choose **Explore demo**. No wallet, API key, account or test tokens are required.
2. Choose **Fill sample**. Review 0.01 QMS, the full destination and the estimated fee. Select **Simulate transfer**.
3. Download the PDF receipt. Check the simulation label, then open Activity and filter by Sent.
4. Select Receive, enter an amount and save the QR. Demo requests use the reserved qsendra.invalid domain. Never send assets to example addresses.
5. Try Swap or Liquidity. Simulated pools use sample reserves, a constant-product formula and an illustrative 0.3% swap fee. Approval and deposit are separate steps. No real tokens or LP shares are issued.
6. Open Portfolio next to Contacts to see your tokens and pool shares. Choose Remove liquidity on an active position, select a percentage, approve LP spending if needed, then review and confirm removal separately.
7. Reload to discard the simulation. A downloaded file or copied link stays on your device.

## Languages

English, Turkish, Spanish, Portuguese, Simplified Chinese, Indonesian and Russian are included locally. The interface, guides and PDF receipts use the selected language. The two modes share preferences only. Browser-generated files and blockchain records are independent of those preferences.

The hosted simulation lives at `/demo`. Legacy links redirect there. For offline use, open `public/demo.html` after building. The hosted demo loads optional PDF and QR modules on demand. PDF font subsets are distributed under the [SIL Open Font License](docs/FONTS.txt).

## Why QMS

A tester can exchange a QMS payment request with another developer and compare wallet confirmation, network fees and explorer history. The intended network is [QMS Testnet](https://docs.qms.finance/for-developers/network-and-rpc/) with chain ID 19480. This is an EVM integration. It does not claim protocol-level identity, post-quantum signing or merchant settlement guarantees.

## Architecture

| Component | Responsibility |
| --- | --- |
| Next.js 16, React and TypeScript | Payment UI, guides and responsive panels |
| app/payments.ts | EVM amounts, addresses, requests, network checks and receipts |
| app/Receipt.tsx | Browser-generated PDF receipts with simulation labels |
| app/Activity.tsx | Search, period filters, pagination and CSV export |
| proxy.ts and next.config.mjs | Per-request script nonces, frame restrictions and browser permission headers |
| demo.cjs | Separate esbuild bundle, sample ledger, in-memory provider and storage |
| app/[section]/page.tsx | About, security, privacy, documentation, roadmap and source pages |

The live interface reads the injected wallet and uses the QMS Testnet explorer for top-level native transactions with positive values. The explorer feed excludes internal transfers, token movements and zero-value calls. Locally recorded market actions take precedence when hashes match. Filters and CSV apply to loaded rows. Explorer responses can be delayed, partial or unavailable. While connected, balance checks run every 12 seconds and visible activity refreshes every 20 seconds. A successful transaction receipt indicates inclusion, not finality.

## Local development

Use Node.js 22 or 24 and npm. Run commands in the project root.

```sh
npm ci
npm run build
npm start -- -H 127.0.0.1 -p 3120
```

Open http://127.0.0.1:3120/demo. For development run npm run dev. To rebuild just the offline file run npm run demo. The generated public/demo.html is intentionally excluded from version control. Keep prebuild and proxy enabled. Use Next.js hosting for the full app. The theme and language preferences are shared between modes on the same origin. Payment details in the simulation stay in memory.

## Verification

In a second terminal with Chromium installed, set CHROMIUM if the executable is outside /usr/bin/chromium.

```sh
export APP_URL=http://127.0.0.1:3120
node validation.cjs
node qwap-test.cjs
node market-demo-test.cjs
node layout-test.cjs
node demo-test.cjs
node theme-test.cjs
node languages-test.cjs
node preview.cjs
```

The demo test captures screenshots in docs. The preview suite writes screenshots one directory above the project and exercises the wallet flow using a simulated provider. For the optional two-account local chain check install Foundry Anvil, set ANVIL if needed, and run node local-transfer.cjs. It uses localhost port 18954, mocked wallet authorization and a locally constructed explorer response. Never use live keys.

See [test evidence](docs/TESTS.md), [security](SECURITY.md), [privacy](docs/PRIVACY.md), [Roadmap](docs/ROADMAP.md) and the [builder brief](docs/BUILDER.md).

## Qsendra Wallet (19480 only)

Use a trusted HTTPS origin or localhost. Choose Qsendra Wallet to create an independent testnet account. Connect wallet continues to use the browser wallet. Neither mode needs a hosted key service. The public QMS RPC and explorer can see queries and may enforce limits. Transactions spend test gas.

Choose a unique long password. Download the encrypted JSON backup and store the password separately. Never fund this wallet with real assets, reuse it on another network, or import an existing seed. To recover, use Restore backup in a clean browser profile with that file and password. Verify the address before clearing any original data. The app keeps one encrypted wallet per browser profile and origin. Supported browsers share a single 15-minute session across tabs and refreshes in the same profile. Use Lock now before leaving a shared device. Browsers that discard the in-memory worker may require an earlier unlock. Unlock again to view the account. A separate encrypted device copy can be enabled in the wallet panel via Qsendra Wallet → Enable passkey on WebAuthn PRF devices. A passkey alone cannot restore a deleted local copy.

The password and decrypted key are used locally. Signing requires fresh approval, including for token allowances. A compromised browser, extension, origin or deployment could still compromise a web wallet. No independent audit has been performed.

Run TEST_PASSKEY=1 ANVIL=/path/to/anvil APP_URL=http://localhost:3381 node vault-test.cjs against a local production build to exercise backup, restore, simulated WebAuthn PRF and a signed local transfer. The test redirects all wallet RPC calls to a disposable local chain.

To change your password, open the wallet menu, choose Qsendra Wallet and select Change password. Enter the current password and confirm a different new password of at least 12 characters. Download a new encrypted backup. This re-encrypts the same address in this browser, locks the account when you close the backup screen, and preserves any configured passkey. Other devices and previously exported backups retain their original passwords. If a key or backup was compromised, changing this local password cannot revoke access to it.

## 1.7.0 changes

New and replacement passwords require at least 12 characters. Older encrypted wallets still open with their original passwords. When restoring the same address, confirm replacement to use the backup password on this device. Keep a separate verified backup before removing the browser copy. Device passkeys may also need removal in the OS credential manager.

The language defaults to the browser language on first use. Select an injected wallet through EIP-6963 or open the site in MetaMask on a phone. Swap review warns above 3% price impact and requires a second checkbox above 10%. The simulation exercises the interface with sample assets and never requests external wallet access or reports analytics.

## 1.9.1

The pending panel follows outgoing payments, approvals, swaps and liquidity operations. Missing hashes can be hidden without cancellation. Retry opens a new review after a failed receipt. Replacement requests use the same nonce and a higher fee cap. A cancellation sends zero to the sender and may lose the race. External wallets must support signing without broadcast, otherwise use native wallet controls. Market submissions pause if the QMS head is unavailable or at least 120 seconds old. A 45-second delay shows a warning.

## 1.9.0

Receive saves up to 50 local requests per address. Invoice references, descriptions and due dates stay off payment links. PDFs are testnet requests only. Activity supports UTC date ranges, contact search and ordering. Missing swap receipts are checked against QMS RPC. Releasing a missing swap from the panel never cancels or resubmits it.

## 1.8.0

Swap reviews show minimum output even before approval and recheck price impact before submission. Liquidity reviews estimate LP units and pool share after deposits and withdrawals. Choose withdrawal slippage in Portfolio. Network fees apply to the current step only.

## 1.7.2

Filter Activity by status. Read-only wallet requests time out after 12 seconds and balances refresh when connectivity returns. WalletConnect supports same-device links and cancellable QR pairing when configured.

## 1.7.1

Next.js 16 uses proxy.ts for nonce-based CSP. Use Node 22 or 24. The security page links to private GitHub reports and X. The existing ISC license is included in LICENSE.

Production rate limits Analytics POSTs by IP at the firewall (60/min) and in each instance. The daily recovery job isolates individual record failures. GET /api/analytics?days=30&page=2 returns the next 15 records and full summary totals. Use days=7 for the weekly view. Monitor the shared snapshot size as traffic grows.

WalletConnect is optional. Set NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID to a public Reown project ID restricted to the production origin and rebuild. The QR pairing requests eip155:19480 and eth_sendTransaction only. The simulation excludes this connection option. Test with a compatible wallet before rollout.

### Beta 2 maintenance

Pool charts refresh independently of the 15-second activity feed. Manual refresh updates both. A 40-second upstream budget prioritizes recent TVL observations when the chain is slow. If invoice storage is unreadable or contains conflicting identifiers, the app stops archive writes to preserve the existing data. Keep the original storage intact for recovery.
