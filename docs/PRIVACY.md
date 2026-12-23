# Privacy

Both modes store the light or dark preference under `qs-theme` and the language under `qs-language` on the same origin. The demo keeps example wallet activity in memory. Reloading clears changes. Downloads and clipboard contents persist outside the application.

The testnet interface stores contacts, outgoing transactions and preferences in browser storage without encryption. Disconnecting does not erase these records or revoke wallet permissions. Clear site data to remove local records. The browser uses the public address for explorer queries. The wallet and its RPC provider process network requests. Blockchain transactions are public. URLs can reveal a destination and amount in browser history or hosting logs. Camera frames for QR scanning are processed locally.
The testnet tab remembers the selected public address in session storage (qs-active) to recheck existing wallet permissions on reload. Disconnect clears this entry.

Qsendra Wallet keeps its encrypted testnet keystore in local browser storage. Optional passkey support stores a credential ID and a separately encrypted copy. No password, private key or backup is sent to the RPC. Public RPC requests include transaction parameters, addresses and signed transactions. A downloaded backup stays on the device until removed. Clearing browser data removes the local keystore. Preserve a separate password and backup first.
The same-tab wallet view uses qs-vault-view in session storage for the public address and idle deadline. It expires after five minutes without interaction. Reloading does not extend that deadline. No password or signing key is stored in this entry.
