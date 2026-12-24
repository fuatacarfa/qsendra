import { headers } from "next/headers";
import { themeInit, walletEntryInit } from "./theme";
export const dynamic = "force-dynamic";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  manifest:"/manifest.webmanifest",
  title: "Qsendra · QMS Testnet",
  description: "Send and request test QMS",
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
