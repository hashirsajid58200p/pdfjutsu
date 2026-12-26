import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import globeIcon from "@iconify-icons/ph/globe";
import checkCircleIcon from "@iconify-icons/ph/check-circle";
import appleIcon from "@iconify-icons/fa6-brands/apple";
import windowsIcon from "@iconify-icons/fa6-brands/windows";
import linuxIcon from "@iconify-icons/fa6-brands/linux";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import edgeIcon from "@iconify-icons/fa6-brands/edge";
import firefoxIcon from "@iconify-icons/fa6-brands/firefox-browser";
import githubIcon from "@iconify-icons/fa6-brands/github";

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

type PlatformTab = "macos" | "windows" | "linux" | "extension" | "web";

function detectInitialTab(): PlatformTab {
  if (typeof navigator === "undefined") return "windows";
  const ua = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "windows";
}

function detectBrowserName(): "Chrome" | "Edge" | "Firefox" {
  if (typeof navigator === "undefined") return "Chrome";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("edg/")) return "Edge";
  if (ua.includes("firefox")) return "Firefox";
  return "Chrome";
}

const TABS: Array<{ id: PlatformTab; label: string; icon: typeof appleIcon }> = [
  { id: "macos", label: "macOS", icon: appleIcon },
  { id: "windows", label: "Windows", icon: windowsIcon },
  { id: "linux", label: "Linux", icon: linuxIcon },
  { id: "extension", label: "Browser Extension", icon: chromeIcon },
  { id: "web", label: "Web Studio", icon: globeIcon },
];

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<PlatformTab>("windows");
  const [browserName, setBrowserName] = useState<"Chrome" | "Edge" | "Firefox">("Chrome");

  useEffect(() => {
    setActiveTab(detectInitialTab());
    setBrowserName(detectBrowserName());
  }, []);

  return (
    <section className="site-section" style={{ borderBottom: 0 }}>
      <div className="site-container" style={{ maxWidth: 880, display: "flex", flexDirection: "column", gap: 28 }}>
        <header style={{ textAlign: "center" }}>
          <h1 className="site-h1" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.75rem)" }}>
            Download PDFJutsu
          </h1>
          <p className="site-lead" style={{ margin: "10px auto 0" }}>
            Use the instant Web Studio now, or pick your desktop OS or browser.
          </p>
        </header>

        {/* Antigravity-Style OS / Platform Tab Bar */}
        <div className="dl-tabs" role="tablist" aria-label="Choose platform">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`dl-tab ${activeTab === t.id ? "is-active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon icon={t.icon} width={16} height={16} aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Active Platform Panel */}
        <div className="dl-panel">
          {activeTab === "web" && (
            <>
              <h2 className="site-h2" style={{ fontSize: "1.4rem" }}>Instant Offline Web Studio</h2>
              <p className="dl-copy">
                Zero install required. Open any PDF straight inside your browser tab — everything stays on your computer.
              </p>
              <div className="dl-actions">
                <button type="button" className="pj-btn pj-btn-primary hero-btn" onClick={() => onNavigate("/app")}>
                  <Icon icon={globeIcon} width={16} height={16} aria-hidden="true" />
                  Open Web Studio
                </button>
              </div>
            </>
          )}

          {activeTab === "macos" && (
            <>
              <h2 className="site-h2" style={{ fontSize: "1.4rem" }}>PDFJutsu for macOS</h2>
              <p className="dl-copy">
                Reads every font already installed on your Mac for exact same-font matching, opens PDFs directly from Finder, and saves safely offline.
              </p>
              <ul className="dl-checks">
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> macOS 11 Big Sur or newer (Apple Silicon &amp; Intel)</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Automatic local Mac font matching</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Version <span className="pj-mono">v0.1.0</span></li>
              </ul>
              <div className="dl-actions">
                <a
                  href="https://github.com/hashirsajid58200p/pdfjutsu/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="pj-btn pj-btn-primary hero-btn"
                  style={{ textDecoration: "none" }}
                >
                  <Icon icon={appleIcon} width={16} height={16} aria-hidden="true" />
                  Get macOS Installer (.dmg)
                </a>
                <button type="button" className="pj-btn hero-btn" onClick={() => onNavigate("/app")}>
                  Try Web Studio right now
                </button>
              </div>
            </>
          )}

          {activeTab === "windows" && (
            <>
              <h2 className="site-h2" style={{ fontSize: "1.4rem" }}>PDFJutsu for Windows</h2>
              <p className="dl-copy">
                Matches installed Windows system fonts automatically, integrates with right-click Open With, and saves crash-safe files locally.
              </p>
              <ul className="dl-checks">
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Windows 10 &amp; Windows 11 (64-bit)</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Automatic local Windows font matching</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Version <span className="pj-mono">v0.1.0</span></li>
              </ul>
              <div className="dl-actions">
                <a
                  href="https://github.com/hashirsajid58200p/pdfjutsu/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="pj-btn pj-btn-primary hero-btn"
                  style={{ textDecoration: "none" }}
                >
                  <Icon icon={windowsIcon} width={15} height={15} aria-hidden="true" />
                  Get Windows Installer (.exe)
                </a>
                <button type="button" className="pj-btn hero-btn" onClick={() => onNavigate("/app")}>
                  Try Web Studio right now
                </button>
              </div>
            </>
          )}

          {activeTab === "linux" && (
            <>
              <h2 className="site-h2" style={{ fontSize: "1.4rem" }}>PDFJutsu for Linux</h2>
              <p className="dl-copy">
                Native desktop app with full local Linux font discovery, PDF file association, and offline safe saving.
              </p>
              <ul className="dl-checks">
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Ubuntu / Debian (.deb) &amp; portable AppImage</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Works on Wayland and X11</li>
                <li><Icon icon={checkCircleIcon} width={16} height={16} /> Version <span className="pj-mono">v0.1.0</span></li>
              </ul>
              <div className="dl-actions">
                <a
                  href="https://github.com/hashirsajid58200p/pdfjutsu/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="pj-btn pj-btn-primary hero-btn"
                  style={{ textDecoration: "none" }}
                >
                  <Icon icon={linuxIcon} width={15} height={15} aria-hidden="true" />
                  Get Linux Package (.deb / AppImage)
                </a>
                <button type="button" className="pj-btn hero-btn" onClick={() => onNavigate("/app")}>
                  Try Web Studio right now
                </button>
              </div>
            </>
          )}

          {activeTab === "extension" && (
            <>
              <h2 className="site-h2" style={{ fontSize: "1.4rem" }}>PDFJutsu Browser Extension</h2>
              <p className="dl-copy">
                Right-click any PDF link or open local files directly inside a private full-tab offline editor in {browserName}, Chrome, Edge, or Firefox.
              </p>
              <div className="dl-actions">
                <a
                  href="https://github.com/hashirsajid58200p/pdfjutsu/releases"
                  target="_blank"
                  rel="noreferrer"
                  className="pj-btn pj-btn-primary hero-btn"
                  style={{ textDecoration: "none" }}
                >
                  <Icon
                    icon={browserName === "Firefox" ? firefoxIcon : browserName === "Edge" ? edgeIcon : chromeIcon}
                    width={16}
                    height={16}
                    aria-hidden="true"
                  />
                  Get for {browserName}
                </a>
                <a
                  href="https://github.com/hashirsajid58200p/pdfjutsu"
                  target="_blank"
                  rel="noreferrer"
                  className="pj-btn hero-btn"
                  style={{ textDecoration: "none" }}
                >
                  <Icon icon={githubIcon} width={16} height={16} aria-hidden="true" />
                  View Source
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
