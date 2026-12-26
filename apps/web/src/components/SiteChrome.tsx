import React, { useState } from "react";
import { Icon } from "@iconify/react/offline";
import grokIcon from "@iconify-icons/bxl/grok";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import edgeIcon from "@iconify-icons/fa6-brands/edge";
import firefoxIcon from "@iconify-icons/fa6-brands/firefox-browser";
import githubIcon from "@iconify-icons/fa6-brands/github";
import arrowUpRightIcon from "@iconify-icons/lucide/arrow-up-right";
import chevronDownIcon from "@iconify-icons/lucide/chevron-down";
import claudeIcon from "@iconify-icons/simple-icons/claude";
import geminiIcon from "@iconify-icons/simple-icons/googlegemini";
import chatGptIcon from "@iconify-icons/simple-icons/openai";
import perplexityIcon from "@iconify-icons/simple-icons/perplexity";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/animate-ui/components/radix/dropdown-menu";
import type { BrowserId } from "@/lib/os";
import { SITE } from "@/site";

export const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";

const BROWSER_ICONS = {
  chrome: chromeIcon,
  edge: edgeIcon,
  firefox: firefoxIcon,
} as const;

export function BrowserIcon({
  browser,
  className = "size-4",
}: {
  browser: BrowserId;
  className?: string;
}) {
  return <Icon icon={BROWSER_ICONS[browser]} className={className} aria-hidden="true" />;
}

const GUIDE_ITEMS = [
  { path: "/edit-pdf-without-changing-font", label: "Edit without changing font" },
  { path: "/why-does-the-font-change-when-i-edit-a-pdf", label: "Why PDF fonts change" },
  { path: "/edit-pdf-same-font", label: "Same-font PDF editor" },
  { path: "/edit-pdf-without-losing-formatting", label: "Keep formatting intact" },
  { path: "/urdu-arabic-pdf-editor", label: "Urdu & Arabic RTL" },
  { path: "/offline-pdf-editor", label: "Offline verification" },
] as const;

export function SiteHeader({
  currentPath,
  onNavigate,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const isHome = currentPath === "/";
  const [guidesOpen, setGuidesOpen] = useState(false);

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
    <div className="sticky top-0 z-40 px-4 pt-3.5 sm:px-6 sm:pt-4">
      <header className="mx-auto flex h-13 w-full max-w-5xl items-center justify-between gap-4 rounded-full border border-white/12 bg-[#0D0E12]/80 px-3.5 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:px-4">
        <a
          href="/"
          onClick={(e) => goPath(e, "/")}
          className="inline-flex shrink-0 items-center gap-2 pl-1 text-paper no-underline"
        >
          <img
            src="/brand/pdfjutsu-icon-dark.svg"
            alt="PDFJutsu"
            width={24}
            height={24}
            className="size-6 rounded-[6px]"
          />
          <span className="text-[0.95rem] font-bold tracking-tight text-paper">
            PDF<span className="text-vermilion">Jutsu</span>
          </span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 text-xs font-medium text-mist md:flex sm:text-[13px]"
        >
          <a className="transition-colors hover:text-paper" href="/#studio" onClick={(e) => goHash(e, "#studio")}>
            Studio
          </a>
          <a className="transition-colors hover:text-paper" href="/#proof" onClick={(e) => goHash(e, "#proof")}>
            Before / After
          </a>
          <a className="transition-colors hover:text-paper" href="/#features" onClick={(e) => goHash(e, "#features")}>
            Features
          </a>
          <a
            className={`transition-colors hover:text-paper ${currentPath === "/download" ? "text-vermilion" : ""}`}
            href="/download"
            onClick={(e) => goPath(e, "/download")}
          >
            Extension
          </a>
          <DropdownMenu open={guidesOpen} onOpenChange={setGuidesOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center gap-1 transition-colors ${
                  guidesOpen || GUIDE_ITEMS.some((g) => g.path === currentPath)
                    ? "text-vermilion"
                    : "text-mist hover:text-paper"
                }`}
              >
                <span>Guides</span>
                <Icon
                  icon={chevronDownIcon}
                  className={`size-3 transition-transform duration-200 ${guidesOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" sideOffset={12} className="w-56">
              <DropdownMenuGroup className="flex flex-col gap-0.5">
                {GUIDE_ITEMS.map((item) => (
                  <DropdownMenuItem
                    key={item.path}
                    onSelect={() => {
                      setGuidesOpen(false);
                      onNavigate(item.path);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={currentPath === item.path ? "bg-vermilion/12 font-semibold text-vermilion" : "text-mist"}
                  >
                    <a href={item.path} onClick={(e) => e.preventDefault()} className="w-full truncate text-xs">
                      {item.label}
                    </a>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <a
            href={SITE.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="PDFJutsu on GitHub"
            className="grid size-8 place-items-center rounded-full text-mist transition-colors hover:bg-white/[0.08] hover:text-paper"
          >
            <Icon icon={githubIcon} className="size-4" aria-hidden="true" />
          </a>

          <a
            href="/app"
            onClick={(e) => goPath(e, "/app")}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-vermilion px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-paper sm:px-4 sm:text-[13px]"
          >
            <span>Open Studio</span>
            <Icon icon={arrowUpRightIcon} className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>
    </div>
  );
}

export function SiteFooter({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const encodedPrompt = encodeURIComponent(SITE.askAiPrompt);
  const providers = [
    { id: "chatgpt", label: "ChatGPT", href: `https://chatgpt.com/?q=${encodedPrompt}`, icon: chatGptIcon },
    { id: "claude", label: "Claude", href: `https://claude.ai/new?q=${encodedPrompt}`, icon: claudeIcon },
    { id: "perplexity", label: "Perplexity", href: `https://www.perplexity.ai/search?q=${encodedPrompt}`, icon: perplexityIcon },
    { id: "gemini", label: "Gemini", href: `https://gemini.google.com/app?q=${encodedPrompt}`, icon: geminiIcon },
    { id: "grok", label: "Grok", href: `https://grok.com/?q=${encodedPrompt}`, icon: grokIcon },
  ] as const;

  const goPath = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="border-t border-white/10 bg-ink py-12 text-mist">
      <div className={`${wrap} space-y-7`}>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/pdfjutsu-icon-dark.svg"
              alt=""
              width={22}
              height={22}
              className="size-5.5 rounded-[5px]"
            />
            <span className="text-sm font-bold text-paper">PDFJutsu</span>
            <span className="text-xs text-slate">· Free, 100% offline PDF editor</span>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
            <a href="/app" onClick={(e) => goPath(e, "/app")} className="hover:text-vermilion">
              Web Studio
            </a>
            <a href="/download" onClick={(e) => goPath(e, "/download")} className="hover:text-vermilion">
              Extension
            </a>
            <a href="/privacy" onClick={(e) => goPath(e, "/privacy")} className="hover:text-vermilion">
              Privacy
            </a>
            <a
              href="/why-does-the-font-change-when-i-edit-a-pdf"
              onClick={(e) => goPath(e, "/why-does-the-font-change-when-i-edit-a-pdf")}
              className="hover:text-vermilion"
            >
              Why fonts change
            </a>
            <a
              href="/urdu-arabic-pdf-editor"
              onClick={(e) => goPath(e, "/urdu-arabic-pdf-editor")}
              className="hover:text-vermilion"
            >
              Urdu &amp; Arabic
            </a>
            <a
              href="/offline-pdf-editor"
              onClick={(e) => goPath(e, "/offline-pdf-editor")}
              className="hover:text-vermilion"
            >
              Offline proof
            </a>
            <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer" className="hover:text-vermilion">
              GitHub
            </a>
          </nav>
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-white/8 pt-6 text-xs text-slate sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>Ask AI:</span>
            {providers.map((p) => (
              <a
                key={p.id}
                href={p.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-mist/85 transition-colors hover:text-vermilion"
              >
                <Icon icon={p.icon} className="size-3.5" aria-hidden="true" />
                <span>{p.label}</span>
              </a>
            ))}
          </div>
          <span>© {SITE.copyrightYear} PDFJutsu · MIT</span>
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
