import Wordmark from "../Wordmark";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
const guides: Record<
  string,
  { title: string; lead: string; sections: string[][] }
> = {
  about: {
    title: "About Qsendra",
    lead: "An independent payment interface for QMS Testnet. Built for people who want to request a payment, check its destination and keep a record of the result.",
    sections: [
      [
        "The use case",
        "A tester needs to request 0.01 QMS from a teammate. A QR code carries the address and amount. The sender can compare the full destination and estimated fee before deciding whether to proceed.",
      ],
      [
        "Why QMS",
        "Qsendra uses QMS Testnet’s EVM wallet interface, chain ID 19480, native QMS fees and QMS Explorer records. This makes it possible to compare what the wallet reports with what the network records.",
      ],
      [
        "Project status",
        "Independent prototype with no QMS affiliation. A local EVM transfer passed. Live wallet authorization remains unresolved. Use the demo for evaluation.",
      ],
    ],
  },
  security: {
    title: "Security",
    lead: "Learn what Qsendra can access, how to review wallet permissions and how to verify a QMS Testnet payment.",
    sections: [
      [
        "If you already connected",
        "Disconnect the site in your wallet’s connected sites settings. Review recent transactions and token approvals in the wallet. Disconnecting alone does not revoke allowances. Do not send real funds.",
      ],
      [
        "Permission boundaries",
        "The testnet interface requests a public account. Network switching and network addition are separate actions. A transfer needs a distinct wallet confirmation. Never enter a seed phrase or private key.",
      ],
      [
        "Checking a payment",
        "QR codes and links are unsigned. Verify the full address with the recipient through a trusted channel. If you do not receive a transaction hash, check wallet activity before considering another transfer.",
      ],
      [
        "Known limits",
        "A successful receipt indicates inclusion in a block. It does not prove finality. The app has not undergone an independent security audit. Wallet providers make their own permission decisions.",
      ],
    ],
  },
  privacy: {
    title: "Privacy",
    lead: "Both modes remember your theme. The demo uses temporary sample records. A testnet session uses public blockchain data and local browser storage.",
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
        "Theme, contacts and local transaction records may persist in unencrypted browser storage. Clearing site data removes them from this browser. It cannot delete on-chain records.",
      ],
      [
        "Payment requests",
        "URLs contain an address and optionally an amount. Treat them as shareable information. The live QR scanner uses camera permission and processes frames locally.",
      ],
    ],
  },
  docs: {
    title: "Documentation",
    lead: "Try the complete payment flow in less than two minutes. No extension, test tokens or account required.",
    sections: [
      [
        "01  /  Simulate a payment",
        "Choose Explore demo and Fill sample. Review the amount, full destination and fee. Choose Simulate transfer to update the example balance and open the receipt.",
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
        "04  /  Interpret the evidence",
        "The demo simulates confirmations. The local integration test runs a separate EVM and checks balance changes. A real QMS Testnet transfer has not been verified.",
      ],
    ],
  },
  roadmap: {
    title: "90-day roadmap",
    lead: "Proposed milestones from the start of the builder program. These are targets, not reported user counts.",
    sections: [
      [
        "Days 01–30  /  Resolve wallet access",
        "Document the warning, request a classification review through official support and publish the response when appropriate. Repeat local regression checks. Keep evaluation wallet-free while the warning persists.",
      ],
      [
        "Days 31–60  /  Test with users",
        "Recruit ten volunteer testers for the demo. Measure completion of the payment and receipt tasks with consent. Target eight successful runs. After security clearance, verify three QMS Testnet transfers and compare public receipts with wallet results.",
      ],
      [
        "Days 61–90  /  Publish results",
        "Target two pilot integrations for payment requests. Publish anonymized findings, remaining issues and reproducible tests. If wallet review is still open, keep pilots in simulation and report the blocker.",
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
    <div className="app">
      <div className="wrap manual">
        <header>
          <a className="logo" aria-label="Qsendra" href="/">
            <Wordmark />
          </a>
          <a className="blue" href="/demo.html">
            Explore demo <ArrowRight />
          </a>
        </header>
        <main>
          <aside aria-label="Project pages">
            {Object.keys(guides).map((k) => (
              <a
                key={k}
                aria-current={k === section ? "page" : undefined}
                href={"/" + k}
              >
                {k === "github"
                  ? "GitHub"
                  : k === "docs"
                    ? "Documentation"
                    : k[0].toUpperCase() + k.slice(1)}
              </a>
            ))}
          </aside>
          <section>
            <small>QSENDRA / 1.4.4</small>
            <h1>{guide.title}</h1>
            <p>{guide.lead}</p>
            {section === "github" &&
              (repo && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(repo) ? (
                <a className="blue" href={repo}>
                  Open repository ↗
                </a>
              ) : (
                <strong>
                  Repository publication pending. The source archive is
                  available from the builder.
                </strong>
              ))}
            {guide.sections.map(([title, body]) => (
              <div key={title}>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
            ))}
            {section === "security" && (
              <a
                className="blue"
                href="https://support.metamask.io/"
                rel="noreferrer"
              >
                Official MetaMask support ↗
              </a>
            )}
          </section>
        </main>
        <footer>
          <span>Independent project · QMS Testnet</span>
          <a href="/">Back to Qsendra</a>
        </footer>
      </div>
    </div>
  );
}
