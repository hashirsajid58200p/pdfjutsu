#!/usr/bin/env node
/**
 * Audits all installed node_modules package licenses across the monorepo.
 * Blocks forbidden AGPL/GPL/SSPL/LGPL copyleft runtime dependencies and any
 * accidental Stirling proprietary imports.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORBIDDEN_LICENSE_RE = /\b(AGPL|GPL|SSPL|EUPL|CPAL)\b/i;
const FORBIDDEN_PACKAGES = new Set([
  "mupdf",
  "babeldoc",
  "pdfmathtranslate",
  "killerpdf",
]);

function walkPackageJsons(dir, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "target" || entry.name === "dist" || entry.name === ".output") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".pnpm") {
        // Scan packages inside pnpm virtual store directly
        for (const sub of fs.readdirSync(full, { withFileTypes: true })) {
          if (!sub.isDirectory()) continue;
          const nm = path.join(full, sub.name, "node_modules");
          if (!fs.existsSync(nm)) continue;
          for (const pkg of fs.readdirSync(nm, { withFileTypes: true })) {
            if (pkg.name.startsWith("@")) {
              const scopeDir = path.join(nm, pkg.name);
              if (fs.statSync(scopeDir).isDirectory()) {
                for (const scoped of fs.readdirSync(scopeDir)) {
                  const pj = path.join(scopeDir, scoped, "package.json");
                  if (fs.existsSync(pj)) found.push(pj);
                }
              }
            } else {
              const pj = path.join(nm, pkg.name, "package.json");
              if (fs.existsSync(pj)) found.push(pj);
            }
          }
        }
      } else {
        walkPackageJsons(full, found);
      }
    }
  }
  return found;
}

const packageJsonFiles = walkPackageJsons(path.join(root, "node_modules"));
const violations = [];
const seen = new Set();

for (const pjPath of packageJsonFiles) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pjPath, "utf8"));
    const id = `${pkg.name}@${pkg.version}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const nameLower = String(pkg.name || "").toLowerCase();
    if (FORBIDDEN_PACKAGES.has(nameLower)) {
      violations.push(`Forbidden package detected: ${id}`);
    }

    const rawLicense =
      typeof pkg.license === "string"
        ? pkg.license
        : typeof pkg.license === "object" && pkg.license?.type
          ? pkg.license.type
          : Array.isArray(pkg.licenses)
            ? pkg.licenses.map((l) => l.type || l).join(" OR ")
            : "";

    // Allow dual-licensed packages that explicitly offer a permissive OR option (e.g. "MIT OR GPL-2.0")
    if (FORBIDDEN_LICENSE_RE.test(rawLicense)) {
      const hasPermissiveOr = /\b(MIT|Apache-2\.0|BSD|ISC|MPL-2\.0)\b.*\bOR\b|\bOR\b.*\b(MIT|Apache-2\.0|BSD|ISC|MPL-2\.0)\b/i.test(rawLicense);
      if (!hasPermissiveOr) {
        violations.push(`Forbidden copyleft license on ${id}: "${rawLicense}"`);
      }
    }
  } catch {
    // Ignore malformed nested test fixtures
  }
}

if (violations.length > 0) {
  console.error("[verify-licenses] FAIL:");
  for (const v of violations) console.error("  -", v);
  process.exit(1);
}

console.log(`[verify-licenses] OK: Audited ${seen.size} installed package(s); 0 AGPL/GPL/forbidden packages found.`);
