import { Icon } from "@iconify/react/offline";
import arrowRightIcon from "@iconify-icons/lucide/arrow-right";
import bookOpenIcon from "@iconify-icons/lucide/book-open";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { wrap } from "@/components/SiteChrome";

const FEATURED_GUIDES = [
  {
    path: "/why-does-the-font-change-when-i-edit-a-pdf",
    tag: "Technical Deep Dive",
    title: "Why does the font change when you edit a PDF?",
    excerpt:
      "Embedded font subsetting, missing ToUnicode CMaps, and sandboxed web editors explained — and how PDFJutsu fixes all three.",
  },
  {
    path: "/edit-pdf-without-changing-font",
    tag: "Typography",
    title: "Honest PDF font checks & fallback reporting",
    excerpt:
      "How PDFJutsu inspects embedded glyph subsets, verifies shaped glyphs before applying, and discloses every fallback transparently.",
  },
  {
    path: "/urdu-arabic-pdf-editor",
    tag: "Roadmap · Phases 2–4",
    title: "Urdu, Arabic & complex-script engineering status",
    excerpt:
      "Why Urdu (Naskh & Nastaliq), Arabic, Hindi, and Chinese editing are disabled today while we build verified line grouping and CID glyph writing.",
  },
] as const;

export default function GuidesPreview({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const go = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section id="guides" className={`${wrap} py-24 sm:py-32`}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-vermilion">Technical guides</p>
          <h2 className="mt-2 text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            How PDF fonts actually work.
          </h2>
        </div>
        <a
          href="/offline-pdf-editor"
          onClick={(e) => go(e, "/offline-pdf-editor")}
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-vermilion hover:underline"
        >
          <span>Verify 100% offline privacy</span>
          <Icon icon={arrowRightIcon} className="size-4" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {FEATURED_GUIDES.map((guide) => (
          <SpotlightCard
            key={guide.path}
            spotlightColor="#FF5A4A"
            intensity={0.12}
            borderGlow={0.35}
            className="flex flex-col rounded-2xl border border-white/10 !bg-[#121216] !p-6 transition-colors hover:border-white/25"
          >
            <div className="flex items-center gap-2 text-xs text-slate">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 font-medium text-vermilion">
                <Icon icon={bookOpenIcon} className="size-3" aria-hidden="true" />
                {guide.tag}
              </span>
            </div>
            <h3 className="mt-4 text-lg font-semibold leading-snug tracking-tight text-paper">
              <a
                href={guide.path}
                onClick={(e) => go(e, guide.path)}
                className="transition-colors hover:text-vermilion"
              >
                {guide.title}
              </a>
            </h3>
            <p className="mt-2.5 flex-1 text-sm leading-6 text-mist/80">{guide.excerpt}</p>
            <a
              href={guide.path}
              onClick={(e) => go(e, guide.path)}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-paper transition-colors hover:text-vermilion"
            >
              <span>Read guide</span>
              <Icon icon={arrowRightIcon} className="size-4" aria-hidden="true" />
            </a>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}
