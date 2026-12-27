import { headers } from "next/headers";
import { codes } from "../locales";
import messages from "../messages.json";
export async function generateMetadata() {
  const i = codes.indexOf((await headers()).get("x-qs-lang") || "en") - 1;
  const key = "Wallet activity and Qwap pool statistics on QMS Testnet.";
  const title = (messages.Analytics[i] || "Analytics") + " · Qsendra";
  const description = messages[key][i] || key;
  return {
    title,
    description,
    openGraph: { title, description, images: ["/social.png"] },
  };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
