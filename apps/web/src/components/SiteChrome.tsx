import React, { useState } from "react";
import { Icon } from "@iconify/react/offline";
import chromeIcon from "@iconify-icons/fa6-brands/chrome";
import edgeIcon from "@iconify-icons/fa6-brands/edge";
import firefoxIcon from "@iconify-icons/fa6-brands/firefox-browser";
import githubIcon from "@iconify-icons/fa6-brands/github";
import chevronDownIcon from "@iconify-icons/lucide/chevron-down";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/animate-ui/components/radix/dropdown-menu";
import type { BrowserId } from "@/lib/os";
import { SITE } from "@/site";

export const wrap = "mx-auto w-full max-w-5xl px-5 sm:px-8";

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
  { path: "/edit-pdf-without-changing-font", label: "Edit PDF without changing font" },
  { path: "/why-does-the-font-change-when-i-edit-a-pdf", label: "Why PDF fonts change" },
  { path: "/edit-pdf-same-font", label: "Same-font PDF editor" },
  { path: "/edit-pdf-without-losing-formatting", label: "Keep PDF formatting" },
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
  const [guidesOpen, setGuidesOpen] = useState(false);

  const goPath = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper/92 backdrop-blur-md">
      <div className={`${wrap} flex h-14 items-center justify-between gap-4`}>
        <a
          href="/"
          onClick={(e) => goPath(e, "/")}
          className="inline-flex shrink-0 items-center gap-2 text-ink no-underline"
        >
          <img
            src="/brand/pdfjutsu-icon-light.svg"
            alt="PDFJutsu"
            width={24}
            height={24}
            className="size-6 rounded-[5px]"
          />
          <span className="text-[0.95rem] font-semibold tracking-tight text-ink">
            PDFJutsu
          </span>
        </a>

        <div className="flex items-center gap-5">
          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 text-sm text-graphite md:flex"
          >
            <a
              href="/download"
              onClick={(e) => goPath(e, "/download")}
              className={`transition-colors hover:text-ink ${
                currentPath === "/download" ? "font-medium text-ink" : ""
              }`}
            >
              Extension
            </a>

            <DropdownMenu open={guidesOpen} onOpenChange={setGuidesOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-ink ${
                    guidesOpen || GUIDE_ITEMS.some((g) => g.path === currentPath)
                      ? "font-medium text-ink"
                      : "text-graphite"
                  }`}
                >
                  <span>Guides</span>
                  <Icon
                    icon={chevronDownIcon}
                    className={`size-3.5 transition-transform duration-150 ${guidesOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-60">
                <DropdownMenuGroup className="flex flex-col gap-0.5">
                  {GUIDE_ITEMS.map((item) => (
                    <DropdownMenuItem
                      key={item.path}
                      onSelect={() => {
                        setGuidesOpen(false);
                        onNavigate(item.path);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={currentPath === item.path ? "font-medium text-ink" : ""}
                    >
                      <a href={item.path} onClick={(e) => e.preventDefault()} className="w-full truncate text-xs">
                        {item.label}
                      </a>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <a
              href="/privacy"
              onClick={(e) => goPath(e, "/privacy")}
              className={`transition-colors hover:text-ink ${
                currentPath === "/privacy" ? "font-medium text-ink" : ""
              }`}
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={SITE.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="grid size-8 place-items-center rounded-md text-graphite transition-colors hover:bg-desk hover:text-ink"
            >
              <Icon icon={githubIcon} className="size-4" aria-hidden="true" />
            </a>

            <a
              href="/app"
              onClick={(e) => goPath(e, "/app")}
              className="inline-flex h-8 items-center rounded-md bg-ink px-3.5 text-xs font-medium text-paper transition-colors hover:bg-hanko sm:text-sm"
            >
              Open Studio
            </a>
          </div>
        </div>
      </div>
    </header>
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

  return (
    <footer className="border-t border-rule bg-paper py-10 text-xs text-muted">
      <div className={`${wrap} flex flex-col justify-between gap-5 sm:flex-row sm:items-center`}>
        <div className="flex items-center gap-2 text-ink">
          <img
            src="/brand/pdfjutsu-icon-light.svg"
            alt=""
            width={18}
            height={18}
            className="size-4.5 rounded-[4px]"
          />
          <span className="font-semibold">PDFJutsu</span>
          <span className="text-muted">· MIT License</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-graphite">
          <a href="/app" onClick={(e) => goPath(e, "/app")} className="hover:text-ink">
            Studio
          </a>
          <a href="/download" onClick={(e) => goPath(e, "/download")} className="hover:text-ink">
            Extension
          </a>
          <a href="/privacy" onClick={(e) => goPath(e, "/privacy")} className="hover:text-ink">
            Privacy
          </a>
          <a
            href="/why-does-the-font-change-when-i-edit-a-pdf"
            onClick={(e) => goPath(e, "/why-does-the-font-change-when-i-edit-a-pdf")}
            className="hover:text-ink"
          >
            Why fonts change
          </a>
          <a
            href="/urdu-arabic-pdf-editor"
            onClick={(e) => goPath(e, "/urdu-arabic-pdf-editor")}
            className="hover:text-ink"
          >
            Urdu &amp; Arabic
          </a>
          <a
            href="/offline-pdf-editor"
            onClick={(e) => goPath(e, "/offline-pdf-editor")}
            className="hover:text-ink"
          >
            Offline
          </a>
          <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}

export interface SiteChromeProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const SiteChrome: React.FC<SiteChromeProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  return (
    <div className="pj-site flex flex-col">
      <SiteHeader currentPath={currentPath} onNavigate={onNavigate} />
      <main className="flex-1">{children}</main>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
