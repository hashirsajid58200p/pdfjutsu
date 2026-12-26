#!/usr/bin/env node
/**
 * 1-Command Brand Asset Sync Tool (PDFJutsu)
 *
 * Syncs brand icons (dark & light) and transparent mascots from `brand/` into:
 *   - brand/icons/pdfjutsu-icon-{dark,light}-512.png
 *   - apps/web/public/brand/* + favicon.png + apple-touch-icon.png + icon-{192,512}.png
 *   - apps/extension/public/icons/icon-{16,32,48,96,128}.png + apps/extension/public/brand/*
 *   - apps/desktop/public/brand/* + apps/desktop/src-tauri/icons/{32x32,128x128,128x128@2x}.png, icon.ico, icon.icns
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PYTHON_SYNC_SCRIPT = `
import io, os, shutil, struct, sys
from PIL import Image, ImageDraw

root = sys.argv[1]
brand_icons = os.path.join(root, "brand", "icons")
dark_png_src = os.path.join(brand_icons, "pdfjutsu-icon-dark-1024.png")
light_png_src = os.path.join(brand_icons, "pdfjutsu-icon-light-1024.png")

def draw_brand_icon(dark=True, size=2048):
    # Supersampled 2x draw then Lanczos-downsampled to 1024 for razor-sharp anti-aliasing
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 512.0
    bg = (11, 11, 13, 255) if dark else (246, 245, 240, 255)
    sheet = (246, 245, 240, 255) if dark else (11, 11, 13, 255)
    fold = (203, 199, 188, 255) if dark else (50, 51, 59, 255)
    vermilion = (232, 74, 58, 255) if dark else (200, 50, 35, 255)

    # Clean squircle, zero outer border ring
    d.rounded_rectangle([20*s, 20*s, 492*s, 492*s], radius=116*s, fill=bg)

    # Shape 1: Bold folded document silhouette with bottom-right diagonal notch
    d.rounded_rectangle([132*s, 80*s, 380*s, 384*s], radius=24*s, fill=sheet)
    # Cut out top-right fold triangle cleanly with bg, then paint fold flap
    d.polygon([(292*s, 76*s), (386*s, 76*s), (386*s, 170*s)], fill=bg)
    d.polygon([(292*s, 80*s), (380*s, 168*s), (292*s, 168*s)], fill=fold)
    # Cut clean diagonal channel separating the Hanko Vermilion precision wedge
    d.polygon([(236*s, 392*s), (386*s, 242*s), (386*s, 392*s)], fill=bg)

    # Shape 2: Bold Hanko Vermilion calligraphy-nib precision wedge
    wedge = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    wd = ImageDraw.Draw(wedge)
    wd.rounded_rectangle([226*s, 278*s, 380*s, 432*s], radius=36*s, fill=vermilion)
    # Mask to lower-right diagonal triangle
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    md.polygon([(384*s, 282*s), (384*s, 436*s), (230*s, 436*s)], fill=255)
    img.paste(wedge, (0, 0), mask)

    return img.resize((1024, 1024), Image.Resampling.LANCZOS)

dark_master = Image.open(dark_png_src).convert("RGBA") if os.path.exists(dark_png_src) else draw_brand_icon(True)
light_master = Image.open(light_png_src).convert("RGBA") if os.path.exists(light_png_src) else draw_brand_icon(False)

def save_resized(img, out_path, px):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.resize((px, px), Image.Resampling.LANCZOS).save(out_path, format="PNG")

# 1. Brand kit PNGs
save_resized(dark_master, os.path.join(brand_icons, "pdfjutsu-icon-dark-512.png"), 512)
save_resized(light_master, os.path.join(brand_icons, "pdfjutsu-icon-light-512.png"), 512)

# 2. Web app public/brand/ + favicons
web_pub = os.path.join(root, "apps", "web", "public")
web_brand = os.path.join(web_pub, "brand")
save_resized(dark_master, os.path.join(web_brand, "icon-dark.png"), 512)
save_resized(light_master, os.path.join(web_brand, "icon-light.png"), 512)
save_resized(dark_master, os.path.join(web_pub, "favicon.png"), 64)
save_resized(dark_master, os.path.join(web_pub, "apple-touch-icon.png"), 180)
save_resized(dark_master, os.path.join(web_pub, "icon-192.png"), 192)
save_resized(dark_master, os.path.join(web_pub, "icon-512.png"), 512)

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

dark_master.save(
    os.path.join(tauri_icons, "icon.ico"),
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

icns_chunks = []
for tag, px in [(b"ic07", 128), (b"ic08", 256), (b"ic09", 512), (b"ic10", 1024)]:
    buf = io.BytesIO()
    dark_master.resize((px, px), Image.Resampling.LANCZOS).save(buf, format="PNG")
    data = buf.getvalue()
    icns_chunks.append(tag + struct.pack(">I", len(data) + 8) + data)
body = b"".join(icns_chunks)
with open(os.path.join(tauri_icons, "icon.icns"), "wb") as f:
    f.write(b"icns" + struct.pack(">I", len(body) + 8) + body)

# 5. Sync transparent mascots into Web, Extension, and Desktop public/brand/
mascots_dir = os.path.join(root, "brand", "mascots")
targets = [
    web_brand,
    os.path.join(root, "apps", "extension", "public", "brand"),
    os.path.join(root, "apps", "desktop", "public", "brand"),
]
if os.path.isdir(mascots_dir):
    for fn in os.listdir(mascots_dir):
        if fn.endswith(".png"):
            for t in targets:
                os.makedirs(t, exist_ok=True)
                shutil.copy2(os.path.join(mascots_dir, fn), os.path.join(t, fn))

print("Synced brand icons (PNG/ICO/ICNS) and transparent mascots across web, extension, and desktop.")
`;

const webBrandDir = path.join(ROOT, "apps/web/public/brand");
const extBrandDir = path.join(ROOT, "apps/extension/public/brand");
const deskBrandDir = path.join(ROOT, "apps/desktop/public/brand");
for (const d of [webBrandDir, extBrandDir, deskBrandDir]) {
  fs.mkdirSync(d, { recursive: true });
}
for (const dir of ["brand/icons", "brand/lockups"]) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const file of fs.readdirSync(fullDir)) {
    if (file.endsWith(".svg")) {
      for (const dest of [webBrandDir, extBrandDir, deskBrandDir]) {
        fs.copyFileSync(path.join(fullDir, file), path.join(dest, file));
      }
    }
  }
}

execFileSync("python3", ["-c", PYTHON_SYNC_SCRIPT, ROOT], { stdio: "inherit" });
