"use client";
import Language, { useLanguage } from "./Language";
import Wordmark from "./Wordmark";
export default function Missing() {
  const { tr } = useLanguage();
  return (
    <div className="app">
      <main className="wrap manual">
        <header>
          <a href="/" className="logo" aria-label="Qsendra">
            <Wordmark />
          </a>
          <Language />
        </header>
        <section>
          <strong>404</strong>
          <h1>{tr("Page not found")}</h1>
          <a className="blue" href="/">
            {tr("Home")} →
          </a>{" "}
          ·{" "}
          <a className="blue" href="/demo">
            {tr("Explore demo")} →
          </a>
        </section>
      </main>
    </div>
  );
}
