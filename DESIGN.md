# PDFJutsu Design System (`DESIGN.md`)

> Single source of truth for **PDFJutsu** (`pdfjutsu.com`) across Web Studio, Marketing/SEO Website, Browser Extension, and Native Desktop App.
> Engineered under strict **Zero AI Slop** discipline — calm, tactile document-studio precision inspired by Swiss editorial typography, Japanese stationery craft (*Washi* paper + *Sumi* ink + *Hanko* vermilion seal), and high-craft native developer tools (Linear, Raycast, Zed, Ghostty, SOPRecorder, AdShinobi).

---

## 1. Visual Identity & Aesthetic Direction

- **Material Metaphor:** A quiet drafting table. The PDF document sheet itself is the hero — warm paper with crisp `1px` edge definition floating over matte neutral chrome that recedes while you type.
- **Signature Accent:** **Hanko Vermilion (`#D93829` light / `#F05242` dark)** used strictly with surgical restraint: primary action CTA, active text-edit caret/frame, and the before/after diff hairline.
- **Honest Font Semantics (Functional Color Only):**
  - **Tier 1 Exact Embedded Match:** Functional Jade (`#15803D` light / `#22C55E` dark) — *Original font kept intact.*
  - **Tier 2–4 Local / Metric-Matched Fallback:** Honest Ochre Amber (`#B45309` light / `#F59E0B` dark) — *Shows exact `Original -> Matched` font transparently.*
  - **Tier 5 User Font / Notice / Signed Warning:** Crisp Vermilion or Steel Info (`#0369A1` / `#38BDF8`).

### Hard Bans (Zero AI Slop)
- Zero purple, indigo, or cyan-to-magenta gradients anywhere.
- Zero `Inter` as display or default font.
- Zero floating ambient glow blobs, glassmorphism cards, or fake decorative telemetry numbers.
- Zero emoji UI icons (use sharp `1.5px` stroke Lucide/SVG icons exclusively).
- Zero decorative kickers/eyebrows above headlines or `→` arrows stuffed inside buttons.

---

## 2. Semantic Color System (Light & Dark Modes — Verified WCAG AA+)

PDFJutsu follows the OS scheme by default via `<meta name="color-scheme" content="light dark">` + CSS `color-scheme: light dark`, with a clean manual Light/Dark/System override reflected in `<meta name="color-scheme">` and `data-theme`.

| Token | Light (*Washi* Studio) | Dark (*Sumi* Studio) | Role & Verified Contrast |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F6F5F0` | `#0B0B0D` | Outer workspace / page ground |
| `--bg-surface` | `#FFFFFF` | `#121216` | Elevated panels, toolbar, sheets |
| `--bg-elevated` | `#EEECE5` | `#1A1A20` | Interactive controls, badges, table headers |
| `--bg-hover` | `#E5E2D9` | `#23232B` | Control hover fill |
| `--bg-desk` | `#E8E6DF` | `#070709` | Document canvas backdrop behind PDF pages |
| `--border-hairline` | `rgba(17, 17, 19, 0.10)` | `rgba(245, 244, 240, 0.10)` | 1px architectural dividers |
| `--border-strong` | `rgba(17, 17, 19, 0.20)` | `rgba(245, 244, 240, 0.20)` | Stage frames, secondary buttons |
| `--text-primary` | `#111113` | `#F5F4F0` | Headings & primary copy (`>17:1` contrast) |
| `--text-secondary` | `#46474F` | `#B0B0BA` | Body paragraphs (`>7.8:1` WCAG AAA) |
| `--text-muted` | `#64656F` | `#8C8C98` | Captions, metadata (`>5.4:1` WCAG AA+) |
| `--accent` | `#C83223` | `#E84A3A` | Primary CTA, active edit ring, diff handle |
| `--accent-hover` | `#AE281B` | `#F26355` | Hover fill for primary CTA |
| `--accent-on` | `#FFFFFF` | `#0B0B0D` | Text on `--accent` (`>=5.2:1` verified) |
| `--status-exact` | `#15803D` | `#22C55E` | Tier 1 exact embedded font badge |
| `--status-exact-bg` | `rgba(21, 128, 61, 0.10)` | `rgba(34, 197, 94, 0.14)` | Exact font badge surface |
| `--status-fallback` | `#B45309` | `#F59E0B` | Tier 2–4 honest metric-match warning |
| `--status-fallback-bg` | `rgba(180, 83, 9, 0.10)` | `rgba(245, 158, 11, 0.14)` | Fallback font badge surface |
| `--status-danger` | `#B91C1C` | `#F87171` | Signed-PDF overwrite risk / destructive action |

---

## 3. Typography

| Role | Family | Weights | Scale & Usage |
| :--- | :--- | :--- | :--- |
| **Display (`--font-display`)** | `Space Grotesk` | `500`, `600`, `700` | Tight display headings (`letter-spacing: -0.03em`, `line-height: 1.06`), sentence case |
| **UI & Body (`--font-sans`)** | `IBM Plex Sans` | `400`, `500`, `600` | Studio chrome & marketing prose (`15px–16px`, `line-height: 1.6`, max `65ch`) |
| **Metrics & Code (`--font-mono`)** | `JetBrains Mono` | `400`, `500`, `600` | Font names, pt sizes, zoom %, pixel-diff counters, keyboard shortcuts (`tabular-nums`) |
| **RTL Preview (`--font-rtl`)** | `Noto Naskh Arabic` | `400`, `600`, `700` | Urdu & Arabic UI previews and live RTL text editors (`dir="rtl"`) |

---

## 4. Layout & Responsive Grid

Every page and studio view is designed and tested across four breakpoints:
- **`375px` (Mobile Web):** Single-column marketing layout, `16px` gutters, `>=44px` touch targets, collapsible bottom/sheet inspector in Studio, zero horizontal page overflow.
- **`768px` (Tablet):** 2-column feature/comparison sections, slide-over page rail in Studio.
- **`1280px` (Laptop Studio):** Full 3-zone precision Studio (compact top toolbar + collapsible left thumbnail rail + centered document canvas + contextual floating font badge).
- **`1440px+` (Ultra-Wide):** Marketing content capped cleanly inside `1160px` container; Studio canvas scales zoom gracefully with centered sheet framing.

---

## 5. Studio UX Principles (Progressive Disclosure)

1. **Immediate Editing First:** Open/drop PDF → click any line → edit in place → Save → inspect **Before / After Split Diff**. Zero cluttered Ribbon tabs.
2. **Honest Font Badge:** Attached contextually beside the active text selection (`LiberationSans-Bold · Embedded ✓` or `HelveticaNeue → Liberation Sans · Metric-Safe + Upload .ttf`).
3. **Native Top-Layer Overlays:** Modal confirmations (Signed PDF Save-Copy warning, Command Palette `⌘K`) use native `<dialog>` with `showModal()`, `overscroll-behavior: contain`, and automatic `Esc` + focus return.
4. **Motion Restraint:** `150ms–220ms` `cubic-bezier(0.2, 0, 0, 1)` on interactive controls and before/after split handle only. All motion honors `@media (prefers-reduced-motion: reduce)`.
