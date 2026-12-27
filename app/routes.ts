import { splitLocale, withLocale } from "./locales";
export const paths = {
  Overview: "/",
  Activity: "/activity",
  Contacts: "/contacts",
  Portfolio: "/portfolio",
  Invoices: "/invoices",
  Swap: "/swap",
  Liquidity: "/liquidity",
};
export type View = keyof typeof paths;
export const primary = [
  "Overview",
  "Activity",
  "Contacts",
  "Portfolio",
] as const;
export const isMarket = (v: View) => v === "Swap" || v === "Liquidity";
export function viewFor(path: string): View {
  return (
    (Object.keys(paths) as View[]).find((v) => paths[v] === path) ?? "Overview"
  );
}
export function currentView(simulation: boolean) {
  const u = new URL(window.location.href);
  return viewFor(
    simulation ? "/" + u.hash.slice(1) : splitLocale(u.pathname).path,
  );
}
export function navigate(view: View, simulation: boolean, replace = false) {
  const u = new URL(window.location.href);
  const from = currentView(simulation);
  if (view === from && !u.search) return;
  if (simulation) u.hash = paths[view].slice(1);
  else u.pathname = withLocale(paths[view], splitLocale(u.pathname).code);
  u.search = "";
  const state = isMarket(view)
    ? { qsParent: isMarket(from) ? history.state?.qsParent : from }
    : {};
  if (replace) history.replaceState(state, "", u.href);
  else history.pushState(state, "", u.href);
}
