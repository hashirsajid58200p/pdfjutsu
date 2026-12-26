import React from "react";
import { Icon } from "@iconify/react";
import checkCircleIcon from "@iconify-icons/ph/check-circle";
import type { SeoPageConfig } from "../data/seoPages.js";

export interface SeoLandingPageProps {
  page: SeoPageConfig;
  onNavigate: (path: string) => void;
}

export const SeoLandingPage: React.FC<SeoLandingPageProps> = ({ page, onNavigate }) => {
  return (
    <article className="site-section" style={{ borderBottom: 0 }}>
      <div className="site-container" style={{ maxWidth: 820, display: "flex", flexDirection: "column", gap: 28 }}>
        <header style={{ borderBottom: "1px solid var(--border-hairline)", paddingBottom: 24 }}>
          <h1 className="site-h1" style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.65rem)" }}>
            {page.h1}
          </h1>
          <p className="site-lead">{page.lead}</p>
          <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
            <button
              type="button"
              className="pj-btn pj-btn-primary hero-btn"
              onClick={() => onNavigate("/app")}
            >
              Open Web Studio
            </button>
            <button
              type="button"
              className="pj-btn hero-btn"
              onClick={() => onNavigate("/download")}
            >
              Download App
            </button>
          </div>
        </header>

        {page.sections.map((sec) => (
          <section key={sec.heading} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="site-h2" style={{ fontSize: "1.35rem", marginBottom: 0 }}>
              {sec.heading}
            </h2>
            <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.65, fontSize: "0.98rem" }}>
              {sec.body}
            </p>
            {sec.bullets && (
              <ul style={{ margin: "6px 0 0", paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                {sec.bullets.map((b) => (
                  <li key={b} style={{ display: "flex", alignItems: "flex-start", gap: 8, color: "var(--text-primary)", fontSize: "0.93rem", lineHeight: 1.5 }}>
                    <Icon icon={checkCircleIcon} width={17} height={17} style={{ color: "var(--status-exact)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {page.faqs.length > 0 && (
          <section style={{ marginTop: 8 }}>
            <h2 className="site-h2" style={{ fontSize: "1.35rem" }}>
              Questions &amp; answers
            </h2>
            <div className="faq-list">
              {page.faqs.map((faq) => (
                <details key={faq.q} className="faq-item" open>
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
};
