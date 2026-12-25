#!/usr/bin/env node
/**
 * 1-Command Brand Asset Sync Tool (Phases 1-10 Placeholder + Phase 11 Final Artwork Swap)
 *
 * Reads final 1024x1024 PNGs (if placed in `brand/icons/pdfjutsu-icon-dark-1024.png`
 * and `brand/icons/pdfjutsu-icon-light-1024.png`) OR synthesizes high-DPI raster icons
 * matching `brand/icons/pdfjutsu-icon-{dark,light}.svg`, then automatically writes:
 *   - apps/web/public/brand/* + favicon.png + og-image.png
 *   - apps/extension/public/icons/icon-{16,32,48,96,128}.png
 *   - apps/desktop/src-tauri/icons/{32x32,128x128,128x128@2x}.png, icon.ico, icon.icns
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PYTHON_SYNC_SCRIPT = `
import os, struct, sys
from PIL import Image, ImageDraw

root = sys.argv[1]
brand_icons = os.path.join(root, "brand", "icons")
dark_png_src = os.path.join(brand_icons, "pdfjutsu-icon-dark-1024.png")
light_png_src = os.path.join(brand_icons, "pdfjutsu-icon-light-1024.png")

def draw_placeholder_icon(dark=True, size=1024):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 512.0
    bg = (11, 11, 13, 255) if dark else (246, 245, 240, 255)
    sheet = (246, 245, 240, 255) if dark else (11, 11, 13, 255)
    fold = (213, 210, 200, 255) if dark else (50, 50, 58, 255)
    ink = (11, 11, 13, 255) if dark else (246, 245, 240, 255)
    ink_muted = (11, 11, 13, 110) if dark else (246, 245, 240, 115)
    vermilion = (217, 56, 41, 255)
    border = (246, 245, 240, 38) if dark else (11, 11, 13, 38)

    d.rounded_rectangle([24*s, 24*s, 488*s, 488*s], radius=108*s, fill=bg, outline=border, width=max(1, int(8*s)))
    # Folded document sheet
    d.polygon([(144*s, 108*s), (296*s, 108*s), (368*s, 180*s), (368*s, 404*s), (144*s, 404*s)], fill=sheet)
    d.polygon([(296*s, 108*s), (368*s, 180*s), (296*s, 180*s)], fill=fold)
    # Typographic baseline lines + Vermilion active edit line
    d.rounded_rectangle([180*s, 220*s, 292*s, 238*s], radius=4*s, fill=ink)
    d.rounded_rectangle([180*s, 262*s, 332*s, 280*s], radius=4*s, fill=vermilion)
    d.rounded_rectangle([180*s, 304*s, 312*s, 322*s], radius=4*s, fill=ink_muted)
    # Hanko Vermilion verification stamp
    d.rounded_rectangle([308*s, 328*s, 352*s, 372*s], radius=8*s, fill=vermilion)
    return img

dark_master = Image.open(dark_png_src).convert("RGBA") if os.path.exists(dark_png_src) else draw_placeholder_icon(True, 1024)
light_master = Image.open(light_png_src).convert("RGBA") if os.path.exists(light_png_src) else draw_placeholder_icon(False, 1024)

def save_resized(img, out_path, px):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.resize((px, px), Image.Resampling.LANCZOS).save(out_path, format="PNG")

# 1. Brand kit PNGs
save_resized(dark_master, os.path.join(brand_icons, "pdfjutsu-icon-dark-512.png"), 512)
save_resized(light_master, os.path.join(brand_icons, "pdfjutsu-icon-light-512.png"), 512)

# 2. Web app public/brand/
web_brand = os.path.join(root, "apps", "web", "public", "brand")
save_resized(dark_master, os.path.join(web_brand, "icon-dark.png"), 512)
save_resized(light_master, os.path.join(web_brand, "icon-light.png"), 512)
save_resized(dark_master, os.path.join(root, "apps", "web", "public", "favicon.png"), 64)

# 3. Browser Extension icons (16, 32, 48, 96, 128)
ext_icons = os.path.join(root, "apps", "extension", "public", "icons")
for sz in (16, 32, 48, 96, 128):
    save_resized(dark_master, os.path.join(ext_icons, f"icon-{sz}.png"), sz)

# 4. Desktop Tauri v2 icons (PNG + ICO + valid ICNS)
tauri_icons = os.path.join(root, "apps", "desktop", "src-tauri", "icons")
save_resized(dark_master, os.path.join(tauri_icons, "32x32.png"), 32)
save_resized(dark_master, os.path.join(tauri_icons, "128x128.png"), 128)
save_resized(dark_master, os.path.join(tauri_icons, "128x128@2x.png"), 256)
save_resized(dark_master, os.path.join(tauri_icons, "icon.png"), 512)

# Windows ICO (multi-size)
dark_master.save(
    os.path.join(tauri_icons, "icon.ico"),
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

# macOS ICNS container embedding PNG chunks (ic07=128, ic08=256, ic09=512, ic10=1024)
import io
icns_chunks = []
for tag, px in [(b"ic07", 128), (b"ic08", 256), (b"ic09", 512), (b"ic10", 1024)]:
    buf = io.BytesIO()
    dark_master.resize((px, px), Image.Resampling.LANCZOS).save(buf, format="PNG")
    data = buf.getvalue()
    icns_chunks.append(tag + struct.pack(">I", len(data) + 8) + data)
body = b"".join(icns_chunks)
with open(os.path.join(tauri_icons, "icon.icns"), "wb") as f:
    f.write(b"icns" + struct.pack(">I", len(body) + 8) + body)

print("Synced PNG, ICO, and ICNS brand assets cleanly.")
`;

// Also copy SVGs into apps/web/public/brand/
const webBrandDir = path.join(ROOT, "apps/web/public/brand");
fs.mkdirSync(webBrandDir, { recursive: true });
for (const dir of ["brand/icons", "brand/lockups"]) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const file of fs.readdirSync(fullDir)) {
    if (file.endsWith(".svg")) {
      fs.copyFileSync(path.join(fullDir, file), path.join(webBrandDir, file));
    }
  }
}

execFileSync("python3", ["-c", PYTHON_SYNC_SCRIPT, ROOT], { stdio: "inherit" });
