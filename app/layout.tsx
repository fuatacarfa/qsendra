import { codes, withLocale, publicPaths } from "./locales";
import { InitialLanguage } from "./Language";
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
  const h = await headers();
  const code = h.get("x-qs-lang") || "";
  const path = h.get("x-qs-path") || "";
  const site = "https://qsendra.vercel.app";
  return (
    <html lang={code || "en"} suppressHydrationWarning>
      <head>
        {publicPaths.includes(path) && (
          <>
            <link rel="canonical" href={site + withLocale(path, code)} />
            <link rel="alternate" hrefLang="x-default" href={site + path} />
            {codes.map((c) => (
              <link
                key={c}
                rel="alternate"
                hrefLang={c}
                href={site + withLocale(path, c)}
              />
            ))}
          </>
        )}
        <script
          nonce={(await headers()).get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{ __html: themeInit + walletEntryInit }}
        />
      </head>
      <body>
        <InitialLanguage code={code}>{children}</InitialLanguage>
      </body>
    </html>
  );
}
