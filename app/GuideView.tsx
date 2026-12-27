"use client";
import { useEffect } from "react";
import Language, { useLanguage } from "./Language";
import Wordmark from "./Wordmark";
import { ArrowRight } from "lucide-react";
import translations from "./guides.json";
export default function GuideView({
  section,
  english,
  repo,
  pages,
}: {
  section: string;
  english: { title: string; lead: string; sections: string[][] };
  repo: string;
  pages: string[];
}) {
  const { index, tr,localPath } = useLanguage();
  const lines = translations[section as keyof typeof translations].map(
    (r) => r[index - 1],
  );
  const guide = index
    ? {
        title: lines[0],
        lead: lines[1],
        sections: english.sections.map((_, i) =>
          lines.slice(i * 2 + 2, i * 2 + 4),
        ),
      }
    : english;
  useEffect(() => {
    document.title = guide.title + " · Qsendra";
  }, [guide.title]);
  return (
    <div className="app">
      <div className="wrap manual">
        <header>
          <a className="logo" aria-label="Qsendra" href={localPath("/")}>
            <Wordmark />
          </a>
          <Language />
          <a className="blue" href={section === "docs" ? localPath("/") : "/demo"}>
            {section === "docs" ? "QMS Testnet" : tr("Explore demo")}{" "}
            <ArrowRight />
          </a>
        </header>
        <main>
          <aside aria-label={tr("Project pages")}>
            {pages.map((k) => (
              <a
                key={k}
                aria-current={k === section ? "page" : undefined}
                href={localPath("/" + k)}
              >
                {tr(
                  k === "github"
                    ? "GitHub"
                    : k === "docs"
                      ? "Documentation"
                      : k[0].toUpperCase() + k.slice(1),
                )}
              </a>
            ))}
          </aside>
          <section
            className={
              section === "roadmap" || section === "docs"
                ? "roadmap"
                : undefined
            }
          >
            <small>QSENDRA / 2.0 Beta 7.2</small>
            <h1>{guide.title}</h1>
            <p>{guide.lead}</p>
            {section === "github" &&
              (repo && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(repo) ? (
                <a className="blue" href={repo}>
                  {tr("Open repository ↗")}
                </a>
              ) : (
                <strong>
                  Repository publication pending. The source archive is
                  available from the builder.
                </strong>
              ))}
            {["security", "privacy"].includes(section) && (
              <div>
                <h2>Qsendra Wallet</h2>
                <p>
                  {tr(
                    "Your encrypted wallet stays in this browser. Back it up before clearing site data. A passkey alone cannot restore it. The public QMS RPC receives addresses and signed transactions.",
                  )}
                </p>
              </div>
            )}
            {section === "about" && (
              <div id="contact">
                <h2>{tr("Contact")}</h2>
                <p>
                  {tr(
                    "Share feedback on GitHub or X. Report security issues privately.",
                  )}
                </p>
                <div className="reportLinks">
                  <a
                    className="blue"
                    href="https://github.com/fuatacarfa/qsendra/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub ↗
                  </a>
                  <a
                    className="blue"
                    href="https://x.com/0xFAlpha"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    X · @0xFAlpha ↗
                  </a>
                  <a className="blue" href={localPath("/security")+"#report"}>
                    {tr("Security")} →
                  </a>
                </div>
              </div>
            )}
            {section === "security" && (
              <div id="report">
                <h2>{tr("Report a vulnerability")}</h2>
                <p>
                  {tr(
                    "Report security issues privately on GitHub or by direct message on X. Never share passwords, keys or backups.",
                  )}
                </p>
                <div className="reportLinks">
                  <a
                    className="blue"
                    href="https://x.com/0xFAlpha"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    X · @0xFAlpha ↗
                  </a>
                  <a
                    className="blue"
                    href="https://github.com/fuatacarfa/qsendra/security/advisories/new"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub ↗
                  </a>
                </div>
              </div>
            )}
            {guide.sections.map(([title, body], i) => (
              <div key={title}>
                {(section === "roadmap" || section === "docs") && (
                  <b className="phase">0{i + 1}</b>
                )}
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
            ))}
          </section>
        </main>
        <footer>
          <span>{tr("Independent project · QMS Testnet")}</span>
          <a href={localPath("/")}>{tr("Back to Qsendra")}</a>
        </footer>
      </div>
    </div>
  );
}
