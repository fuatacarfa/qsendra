# Privacy

Both modes store the light or dark preference under `qs-theme` and the language under `qs-language` on the same origin. The demo keeps example wallet activity in memory. Reloading clears changes. Downloads and clipboard contents persist outside the application.

The testnet interface stores contacts, outgoing transactions and preferences in browser storage without encryption. Disconnecting does not erase these records or revoke wallet permissions. Clear site data to remove local records. The browser uses the public address for explorer queries. The wallet and its RPC provider process network requests. Blockchain transactions are public. URLs can reveal a destination and amount in browser history or hosting logs. Camera frames for QR scanning are processed locally.
The testnet tab remembers the selected public address in session storage (qs-active) to recheck existing wallet permissions on reload. Disconnect clears this entry.

Qsendra Wallet keeps its encrypted testnet keystore in local browser storage. Optional passkey support stores a credential ID and a separately encrypted copy. No password, private key or backup is sent to the RPC. Public RPC requests include transaction parameters, addresses and signed transactions. A downloaded backup stays on the device until removed. Clearing browser data removes the local keystore. Preserve a separate password and backup first.
The same-tab wallet view uses qs-vault-view in session storage for the public address and idle deadline. It expires after 15 minutes without interaction. Reloading does not extend that deadline. No password or signing key is stored in this entry.

## Testnet analytics

On the production domain, a final submission sends a digest of sender, destination, value and calldata before the wallet request. The server returns a signed checkpoint with the current QMS block height. The browser queues the checkpoint and transaction hash locally for retries. Accepted reports and rejected records leave the browser queue. The server keeps a private pending record with the digest, block checkpoint, time and hash until verification completes. Background checks run after submission and dashboard reads retry interrupted jobs. Unmined records expire on a check after 24 hours. No reporting runs in simulation.

The server verifies the transaction against the checkpoint and checks its receipt and block on chain 19480. The transaction must be included after the checkpoint and within 15 minutes of issuance. A private Vercel Blob store holds transaction hash, UTC block time, kind, native payment amount and a keyed sender pseudonym. The public page shows aggregate counts and explorer links for the selected period. Public hashes can identify addresses. The display window is 7 or 30 UTC calendar days. Stored records may outlast the display window.

Counts represent distinct sending addresses. The separate historical batch (QS_VERIFIED_HISTORY) holds public sender addresses, transaction hashes, amounts, types and block times checked against the QMS RPC. Historical attribution is based on project records and cannot be proved by the chain. Matching live hashes take precedence. Qwap token approvals appear separately. Passive receipts and failed transactions are excluded. Missing reports can cause undercounts. Attribution relies on the application submission flow. A public client can be imitated and the blockchain alone cannot prove which UI initiated an action. Receipt checks do not guarantee finality.

Run `node analytics-test.cjs` for isolated verification tests. Production requires a private store with BLOB_READ_WRITE_TOKEN. Keep the token server-side. Rotating the token changes pseudonyms and invalidates pending checkpoints.

### Dashboard caching

Only the public summaries and explorer rows go into the shared statistics cache. Both UTC windows share one snapshot. A confirmed write invalidates it. The next read rebuilds both windows. The cache key rolls over at UTC midnight and both caches have a six-hour fallback refresh. A separate server-side cache stores pending job identifiers and is invalidated when jobs enter or leave the queue. The CDN may serve the public response for 10 seconds. Visible dashboards check every 15 seconds. Network failures, confirmation delays and hosting limits can delay updates. Blob writes, cache fills, queue recovery and requests still count toward service quotas.
Signing uses a decrypted wallet in tab memory for at most 15 minutes after authentication. Every transaction requires a separate confirmation. Reloading, leaving the page or manually locking clears signing access. Downloading an existing backup requires the password.
