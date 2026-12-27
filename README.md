# Qsendra · 2.0 Beta 8

[Testnet analytics](https://qsendra.vercel.app/analytics) · [Try the wallet-free simulation](https://qsendra.vercel.app/demo) · [User guide](https://qsendra.vercel.app/docs) · [Security](SECURITY.md)

Qsendra is an independent payments app for QMS Testnet (chain 19480). Request tQMS, USDT or USDC by link or QR code, check the recipient and network fee, and download a PDF receipt. Use Qsendra Wallet or an external EVM wallet. Swap tokens or add liquidity through Qwap.

[About and Why QMS](https://qsendra.vercel.app/about) · [90-day roadmap](docs/ROADMAP.md) · [Roadmap preview](docs/roadmap.webp) · [Reviewer walkthrough](docs/BUILDER.md)

> Use test assets only. Cancel any wallet security warning. See [security history and limitations](SECURITY.md). No independent audit or verified public transaction is claimed here.

## Beta 8 · First payment

[Try an empty wallet](https://qsendra.vercel.app/demo?start=empty). Enter an amount to see the balance warning, then add 10 simulated tQMS and enter a recipient to preview the fee. Reloading resets the simulation. No real faucet or wallet connection is involved.

![Demo transfer with fee and total](docs/b8-send.webp)

<img src="docs/b8-empty.webp" width="305" alt="Empty demo wallet showing simulated funding and an inline balance warning">

Liquidity checks both assets before review. Receipts and invoices keep the exact amount with local number formatting. Payment links keep canonical decimals.

### Review of the 31 reported items

| Items | Implementation and checks |
| --- | --- |
| 1–3, 5 | Balance before gas estimation, localized RPC failures, a fresh head on network panel open, and a faucet for zero tQMS. See beta4-test.cjs and beta8-test.cjs. |
| 4 | WalletConnect requires an operator-provided Reown Project ID. In Reown allow `https://qsendra.vercel.app`, set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` in Vercel Production and redeploy. Verify with a phone wallet supporting eip155:19480. |
| 6–13 | Numeric inputs, inline field errors, contact validation, trade balance checks, quotes, fee-aware MAX, estimated fee and recipient preview. |
| 14–21 | Section URLs, 404 links, empty states, UTC labels, locale-aware amounts, combined filters and matching guide labels. See beta5-test.cjs, beta6-test.cjs and languages-test.cjs. |
| 22–24 | Separate Qwap analytics, simulated reserves near 0.5 USDT per tQMS, swap-only labels for assets outside Send. |
| 25–31 | Current-page semantics, larger close targets, trade text sizing, font loading, page metadata, language paths, compact header and navigation. See layout-test.cjs and toolbar-test.cjs. |

Browser tests use simulated or mocked accounts. Real mobile pairing, screen reader sessions and signed testnet transactions require separate verification.

## Beta 7 · Wallet toolbar

![Qsendra wallet overview](docs/b7-1440.webp)

Larger trading controls and a wider wordmark share the header. The transfer action stays prominent. Mobile keeps the main tabs within reach and groups invoices, QR and payment links beneath the balance.

<img src="docs/b7-390.webp" width="305" alt="Mobile wallet overview in light mode">

## Beta 6 · Activity, market data and languages

Filter by status, type, address or hash, and a preset or custom UTC date range. The analytics page separates application submissions and historical records from Qwap pool-wide volume. The chain alone cannot identify the interface used to sign a transaction. WETH, WBTC and WQMS are marked as swap-only in the transfer context.

[English](https://qsendra.vercel.app/en) · [Türkçe](https://qsendra.vercel.app/tr) · [Español](https://qsendra.vercel.app/es) · [Português](https://qsendra.vercel.app/pt) · [中文](https://qsendra.vercel.app/zh) · [Bahasa Indonesia](https://qsendra.vercel.app/id) · [Русский](https://qsendra.vercel.app/ru)

![Activity filters and date controls](docs/b6-activity.webp)

[Mobile filters](docs/b6-filters.webp) · [Try demo activity](https://qsendra.vercel.app/demo#activity) · [Turkish analytics](https://qsendra.vercel.app/tr/analytics)

Run `APP_URL=http://127.0.0.1:3120 node beta6-test.cjs` to check language URLs, server HTML, alternate links and combined filters. WalletConnect requires a Reown project ID and an allowed production domain.

## Beta 5 · Wallet navigation

Open [Activity](https://qsendra.vercel.app/activity), [Contacts](https://qsendra.vercel.app/contacts), [Portfolio](https://qsendra.vercel.app/portfolio), [Invoices](https://qsendra.vercel.app/invoices), [Swap](https://qsendra.vercel.app/swap) or [Liquidity](https://qsendra.vercel.app/liquidity) directly. Connect a wallet to view the selected section. Links carry no wallet address or transaction details. Back, forward and reload preserve the selected view. The offline demo uses equivalent fragments such as [demo portfolio](https://qsendra.vercel.app/demo#portfolio).

![Desktop navigation in dark mode](docs/b5-desktop.webp)

| Mobile overview | Invoice workspace |
| --- | --- |
| <img src="docs/b5-mobile.webp" width="240" alt="Mobile wallet with bottom navigation"> | ![Demo invoices](docs/b5-invoices.webp) |

Run `APP_URL=http://127.0.0.1:3120 node beta5-test.cjs` against a local build to check direct links, refresh and history using a simulated wallet.

## Beta 4 · Payments and swap previews

The send form checks available funds before estimating gas. A zero native balance reveals the testnet faucet. Enter a recipient to calculate the network fee and use MAX. The estimate can change before signing. Swap previews show the rate, price impact and minimum output before review.

| Send in the demo | Swap in the demo |
| --- | --- |
| ![Transfer with fee and estimated total](docs/b4-send.webp) | ![Swap preview with minimum output](docs/b4-quote.webp) |

Run `APP_URL=http://127.0.0.1:3120 node beta4-test.cjs` against a local build for the seven-language zero-balance and fee checks. The browser test uses a simulated provider.

## Wallet updates

The bell shows new wallet events from the first visit with this version. Opening one removes it from the list. Marking all as read clears the current list. Read markers stay in this browser for each wallet. A later confirmation or failure can appear as a new event. Older transactions remain in Activity. The demo starts with an empty notification list.

| Notifications | Pending transactions |
| --- | --- |
| ![Unread wallet events](docs/notices.webp) | ![Compact pending transaction panel](docs/pending.webp) |

These panels use simulated transactions. The pending example shows an unavailable network.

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

[Mobile portfolio](docs/beta2-mobile.webp) · [Desktop portfolio](docs/beta2-portfolio.webp) · [Deposit review](docs/beta2-review.webp)

## Beta 1 · Invoice payments

Open **Payment link → Invoice** to save a request with a due date and note, export its PDF, or search the archive. Select a suggested incoming transfer or paste its hash. Qsendra checks the network, transaction, receipt, block, recipient, time and actual transfer amount. Confirm the sender before linking. The chain cannot identify which invoice the payer intended.

Each wallet archive keeps up to 50 requests in this browser. A linked transaction can only be used once in that archive. Unlinking changes the record only. Manual status and demo simulations provide no proof of payment. Requests saved before creation timestamps were introduced support manual tracking only.

[Earlier releases and archived screenshots](docs/RELEASE-HISTORY.md)

## Payment dashboard

![Qsendra simulation in dark mode](docs/payments-dark.webp)

[Light mode](docs/demo.webp) · [Mobile home](docs/home390.png) · [Mobile dashboard](docs/demo390.png) · [QR light](docs/qr-light.png) · [QR dark](docs/qr-dark.png)

## Wallet and markets

Portfolio lists tQMS (native QMS on testnet), USDT, WETH, WBTC, WQMS and USDC. Token artwork comes from [Qwap Testnet](https://testnet.qwap.xyz/). Converting tQMS to WQMS or back uses the wrapper contract at a 1:1 ratio, plus network fees. Both forms share the same Qwap pools. Withdrawals from these pools return the native asset.

[Daily chart](docs/chart1280.webp) · [Mobile chart](docs/chart320.webp) · [Breakdown](docs/mix1280.webp) · [Mobile breakdown](docs/mix320.webp)

Each UTC day is selectable by pointer, keyboard or touch. A dash means no saved observation. On testnet, open Breakdown and choose Pool comparison to request a separate rolling 7 or 30 day model. QMS Explorer resolves the starting block. QMS RPC supplies Qwap reserves and LP supply at both blocks. Missing, stale or inconsistent data suppresses results. For constant-product pools with relative price ratio r, fee-free impermanent loss is 2√r/(1+r) − 1. LP vs holding compares one LP unit with its starting token quantities valued at the final pool price. It includes changes in reserves per LP and cannot isolate trading fees, personal returns or compounded yield. No wallet address is needed for this comparison.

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

See [test evidence](docs/TESTS.md), [security](SECURITY.md), [privacy](docs/PRIVACY.md), [90-day roadmap](docs/ROADMAP.md) · [Roadmap preview](docs/roadmap.webp) and the [builder brief](docs/BUILDER.md).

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
