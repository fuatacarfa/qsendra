import {headers} from "next/headers";
import {codes} from "../locales";
import translations from "../guides.json";
import Home from "../page";
import {viewFor} from "../routes";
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
        "Qsendra Wallet locks after 15 minutes. Supported browsers share the remaining time across reloads and new tabs. Unlock to view your account and approve each transaction separately. Disconnecting a wallet does not revoke token approvals.",
      ],
    ],
  },
  roadmap: {
    title: "90-day roadmap",
    lead: "QMS Testnet \u00b7 Target windows may change after testing.",
    sections: [
      [
        "Days 1–30 · Invoice balances",
        "Create links for the remaining balance and preview reminders before sharing. Test partial payments after a backup restore.",
      ],
      [
        "Days 31–60 · Finding receipts",
        "Show the invoice number beside linked payments in Activity so users can find the right receipt by invoice number.",
      ],
      [
        "Days 61–90 · Community demo",
        "Share a short demo showing how to request a payment and check its receipt. Ask the QMS community which steps were unclear and simplify them.",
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
        "The wallet provider processes account and network requests. QMS Explorer receives the queried public address. Transfers are public. Analytics matches a pre-submission digest, counts pseudonymous senders and publishes confirmed transaction links. The hosting provider may process request metadata including IP address and request URLs.",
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
    title: "User guide",
    lead: "Send, receive and track payments on QMS Testnet. Use test tokens only.",
    sections: [
      [
        "Set up your wallet",
        "Create a Qsendra Wallet or connect an EVM wallet. Check chain ID 19480 and request tQMS from the faucet. Keep your encrypted backup and password separately.",
      ],
      [
        "Send a payment",
        "Enter the amount and choose a recipient from Contacts or paste an address. Check the full address, fee and total before confirming in your wallet.",
      ],
      [
        "Request a payment",
        "Open Receive and optionally enter an amount. Share the QR code or payment link. Check incoming payments in QMS Explorer.",
      ],
      [
        "Swap with Qwap",
        "Select a pair and enter an amount or choose 25%, 50%, 75% or MAX. Review the estimated output. If a token approval is required, confirm the swap separately afterwards.",
      ],
      [
        "Add liquidity",
        "Choose a pool and enter the first token amount. Check both amounts and reserve tQMS for fees. Verify the deposit in Activity.",
      ],
      [
        "Check activity",
        "Times are in UTC. Filter by type or date and open a record to verify its hash in QMS Explorer. Download a PDF receipt for a confirmed payment.",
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
  if(viewFor("/"+section)!=="Overview")return <Home/>;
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

export async function generateMetadata({params}:{params:Promise<{section:string}>}){
 const {section}=await params
 const view=viewFor("/"+section);if(view!=="Overview")return {title:view+" · Qsendra",robots:{index:false,follow:false}};
 if(!Object.hasOwn(guides,section))return {}
 const g=guides[section]
 const i=codes.indexOf((await headers()).get("x-qs-lang")||"en")-1
 const rows=translations[section as keyof typeof translations]
 const title=(rows[0][i]||g.title)+" · Qsendra",description=rows[1][i]||g.lead
 return {title,description,openGraph:{title,description,images:["/social.png"]}}
}
