import { publicPaths, splitLocale } from "./app/locales";
import { paths } from "./app/routes";
import { NextRequest, NextResponse } from "next/server";

export function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'none'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'nonce-" + nonce + "'" + (dev ? " 'unsafe-eval'" : ""),
    "connect-src 'self' https://rpc.testnet.qms.finance https://testnet.qmsscan.io" +
      (process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
        ? " wss://relay.walletconnect.org https://relay.walletconnect.org https://verify.walletconnect.org https://pulse.walletconnect.org"
        : "") +
      (dev ? " ws: wss:" : ""),
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const { code, path } = splitLocale(req.nextUrl.pathname);
  const known =
    publicPaths.includes(path) || Object.values(paths).includes(path);
  headers.set("x-qs-lang", known ? code : "");
  headers.set("x-qs-path", known ? path : "");
  const target = req.nextUrl.clone();
  if (code && known) target.pathname = path;
  const response =
    code && known
      ? NextResponse.rewrite(target, { request: { headers } })
      : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/((?!api/|_next/|qs-assets/|tokens/|demo$|demo.html$|simulation.html$|manifest.webmanifest$|favicon.ico$|icon.svg$|robots.txt$|sitemap.xml$|social.png$|.well-known/).*)",
  ],
};
