import { UniversalProvider } from "@walletconnect/universal-provider";
import { rpc, type Injected } from "./payments";
const network = "eip155:19480";
let provider: ReturnType<typeof UniversalProvider.init> | undefined;
export async function pair(
  projectId: string,
  display: (uri: string) => void,
  signal: AbortSignal,
): Promise<Injected & { end: () => void }> {
  provider ??= UniversalProvider.init({
    projectId,
    metadata: {
      name: "Qsendra",
      description: "QMS Testnet",
      url: location.origin,
      icons: [location.origin + "/icon.svg"],
    },
  }).catch((e) => {
    provider = undefined;
    throw e;
  });
  const wc = await provider;
  if (signal.aborted) throw Error("Request cancelled.");
  const abort = () => wc.abortPairingAttempt();
  signal.addEventListener("abort", abort);
  wc.on("display_uri", display);
  try {
    const session =
      wc.session ??
      (await wc.connect({
        namespaces: {
          eip155: {
            chains: [network],
            methods: ["eth_sendTransaction"],
            events: ["chainChanged", "accountsChanged"],
            rpcMap: { 19480: rpc },
          },
        },
      }));
    if (
      signal.aborted ||
      !session?.namespaces.eip155?.accounts.some((a) =>
        a.startsWith(network + ":"),
      )
    ) {
      if (wc.session) await wc.disconnect();
      throw Error("QMS Testnet only");
    }
    wc.setDefaultChain(network, rpc);
    return {
      request: ({ method, params }) =>
        wc.request(
          {
            method: method === "eth_requestAccounts" ? "eth_accounts" : method,
            params,
          },
          network,
        ),
      on: wc.on.bind(wc),
      removeListener: wc.removeListener.bind(wc),
      end: () => {
        void wc.disconnect().catch(() => {});
      },
    };
  } finally {
    signal.removeEventListener("abort", abort);
    wc.removeListener("display_uri", display);
  }
}
