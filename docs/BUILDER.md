# Qsendra · QMS Builder Program

[App](https://qsendra.vercel.app/) · [Simulation](https://qsendra.vercel.app/demo) · [Repository](https://github.com/fuatacarfa/qsendra) · [Plan](ROADMAP.md)

## What problem does it solve?

A sender wants to check the destination and total cost before paying. A recipient wants to verify the result without relying on a screenshot. Qsendra brings payment requests, transaction review, history and PDF receipts into one interface in seven languages.

## Why QMS?

QMS Testnet provides an EVM network for native transfers, a public explorer for independent checks and Qwap pools for experimenting with tokens on the same chain. Qsendra uses chain 19480. It does not deploy its own exchange contracts.

## Two-minute walkthrough

1. Open the simulation, choose Fill sample, review the address and simulate a payment. Open the PDF and compare the amount with Activity.
2. Open Receive and create a QR request. Example requests cannot collect funds.
3. Swap 1 tQMS for USDT. Check both sample balances. Select Liquidity, enter 2 tQMS and review the paired contribution. Simulate the token approval, then review and simulate the deposit.
4. Reload to reset. The sample pools and confirmations provide no on-chain evidence.

## What we want to learn

We would welcome feedback on supported wallet configurations, explorer coverage and payment requests. Introductions to testnet developers would help us check how recipients verify incoming payments.

[Reproduce the checks](TESTS.md) · [Security considerations](../SECURITY.md)
