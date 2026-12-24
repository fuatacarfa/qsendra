import { headers } from "next/headers";
import { themeInit, walletEntryInit } from "./theme";
export const dynamic = "force-dynamic";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  title: "Qsendra · QMS Testnet",
  description: "Send tQMS, swap tokens and manage liquidity on QMS Testnet.",
  metadataBase: new URL("https://qsendra.vercel.app"),
  openGraph: { title: "Qsendra · QMS Testnet", images: ["/social.png"] },
  twitter: { card: "summary_large_image", images: ["/social.png"] },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={(await headers()).get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{ __html: themeInit + walletEntryInit }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
