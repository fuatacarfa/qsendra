# Release 1.4.4 verification

The production build and 13 validation checks passed. Browser checks covered six information pages, simulated sending, receipt, updated balance, receiving and mobile layout. The demo test observed zero wallet reads and zero external requests. The production UI test also passed with mocked services.

An isolated Anvil EVM confirmed a 0.01 QMS transfer and receipt using a simulated wallet. Error 4100 stopped a second transfer. No public QMS transaction was verified. The MetaMask warning remains unresolved. Stop if any warning appears.

With the README server running and Chromium installed, run the following from the project root. The last check requires Foundry Anvil.

```sh
APP_URL=http://127.0.0.1:3120 npm test
APP_URL=http://127.0.0.1:3120 node demo-test.cjs
APP_URL=http://127.0.0.1:3120 node theme-test.cjs
LOCAL_PORT=3120 ANVIL="$(command -v anvil)" node local-transfer.cjs
```
