"use client";
import { codes, splitLocale, withLocale } from "./locales";
import {
  createContext,
  useContext,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import messages from "./messages.json";
const initial = createContext("");
export function InitialLanguage({
  code,
  children,
}: {
  code: string;
  children: React.ReactNode;
}) {
  return <initial.Provider value={code}>{children}</initial.Provider>;
}
function explicit() {
  return splitLocale(new URL(window.location.href).pathname).code;
}

const names = [
  "English",
  "Türkçe",
  "Español",
  "Português",
  "简体中文",
  "Bahasa Indonesia",
  "Русский",
];
const key = "qs-language";
const browser =
  typeof navigator === "undefined"
    ? "en"
    : navigator.language.toLowerCase().split("-")[0];
let fallback = codes.includes(browser) ? browser : "en";
function current() {
  try {
    if (explicit()) return explicit();
    const code = window.localStorage.getItem(key);
    return code && codes.includes(code) ? code : fallback;
  } catch {
    return fallback;
  }
}
function subscribe(update: () => void) {
  const sync = () => {
    document.documentElement.lang = current();
    update();
  };
  window.addEventListener("storage", sync);
  window.addEventListener("qs-lang", sync);
  window.addEventListener("pageshow", sync);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener("qs-lang", sync);
    window.removeEventListener("pageshow", sync);
  };
}
export function useLanguage() {
  const server = useContext(initial);
  const lang = useSyncExternalStore(subscribe, current, () => server || "en");
  const prefix = useSyncExternalStore(subscribe, explicit, () => server);
  const localPath = (path: string) => withLocale(path, prefix);
  const index = codes.indexOf(lang);
  function tr(text: string) {
    const k = text.trim().replace(/\s+/g, " ") as keyof typeof messages;
    return index && Object.hasOwn(messages, k)
      ? (messages[k][index - 1] ?? text)
      : text;
  }
  return { lang, index, tr, localPath };
}
export default function Language() {
  const { tr, lang, index } = useLanguage();
  const ref = useRef<HTMLDetailsElement>(null);
  function close() {
    const el = ref.current;
    if (el) {
      el.open = false;
      el.querySelector("summary")?.focus();
    }
  }
  useEffect(() => {
    document.documentElement.lang = lang;
    function outside(e: Event) {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [lang]);
  return (
    <details
      ref={ref}
      className="language"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          close();
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        e.currentTarget.open = true;
        const opts = Array.from(e.currentTarget.querySelectorAll("button"));
        const i = opts.indexOf(document.activeElement as HTMLButtonElement);
        opts[
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? opts.length - 1
              : i < 0
                ? index
                : (i + (e.key === "ArrowUp" ? -1 : 1) + opts.length) %
                  opts.length
        ].focus();
      }}
    >
      <summary aria-label={tr("Language") + " · " + names[index]}>
        {lang.toUpperCase()}
        <ChevronDown aria-hidden />
      </summary>
      <div role="group" aria-label={tr("Language")}>
        {codes.map((c, i) => (
          <button
            key={c}
            lang={c}
            aria-pressed={lang === c}
            onClick={() => {
              fallback = c;
              if (process.env.QSENDRA_DEMO!=="1"&&!window.location.search&&window.location.protocol!=="file:") {
                const u = new URL(window.location.href);
                u.pathname = withLocale(splitLocale(u.pathname).path, c);
                history.replaceState(
                  { qsParent: history.state?.qsParent },
                  "",
                  u.href,
                );
              }
              try {
                window.localStorage.setItem(key, c);
              } catch {}
              window.dispatchEvent(new Event("qs-lang"));
              close();
            }}
          >
            {names[i]}
            {lang === c && <Check aria-hidden />}
          </button>
        ))}
      </div>
    </details>
  );
}
