# Privacy

Both modes store the light or dark preference under `qs-theme` and the language under `qs-language` on the same origin. The demo keeps example wallet activity in memory. Reloading clears changes. Downloads and clipboard contents persist outside the application.

The testnet interface stores contacts, outgoing transactions and preferences in browser storage without encryption. Disconnecting does not erase these records or revoke wallet permissions. Clear site data to remove local records. The browser uses the public address for explorer queries. The wallet and its RPC provider process network requests. Blockchain transactions are public. URLs can reveal a destination and amount in browser history or hosting logs. Camera frames for QR scanning are processed locally.
The testnet tab remembers the selected public address in session storage (qs-active) to recheck existing wallet permissions on reload. Disconnect clears this entry.

Qsendra Wallet keeps its encrypted testnet keystore in local browser storage. Optional passkey support stores a credential ID and a separately encrypted copy. No password, private key or backup is sent to the RPC. Public RPC requests include transaction parameters, addresses and signed transactions. A downloaded backup stays on the device until removed. Clearing browser data removes the local keystore. Preserve a separate password and backup first.
The local wallet never resumes its account view from browser storage. A SharedWorker keeps the signer in memory across same-origin tabs and reloads when supported. Closing the last tab can leave a brief browser-managed grace period. Use Lock now to end access on all connected tabs. The original 15-minute deadline never extends. The encrypted wallet remains on the device.

## Testnet analytics

On the production domain, a final submission sends a digest of sender, destination, value and calldata before the wallet request. The server returns a signed checkpoint with the current QMS block height. The browser queues the checkpoint and transaction hash locally for retries. Accepted reports and rejected records leave the browser queue. The server accepts a single matching transaction per checkpoint once it is visible to the RPC. A private claim stores the hash, digest, block checkpoint and time. Tickets expire after 20 minutes. A daily authenticated job checks interrupted submissions and removes completed or invalid claims after expiry. It stores its cursor, timestamps and counters in a private progress file and resumes on the next run when the time budget is reached. Dashboard reads do not run recovery. No reporting runs in simulation.

The server verifies the transaction against the checkpoint and checks its receipt and block on chain 19480. The transaction must be included after the checkpoint and within 15 minutes of issuance. A private Vercel Blob store holds transaction hash, UTC block time, kind, native payment amount and a keyed sender pseudonym. The public page shows aggregate counts and explorer links for the selected period. Public hashes can identify addresses. The display window is 7 or 30 UTC calendar days. Stored records may outlast the display window.

Counts represent distinct sending addresses. The separate historical batch (QS_VERIFIED_HISTORY) holds public sender addresses, transaction hashes, amounts, types and block times checked against the QMS RPC. Historical attribution is based on project records and cannot be proved by the chain. Matching live hashes take precedence. Qwap token approvals appear separately. Passive receipts and failed transactions are excluded. Missing reports can cause undercounts. Attribution relies on the application submission flow. A public client can be imitated and the blockchain alone cannot prove which UI initiated an action. Receipt checks do not guarantee finality.

Run `node analytics-test.cjs` for isolated verification tests. Production requires a private store with BLOB_READ_WRITE_TOKEN. Keep the token server-side. Use independent random ANALYTICS_HMAC_KEY and CRON_SECRET values. Rotating the storage token does not rotate sender pseudonyms. Keep QS_LEGACY_ALIASES for previously recorded pseudonyms and QS_VERIFIED_HISTORY for imported events. Plan a migration before rotating the HMAC key.

### Dashboard caching

The server privately caches blocks of up to 500 event paths. Both UTC summaries share a compact snapshot with the first 15 public rows per window. Each instance caches up to 64 additional public pages by snapshot time. A confirmed write invalidates it. The next read rebuilds both windows. The cache key rolls over at UTC midnight and the shared caches have a six-hour fallback refresh. Use days=7 or days=30 with an optional positive page number. Each response includes up to 15 public transactions. The CDN may serve the public response for 10 seconds. Visible dashboards check every 15 seconds. Network failures, confirmation delays and hosting limits can delay updates. Blob writes, cache fills, queue recovery and requests still count toward service quotas.
Signing uses a decrypted wallet in browser memory for at most 15 minutes after authentication. Every transaction requires a separate confirmation. Losing the shared worker ends shared signing access. Without SharedWorker support, reloading requires a fresh unlock. Downloading an existing backup requires the password.

If enabled, choosing WalletConnect starts a third-party relay session. The relay sees network metadata. Only share the pairing QR or URI with your own wallet. Opening a payment in MetaMask passes the validated public recipient and optional amount to MetaMask.

## Optional portfolio history

When enabled, this browser stores up to 30 UTC days of estimated USD totals under a network and address-specific key. Other users of the same browser profile may see these values. Hiding balances masks the chart and pauses collection. Turning off history removes the saved series for that account. The demo creates example values in memory. No portfolio history is uploaded.

Opening LP history shares the selected public wallet and pool addresses with QMS Explorer. QMS RPC receives transaction hashes, pool reads and a public balance check. Calculations stay in memory. Closing the panel stops further batches. Simulation uses in-memory data only.

Analytics requests public pool symbols, the metric and a 7 or 30 day window from /api/pool-series. The server uses public Qwap market data and may query QMS Explorer and RPC for historical blocks and reserves. This request does not require a wallet address or signature.

Invoice JSON and CSV files are unencrypted and may contain public addresses, notes, dates, amounts and payment hashes. The app reads imported JSON locally. Linked payment hashes are queried on QMS RPC for verification. Wallet keys and passwords are not part of this format. Stablecoin links include the recipient, token symbol and optional amount in the URL. Avoid sharing links or exports with unintended recipients.

When the invoice panel is open with balances visible, Qsendra queries the QMS Testnet explorer with the public wallet address and contract of each requested stablecoin with an open invoice. Suggestions use recent public transfers. Invoice notes and payment allocations stay in browser storage and unencrypted exports.

The notification panel stores the tracking start time and read transaction identifiers (hash and state) per wallet in browser storage. Clearing site data resets these markers. The simulation keeps them in memory only.
