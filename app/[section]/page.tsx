import GuideView from "../GuideView";

import { notFound } from "next/navigation";

const guides: Record<
  string,
  { title: string; lead: string; sections: string[][] }
> = {
  about: {
    title: "About Qsendra",
    lead: "Qsendra is an independent app for payments, swaps and liquidity on QMS Testnet. Test tokens have no monetary value.",
    sections: [
      [
        "Why QMS?",
        "QMS Testnet lets us test a payment from both sides. The sender pays in tQMS with an EVM wallet. The recipient can use QMS Explorer to check the amount and status independently. Qwap lets us test swaps on the same network.",
      ],
      [
        "Two ways to start",
        "Create a new address in Qsendra Wallet or connect an existing wallet. Each address has its own balance.",
      ],
      [
        "Payments and receipts",
        "Request a payment by QR code or link. Check the transfer in the explorer and download a PDF receipt.",
      ],
      [
        "Qwap integration",
        "Swap tQMS, USDT, USDC and WBTC through Qwap. Add liquidity to supported pairs. Simulation runs separately without a wallet.",
      ],
    ],
  },
  security: {
    title: "Security",
    lead: "Use test tokens only. Qsendra has not undergone an independent security audit.",
    sections: [
      [
        "Backup and recovery",
        "Keep the encrypted JSON and password separately. To use another device, choose Restore backup. Never share either with anyone.",
      ],
      [
        "Before signing",
        "Check the network, full address, amount and fee. Token approval and the swap are separate actions. Cancel unexpected requests.",
      ],
      [
        "Session and permissions",
        "Qsendra Wallet locks after five minutes of inactivity. Disconnecting a wallet does not revoke token approvals.",
      ],
    ],
  },
  roadmap: {
    title: "90-day roadmap",
    lead: "Our next three priorities for QMS Testnet. These are plans and timing may change with test results.",
    sections: [
      [
        "Days 1\u201330 \u00b7 Clearer payments",
        "Simplify the transfer summary and make pending, completed and failed payments easier to distinguish in Activity.",
      ],
      [
        "Days 31\u201360 \u00b7 Swaps and liquidity",
        "Show price impact and pool shares. Add a withdrawal preview with estimated token amounts and fees.",
      ],
      [
        "Days 61\u201390 \u00b7 Community testing",
        "Run public testnet sessions, review permissions and publish fixes and known limits before the next release.",
      ],
    ],
  },
  privacy: {
    title: "Privacy",
    lead: "Both modes remember your language and theme. The demo uses temporary sample records. A testnet session uses public blockchain data and local browser storage.",
    sections: [
      [
        "Demo session",
        "The demo uses an in-memory wallet substitute. Reset or reload to discard changes. Files you download and data you copy remain on your device.",
      ],
      [
        "Testnet activity",
        "The wallet provider processes account and network requests. QMS Explorer receives the queried public address. Transfers are public. The hosting provider may process request metadata including IP address and request URLs.",
      ],
      [
        "On your device",
        "Language, theme, contacts and local transaction records may persist in unencrypted browser storage. Clearing site data removes them from this browser. It cannot delete on-chain records.",
      ],
      [
        "Payment requests",
        "URLs contain an address and optionally an amount. Treat them as shareable information. The live QR scanner uses camera permission and processes frames locally.",
      ],
    ],
  },
  docs: {
    title: "Documentation",
    lead: "From simulation to QMS Testnet",
    sections: [
      [
        "01  /  Simulate a payment",
        "Choose Explore demo and Fill sample. Review the amount, full destination and fee. Choose Simulate transfer to update the example balance and open the receipt. Swap and Liquidity use sample pools in simulation. Reload to reset the balances.",
      ],
      [
        "02  /  Create a request",
        "Open Receive and enter 0.01. Copy the demo link or save the QR. It uses a reserved .invalid address and cannot collect funds.",
      ],
      [
        "03  /  Inspect activity",
        "Open Activity, filter by direction and date, and select a row to inspect a sample record. CSV exports cover the loaded, filtered rows. Reload to start over.",
      ],
      [
        "04  /  Testnet payments",
        "Create a test wallet or connect one on chain 19480. Get tQMS from the faucet. Review the address, amount and fee before signing. Check the hash in QMS Explorer before retrying.",
      ],
      [
        "05  /  Qwap",
        "Choose Swap or Liquidity, select a pair and enter an amount. Keep tQMS for gas. Check the quote. If a token approval is required, wait for confirmation and review the swap or deposit separately.",
      ],
      [
        "06  /  Interpret the evidence",
        "The demo simulates confirmations. The local integration test runs a separate EVM and checks balance changes. A real QMS Testnet transfer has not been verified.",
      ],
    ],
  },
  github: {
    title: "GitHub & source",
    lead: "A guide to reviewing Qsendra’s code and reproducing the payment tests.",
    sections: [
      [
        "Application",
        "app/page.tsx handles wallet state and transfer review. app/payments.ts validates payment requests and processes receipts. app/Activity.tsx presents history and CSV export.",
      ],
      [
        "Demo isolation",
        "demo.cjs generates a standalone HTML file with in-memory wallet, storage and explorer substitutes. Its content security policy blocks outgoing data requests.",
      ],
      [
        "Reproduce the checks",
        "In the source package, run npm ci, npm run build and npm start -- -H 127.0.0.1 -p 3120. In another terminal run npm test with Chromium installed. See README.md for the local EVM test.",
      ],
    ],
  },
};
export default async function Guide({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!Object.hasOwn(guides, section)) notFound();
  const guide = guides[section];
  const repo =
    process.env.QSENDRA_PUBLIC_REPOSITORY ||
    "https://github.com/fuatacarfa/qsendra";
  return (
    <GuideView
      section={section}
      english={guide}
      repo={repo}
      pages={Object.keys(guides)}
    />
  );
}
