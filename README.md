# Qsendra · 1.4.4

[Try the wallet-free simulation](https://qsendra.vercel.app/demo.html) · [User guide](https://qsendra.vercel.app/docs) · [Security](SECURITY.md) · [Roadmap](docs/ROADMAP.md)

**A wallet-free payment demo and an independent QMS Testnet prototype.** Create a native QMS payment request, review the full recipient and fee, and follow a transfer from the wallet to a receipt.

> **Safety notice** · MetaMask displayed a phishing warning during connection on the public site. A transfer request also returned an authorization error. Their relationship is unknown. Do not proceed past a warning. Evaluate this release using the standalone simulation. No independent audit or live QMS transfer confirmation is claimed.

![Simulated payment dashboard](docs/demo.png)

## Try it in 90 seconds

1. Open the supplied standalone HTML demo or build locally and choose **Explore demo**. No wallet, API key, account or test tokens are required.
2. Choose **Fill sample**. Review 0.01 QMS, the full destination and the estimated fee. Select **Simulate transfer**.
3. Download the PDF receipt. Check the simulation label, then open Activity and filter by Sent.
4. Select Receive, enter an amount and save the QR. Demo requests use the reserved qsendra.invalid domain. Never send assets to example addresses.
5. Reload to discard the simulation. A downloaded file or copied link stays on your device.

[Testnet home](docs/home.png) · [Mobile payment request](docs/receive.png)

## Why QMS

A tester can exchange a QMS payment request with another developer and compare wallet confirmation, network fees and explorer history. The intended network is [QMS Testnet](https://docs.qms.finance/for-developers/network-and-rpc/) with chain ID 19480. This is an EVM integration. It does not claim protocol-level identity, post-quantum signing or merchant settlement guarantees.

## Architecture

| Component | Responsibility |
| --- | --- |
| Next.js 15, React and TypeScript | Payment UI, guides and responsive panels |
| app/payments.ts | EVM amounts, addresses, requests, network checks and receipts |
| app/Receipt.tsx | Browser-generated PDF receipts with simulation labels |
| app/Activity.tsx | Search, period filters, pagination and CSV export |
| middleware.ts and next.config.mjs | Per-request script nonces, frame restrictions and browser permission headers |
| demo.cjs | Separate esbuild bundle, sample ledger, in-memory provider and storage |
| app/[section]/page.tsx | About, security, privacy, documentation, roadmap and source pages |

The live interface reads the injected wallet and uses the QMS Testnet explorer for top-level native transactions with positive values. This excludes internal transfers, token movements and zero-value calls. Filters and CSV apply to loaded rows. Explorer responses can be delayed, partial or unavailable. While connected, balance checks run every 12 seconds and visible activity refreshes every 20 seconds. A successful transaction receipt indicates inclusion, not finality.

## Local development

Use Node.js 22 or 24 and npm. Run commands in the project root.

```sh
npm ci
npm run build
npm start -- -H 127.0.0.1 -p 3120
```

Open http://127.0.0.1:3120/demo.html. For development run npm run dev. To rebuild just the offline file run npm run demo. The generated public/demo.html is intentionally excluded from version control. Keep prebuild and middleware enabled. Use Next.js hosting for the full app. The theme preference is shared between modes on the same origin. Payment details in the simulation stay in memory.

## Verification

In a second terminal with Chromium installed, set CHROMIUM if the executable is outside /usr/bin/chromium.

```sh
node validation.cjs
node demo-test.cjs
node theme-test.cjs
node preview.cjs
```

The demo test captures screenshots in docs. The preview suite writes screenshots one directory above the project and exercises the wallet flow using a simulated provider. For the optional two-account local chain check install Foundry Anvil, set ANVIL if needed, and run node local-transfer.cjs. It uses localhost port 18954, mocked wallet authorization and a locally constructed explorer response. Never use live keys.

See [test evidence](docs/TESTS.md), [security](SECURITY.md), [privacy](docs/PRIVACY.md), [90-day plan](docs/ROADMAP.md) and the [builder brief](docs/BUILDER.md).
