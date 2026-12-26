import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/offline";
import grokIcon from "@iconify-icons/bxl/grok";
import appleIcon from "@iconify-icons/fa6-brands/apple";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import githubIcon from "@iconify-icons/fa6-brands/github";
import linuxIcon from "@iconify-icons/fa6-brands/linux";
import windowsIcon from "@iconify-icons/fa6-brands/windows";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import bookOpenIcon from "@iconify-icons/lucide/book-open";
import chevronDownIcon from "@iconify-icons/lucide/chevron-down";
import downloadIcon from "@iconify-icons/lucide/download";
import claudeIcon from "@iconify-icons/simple-icons/claude";
import geminiIcon from "@iconify-icons/simple-icons/googlegemini";
import chatGptIcon from "@iconify-icons/simple-icons/openai";
import perplexityIcon from "@iconify-icons/simple-icons/perplexity";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/animate-ui/components/radix/dropdown-menu";
import type { PlatformId } from "@/lib/os";
import { SITE } from "@/site";

export const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";

const OS_ICONS = {
  macos: appleIcon,
  windows: windowsIcon,
  linux: linuxIcon,
} as const;

export function OSIcon({
  platform,
  className = "size-4",
}: {
  platform: PlatformId;
  className?: string;
}) {
  return <Icon icon={OS_ICONS[platform]} className={className} aria-hidden="true" />;
}

const GUIDE_ITEMS = [
  { path: "/edit-pdf-without-changing-font", label: "Edit PDF without changing font" },
  { path: "/why-does-the-font-change-when-i-edit-a-pdf", label: "Why PDF fonts change" },
  { path: "/edit-pdf-same-font", label: "Same-font PDF editor" },
  { path: "/edit-pdf-without-losing-formatting", label: "Keep PDF formatting intact" },
  { path: "/urdu-arabic-pdf-editor", label: "Urdu & Arabic RTL editor" },
  { path: "/offline-pdf-editor", label: "100% offline verification" },
] as const;

export function SiteHeader({
  currentPath,
  onNavigate,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const isHome = currentPath === "/";
  const [scrolled, setScrolled] = useState(false);
  const [guidesOpen, setGuidesOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goPath = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goHash = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    if (!isHome) {
      e.preventDefault();
      onNavigate("/");
      window.setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
        scrolled
          ? "border-white/[0.08] bg-ink/80 backdrop-blur-xl"
          : "border-transparent bg-transparent"
      }`}
    >
      <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
        <div className="flex items-center gap-7">
          <a
            href="/"
            onClick={(e) => goPath(e, "/")}
            className="inline-flex shrink-0 items-center gap-2.5 text-paper no-underline"
          >
            <img
              src="/brand/pdfjutsu-icon-dark.svg"
              alt="PDFJutsu"
              width={28}
              height={28}
              className="size-7 rounded-[7px]"
            />
            <span className="text-[1.05rem] font-bold tracking-tight text-paper">
              PDF<span className="text-vermilion">Jutsu</span>
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-sm font-medium text-paper/85 md:flex"
          >
            <a
              className="transition-colors hover:text-vermilion"
              href="/#studio"
              onClick={(e) => goHash(e, "#studio")}
            >
              Live studio
            </a>
            <a
              className="transition-colors hover:text-vermilion"
              href="/#how"
              onClick={(e) => goHash(e, "#how")}
            >
              How it works
            </a>
            <a
              className="transition-colors hover:text-vermilion"
              href="/#proof"
              onClick={(e) => goHash(e, "#proof")}
            >
              Proof &amp; privacy
            </a>
            <a
              className="transition-colors hover:text-vermilion"
              href="/#features"
              onClick={(e) => goHash(e, "#features")}
            >
              Features
            </a>

            {/* Animate UI Radix DropdownMenu for SEO Technical Guides */}
            <DropdownMenu open={guidesOpen} onOpenChange={setGuidesOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`inline-flex cursor-pointer items-center gap-1 transition-colors ${
                    guidesOpen || GUIDE_ITEMS.some((g) => g.path === currentPath)
                      ? "text-vermilion"
                      : "text-paper/85 hover:text-vermilion"
                  }`}
                >
                  <span>Guides</span>
                  <Icon
                    icon={chevronDownIcon}
                    className={`size-3.5 transition-transform duration-200 ${guidesOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={10} className="w-64">
                <DropdownMenuLabel className="flex items-center gap-2 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
                  <Icon icon={bookOpenIcon} className="size-3.5 text-vermilion" aria-hidden="true" />
                  <span>PDF Font &amp; Privacy Guides</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="mx-1 my-1 bg-white/10" />
                <DropdownMenuGroup className="flex flex-col gap-0.5">
                  {GUIDE_ITEMS.map((item) => {
                    const active = currentPath === item.path;
                    return (
                      <DropdownMenuItem
                        key={item.path}
                        onSelect={() => {
                          setGuidesOpen(false);
                          onNavigate(item.path);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={active ? "bg-vermilion/12 font-semibold text-vermilion" : "text-mist"}
                      >
                        <a
                          href={item.path}
                          onClick={(e) => e.preventDefault()}
                          className="w-full truncate text-xs"
                        >
                          {item.label}
                        </a>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <a
              className={`transition-colors hover:text-vermilion ${
                currentPath === "/download" ? "text-vermilion" : ""
              }`}
              href="/download"
              onClick={(e) => goPath(e, "/download")}
            >
              Download
            </a>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <a
            href={SITE.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="PDFJutsu on GitHub"
            className="grid size-9 place-items-center rounded-full border border-white/12 bg-white/[0.03] text-mist transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-paper"
          >
            <Icon icon={githubIcon} className="size-4" aria-hidden="true" />
          </a>

          <a
            href="/app"
            onClick={(e) => goPath(e, "/app")}
            className="inline-flex items-center gap-1.5 rounded-full bg-vermilion px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-paper sm:px-5 sm:py-2"
          >
            <span>Open Studio</span>
            <Icon icon={arrowUpRightIcon} className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}

function AskAiBar() {
  const encodedPrompt = encodeURIComponent(SITE.askAiPrompt);
  const providers = [
    { id: "chatgpt", label: "ChatGPT", href: `https://chatgpt.com/?q=${encodedPrompt}`, icon: chatGptIcon },
    { id: "claude", label: "Claude", href: `https://claude.ai/new?q=${encodedPrompt}`, icon: claudeIcon },
    { id: "perplexity", label: "Perplexity", href: `https://www.perplexity.ai/search?q=${encodedPrompt}`, icon: perplexityIcon },
    { id: "gemini", label: "Gemini", href: `https://gemini.google.com/app?q=${encodedPrompt}`, icon: geminiIcon },
    { id: "grok", label: "Grok", href: `https://grok.com/?q=${encodedPrompt}`, icon: grokIcon },
  ] as const;

  return (
    <div className="mt-12 border-t border-white/10 pt-8 text-sm">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 sm:gap-x-6 sm:gap-y-3">
        <span className="w-full text-slate sm:w-auto">Ask AI about PDFJutsu:</span>
        {providers.map((provider) => (
          <a
            key={provider.id}
            href={provider.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-mist transition-colors hover:text-vermilion"
          >
            <Icon icon={provider.icon} className="size-4 shrink-0" aria-hidden="true" />
            <span>{provider.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function SiteFooter({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const goPath = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goHash = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    if (window.location.pathname !== "/") {
      onNavigate("/");
      window.setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" }), 60);
    } else {
      document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <footer className="border-t border-white/10 bg-ink pt-20 text-mist sm:pt-24">
      <div className={wrap}>
        <div className="grid gap-10 sm:grid-cols-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-paper">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="/app" onClick={(e) => goPath(e, "/app")} className="hover:text-vermilion">
                  Offline Web Studio
                </a>
              </li>
              <li>
                <a href="/#how" onClick={(e) => goHash(e, "#how")} className="hover:text-vermilion">
                  How it works
                </a>
              </li>
              <li>
                <a href="/#proof" onClick={(e) => goHash(e, "#proof")} className="hover:text-vermilion">
                  Before / After Proof
                </a>
              </li>
              <li>
                <a href="/#features" onClick={(e) => goHash(e, "#features")} className="hover:text-vermilion">
                  Features
                </a>
              </li>
              <li>
                <a href="/privacy" onClick={(e) => goPath(e, "/privacy")} className="hover:text-vermilion">
                  Privacy Policy
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-paper">
              Downloads
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a
                  href="/download?os=macos"
                  onClick={(e) => goPath(e, "/download?os=macos")}
                  className="group inline-flex items-center gap-2 hover:text-vermilion"
                >
                  <OSIcon platform="macos" className="size-4 shrink-0 text-slate transition-colors group-hover:text-vermilion" />
                  <span>macOS (Apple Silicon &amp; Intel)</span>
                </a>
              </li>
              <li>
                <a
                  href="/download?os=windows"
                  onClick={(e) => goPath(e, "/download?os=windows")}
                  className="group inline-flex items-center gap-2 hover:text-vermilion"
                >
                  <OSIcon platform="windows" className="size-4 shrink-0 text-slate transition-colors group-hover:text-vermilion" />
                  <span>Windows (10 &amp; 11)</span>
                </a>
              </li>
              <li>
                <a
                  href="/download?os=linux"
                  onClick={(e) => goPath(e, "/download?os=linux")}
                  className="group inline-flex items-center gap-2 hover:text-vermilion"
                >
                  <OSIcon platform="linux" className="size-4 shrink-0 text-slate transition-colors group-hover:text-vermilion" />
                  <span>Linux (.deb &amp; AppImage)</span>
                </a>
              </li>
              <li>
                <a
                  href="/download?os=extension"
                  onClick={(e) => goPath(e, "/download?os=extension")}
                  className="group inline-flex items-center gap-2 hover:text-vermilion"
                >
                  <Icon icon={chromeIcon} className="size-4 shrink-0 text-slate transition-colors group-hover:text-vermilion" aria-hidden="true" />
                  <span>Chrome, Edge &amp; Firefox Extension</span>
                </a>
              </li>
              <li>
                <a
                  href="/download"
                  onClick={(e) => goPath(e, "/download")}
                  className="group inline-flex items-center gap-2 hover:text-vermilion"
                >
                  <Icon icon={downloadIcon} className="size-4 shrink-0 text-slate transition-colors group-hover:text-vermilion" aria-hidden="true" />
                  <span>All downloads</span>
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-paper">
              Guides &amp; Proof
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {GUIDE_ITEMS.map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => goPath(e, item.path)}
                    className="hover:text-vermilion"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <AskAiBar />

        {/* Oversized Editorial Wordmark */}
        <div
          aria-hidden="true"
          className="mt-14 select-none whitespace-nowrap text-center leading-[0.88] tracking-[-0.05em]"
          style={{ fontSize: "clamp(2.8rem, 13.5vw, 11rem)" }}
        >
          <span className="font-bold text-paper/[0.10]">PDF</span>
          <span className="bg-gradient-to-b from-vermilion/35 to-vermilion/10 bg-clip-text font-light text-transparent">
            Jutsu
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-6 text-xs text-slate">
          <div className="flex items-center gap-3">
            <img
              src="/brand/pdfjutsu-icon-dark.svg"
              alt=""
              width={20}
              height={20}
              className="size-5 rounded-[5px]"
            />
            <span>© {SITE.copyrightYear} {SITE.name} · MIT Licensed · 100% Offline</span>
          </div>
          <a
            href={SITE.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-slate transition-colors hover:text-paper"
          >
            <Icon icon={githubIcon} className="size-3.5" aria-hidden="true" />
            <span>Open Source on GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

export interface SiteChromeProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  showHeader?: boolean;
  children: React.ReactNode;
}

export const SiteChrome: React.FC<SiteChromeProps> = ({
  currentPath,
  onNavigate,
  showHeader = true,
  children,
}) => {
  return (
    <div className="pj-site flex flex-col">
      {showHeader && <SiteHeader currentPath={currentPath} onNavigate={onNavigate} />}
      <main className="flex-1">{children}</main>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
