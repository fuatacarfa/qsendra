# Qsendra 2.0 beta verification

Build and start the app as described in the [README](../README.md). Browser tests use Chromium at /usr/bin/chromium. PDF text checks need Poppler. Run from the repository root in a second terminal.

```sh
export APP_URL=http://127.0.0.1:3120
npm test
node release198-test.cjs
node release197-test.cjs
LEGACY_ONLY=1 node approval-test.cjs
node release195-test.cjs
node release194-test.cjs
node release193-test.cjs
node release191-test.cjs
node release190-test.cjs
node release172-test.cjs
node release171-test.cjs
node replacement-test.cjs
LOCAL_PORT=3120 ANVIL="$(command -v anvil)" node local-transfer.cjs
node demo-test.cjs
node modes-test.cjs
node mode-position-test.cjs
node theme-test.cjs
node footer-test.cjs
node backdrop-test.cjs
node release17-test.cjs
node analytics-test.cjs
node palette-test.cjs
node languages-test.cjs
node receipt-test.cjs
node guide-test.cjs
node layout-test.cjs
node wallet-test.cjs
node market-demo-test.cjs
node approval-test.cjs
node qwap-test.cjs
TEST_PASSKEY=1 ANVIL="$(command -v anvil)" node vault-test.cjs
```

| Area | Coverage |
| --- | --- |
| Portfolio | Eight tab transitions, delayed reads, partial token outage, retained snapshot, recovery and one active LP allowance in the wallet |
| Payments | Input validation, review, cancellation, simulated payment, PDF, QR, filters and contacts |
| Layout | Seven languages, guide pages, wallet with long fractional balance, market dialogs and navigation at phone and desktop widths |
| Demo markets | Sample tQMS swap, token permission and pool deposit with balance changes. An external wallet getter throws if accessed. |
| Testnet interface | Mocked provider and contract responses for account permissions, network switching, quotes, approval and liquidity |
| Qsendra Wallet | Local Anvil, temporary accounts, encrypted backup, restore, idle lock and browser-emulated passkey |

Some checks regenerate screenshots. Use a disposable local workspace. The tests do not establish public testnet settlement, contract safety or wallet provider clearance. See [security notes](../SECURITY.md).


Run `node portfolio-test.cjs` for fee deduplication, LP allocation, incomplete prices and history bounds. With APP_URL set to a local production build, run `node beta2-test.cjs` for chart periods, seven languages, both themes and masking. Run `node inline-lp-test.cjs` for simulated approval, delayed receipt, rejection, retry and final confirmation. Set SNAP=1 on those browser tests to regenerate the preview images.

The compact portfolio defaults to the asset list. Check that opening Breakdown closes Value history, that clearing history in another tab hides the chart, and that an incomplete receipt does not mark a transfer as failed. Average fees exclude transactions without recorded fees. The LP history cannot establish the initial acquisition cost, external LP transfers, or historical prices, so personal profit, APY and personal impermanent loss are not calculated. Pool comparisons use two block snapshots. Unit tests cover proportional liquidity changes, price divergence, pool growth and empty reserves.

Run node portfolio-test.cjs for average LP basis, partial exits and invalid histories. Run market-demo-test.cjs with APP_URL for a simulated deposit and P/L disclosure without external requests. For manual review, compare each active pool with Explorer, including the wallet LP balance. Check unavailable history on unsupported transfers and confirm that hiding balances removes the disclosure.

Run node pool-ui-test.cjs with APP_URL for a seven-language, 320px check of chart navigation, missing TVL points and notification actions. The chart uses mocked data. The transaction dashboard is deliberately unavailable in this test. Test the public pool endpoint separately for live data. node portfolio-test.cjs checks aggregate totals, chronology, stale observations and partial intervals.

### Beta 2 closeout

Run the wallet suite only on an isolated local Anvil chain (19480). Check manual lock, timeout, cross-tab lock and explicit per-action consent. In Analytics, focus a pool point for at least 16 seconds. Activity should poll without remounting the chart. Manual refresh should request both datasets. With a new disposable demo store, supply malformed JSON for the invoice archive. Saving should be disabled and the original value should remain intact.

Beta 3 adds token-test.cjs for amount precision, transfer intent, receipt logs and archive validation. beta3-test.cjs exercises both stablecoins, simulated payment, file download, cancellation, restore and duplicate handling. token-wallet-test.cjs requires a local APP_URL and uses a synthetic provider to check that a link never sends before confirmation and the transaction carries zero native value.

Beta 3 reconciliation coverage includes both stablecoins, exact remaining amounts, six-decimal overpayments, duplicate hashes and backup validation in token-test.cjs. The mobile beta3-test.cjs demo restores a partially paid USDC invoice and checks the excess after a second payment.

Run notifications-test.cjs against a local production build with APP_URL. It checks initial history exclusion, read state after reload, pending-to-confirmed updates, individual dismissal and matching panel geometry using a simulated provider.
