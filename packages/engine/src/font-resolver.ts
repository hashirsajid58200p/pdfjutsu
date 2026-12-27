import {
  type FallbackFontKey,
  type FontAdapter,
  type FontBinaryRecord,
  type FontMatchReport,
  type FontTier,
  type FontTierLabel,
  type StorageAdapter,
  normalizeFontFamily,
  resolveMetricCompatibleEntry,
} from "@pdfjutsu/shared";

const TIER_LABELS: Record<FontTier, FontTierLabel> = {
  1: "Embedded Original",
  2: "Local OS Font",
  3: "Cached Open Font",
  4: "Metric-Matched Free Font",
  5: "User Uploaded Font",
};

const CMAP_CACHE = new WeakMap<Uint8Array, Set<number> | null>();

/**
 * Pure-Uint8Array OpenType/TrueType `cmap` table parser (Format 4 + Format 12).
 * Zero Node dependencies — runs identically inside Web Workers, Extensions, Tauri, and Vitest.
 * Extracts the exact set of Unicode codepoints supported by an embedded or external TTF/OTF.
 */
export function extractSupportedCodePoints(fontBytes: Uint8Array): Set<number> | null {
  if (CMAP_CACHE.has(fontBytes)) {
    return CMAP_CACHE.get(fontBytes) ?? null;
  }
  if (fontBytes.byteLength < 12) {
    CMAP_CACHE.set(fontBytes, null);
    return null;
  }
  const view = new DataView(fontBytes.buffer, fontBytes.byteOffset, fontBytes.byteLength);
  const sfnt = view.getUint32(0, false);
  // TrueType (0x00010000 / 'true') or OpenType CFF ('OTTO')
  if (sfnt !== 0x00010000 && sfnt !== 0x4f54544f && sfnt !== 0x74727565) {
    CMAP_CACHE.set(fontBytes, null);
    return null;
  }

  const numTables = view.getUint16(4, false);
  let cmapOffset = 0;
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    if (rec + 16 > fontBytes.byteLength) break;
    const tag = String.fromCharCode(
      fontBytes[rec]!,
      fontBytes[rec + 1]!,
      fontBytes[rec + 2]!,
      fontBytes[rec + 3]!,
    );
    if (tag === "cmap") {
      cmapOffset = view.getUint32(rec + 8, false);
      break;
    }
  }
  if (!cmapOffset || cmapOffset + 4 > fontBytes.byteLength) {
    CMAP_CACHE.set(fontBytes, null);
    return null;
  }

  const numSubtables = view.getUint16(cmapOffset + 2, false);
  const supported = new Set<number>();

  for (let i = 0; i < numSubtables; i++) {
    const subRec = cmapOffset + 4 + i * 8;
    if (subRec + 8 > fontBytes.byteLength) break;
    const platformId = view.getUint16(subRec, false);
    const encodingId = view.getUint16(subRec + 2, false);
    const relOffset = view.getUint32(subRec + 4, false);
    const subStart = cmapOffset + relOffset;
    if (subStart + 4 > fontBytes.byteLength) continue;

    // Only Unicode (0) or Windows Unicode BMP/Full (3, 1 or 3, 10)
    const isUnicode =
      platformId === 0 || (platformId === 3 && (encodingId === 1 || encodingId === 10));
    if (!isUnicode) continue;

    const format = view.getUint16(subStart, false);
    if (format === 4 && subStart + 14 <= fontBytes.byteLength) {
      const segCountX2 = view.getUint16(subStart + 6, false);
      const segCount = segCountX2 >>> 1;
      const endCodesStart = subStart + 14;
      const startCodesStart = endCodesStart + segCountX2 + 2;
      const idDeltaStart = startCodesStart + segCountX2;
      const idRangeOffsetStart = idDeltaStart + segCountX2;
      if (idRangeOffsetStart + segCountX2 > fontBytes.byteLength) continue;

      for (let s = 0; s < segCount; s++) {
        const endCode = view.getUint16(endCodesStart + s * 2, false);
        const startCode = view.getUint16(startCodesStart + s * 2, false);
        if (startCode === 0xffff) break;
        const idDelta = view.getInt16(idDeltaStart + s * 2, false);
        const idRangeOffsetPos = idRangeOffsetStart + s * 2;
        const idRangeOffset = view.getUint16(idRangeOffsetPos, false);

        for (let cp = startCode; cp <= endCode; cp++) {
          let gid = 0;
          if (idRangeOffset === 0) {
            gid = (cp + idDelta) & 0xffff;
          } else {
            const glyphIdxOffset = idRangeOffsetPos + idRangeOffset + (cp - startCode) * 2;
            if (glyphIdxOffset + 2 <= fontBytes.byteLength) {
              const raw = view.getUint16(glyphIdxOffset, false);
              if (raw !== 0) gid = (raw + idDelta) & 0xffff;
            }
          }
          if (gid !== 0) supported.add(cp);
        }
      }
    } else if (format === 12 && subStart + 16 <= fontBytes.byteLength) {
      const numGroups = view.getUint32(subStart + 12, false);
      for (let g = 0; g < numGroups; g++) {
        const gOff = subStart + 16 + g * 12;
        if (gOff + 12 > fontBytes.byteLength) break;
        const startChar = view.getUint32(gOff, false);
        const endChar = view.getUint32(gOff + 4, false);
        const startGlyph = view.getUint32(gOff + 8, false);
        // Guard pathological ranges
        const cappedEnd = Math.min(endChar, startChar + 65536);
        for (let cp = startChar; cp <= cappedEnd; cp++) {
          if (startGlyph + (cp - startChar) !== 0) supported.add(cp);
        }
      }
    }
  }

  const result = supported.size > 0 ? supported : null;
  CMAP_CACHE.set(fontBytes, result);
  return result;
}

export function findMissingCharsInFont(text: string, fontBytes: Uint8Array | null): string[] {
  if (!fontBytes || fontBytes.byteLength === 0) {
    return Array.from(new Set(Array.from(text).filter((c) => !/\s/.test(c))));
  }
  const supported = extractSupportedCodePoints(fontBytes);
  if (!supported) {
    // Non-TTF/OTF embedded stream (e.g. Type1/CFF raw); caller falls back to PDFium width probe
    return [];
  }
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const ch of Array.from(text)) {
    if (ch === "\n" || ch === "\r" || ch === "\t") continue;
    const cp = ch.codePointAt(0)!;
    if (!supported.has(cp) && !seen.has(ch)) {
      seen.add(ch);
      missing.push(ch);
    }
  }
  return missing;
}

export interface FontResolutionInput {
  originalFontName: string;
  originalFamily: string;
  weight: number;
  isItalic: boolean;
  isEmbedded: boolean;
  isSubset: boolean;
  embeddedFontBytes: Uint8Array | null;
  /** Optional fallback probe from PDFium FPDFFont_GetGlyphWidth when embedded bytes aren't raw TTF */
  pdfiumGlyphMissing?: string[];
  newText: string;
  isRtl: boolean;
  preferUrdu: boolean;
  preferredUserFontName?: string;
  preferredFallbackKey?: FallbackFontKey;
  forceBold?: boolean;
  forceItalic?: boolean;
}

export interface FontResolutionResult {
  report: FontMatchReport;
  /** Null when Tier 1 in-place embedded edit is safe; non-null TTF/OTF bytes for Tier 2-5 */
  replacementFontBytes: Uint8Array | null;
}

export class HonestFontResolver {
  private readonly userFonts = new Map<string, FontBinaryRecord>();
  private readonly fallbackFonts = new Map<string, FontBinaryRecord>();
  private fontAdapter?: FontAdapter;
  private storageAdapter?: StorageAdapter;

  setAdapters(adapters: { fontAdapter?: FontAdapter; storageAdapter?: StorageAdapter }): void {
    this.fontAdapter = adapters.fontAdapter;
    this.storageAdapter = adapters.storageAdapter;
  }

  registerUserFont(record: Omit<FontBinaryRecord, "tier">): void {
    this.userFonts.set(record.name.toLowerCase(), { ...record, tier: 5 });
  }

  registerFallbackFont(key: string, record: Omit<FontBinaryRecord, "tier">): void {
    this.fallbackFonts.set(key.toLowerCase(), { ...record, tier: 4 });
  }

  listUserFonts(): Array<{ name: string; family: string; weight: number; italic: boolean }> {
    return Array.from(this.userFonts.values()).map(({ name, family, weight, italic }) => ({
      name,
      family,
      weight,
      italic,
    }));
  }

  listFallbackFonts(): Array<{ key: string; name: string; family: string; weight: number; italic: boolean }> {
    return Array.from(this.fallbackFonts.entries()).map(([key, { name, family, weight, italic }]) => ({
      key,
      name,
      family,
      weight,
      italic,
    }));
  }

  async resolve(input: FontResolutionInput): Promise<FontResolutionResult> {
    const normalizedFamily = normalizeFontFamily(input.originalFontName || input.originalFamily);
    const originalIsBold = input.weight >= 600 || /bold|black|heavy/i.test(input.originalFontName);
    const wantBold = input.forceBold ?? originalIsBold;
    const wantItalic = input.forceItalic ?? input.isItalic;
    const isBold = wantBold;
    const requiredChars = Array.from(new Set(Array.from(input.newText).filter((c) => !/\s/.test(c))));

    // Explicit Tier 5 user override when user selected an uploaded font
    if (input.preferredUserFontName) {
      const explicit = this.userFonts.get(input.preferredUserFontName.toLowerCase());
      if (explicit) {
        return {
          replacementFontBytes: explicit.bytes,
          report: {
            originalFontName: input.originalFontName,
            originalNormalizedFamily: normalizedFamily,
            resolvedFontName: explicit.name,
            tier: 5,
            tierLabel: TIER_LABELS[5],
            isExactMatch: false,
            wasSubsetMiss: false,
            missingChars: [],
          },
        };
      }
    }

    // Explicit Tier 4 bundled fallback font override chosen by user
    if (input.preferredFallbackKey) {
      let resolvedKey: FallbackFontKey = input.preferredFallbackKey;
      if (resolvedKey === "sans" && wantBold) resolvedKey = "sans-bold";
      else if (resolvedKey === "sans-bold" && !wantBold) resolvedKey = "sans";
      else if (resolvedKey === "serif" && wantBold) resolvedKey = "serif-bold";
      else if (resolvedKey === "serif-bold" && !wantBold) resolvedKey = "serif";

      const chosen =
        this.fallbackFonts.get(resolvedKey) ??
        this.fallbackFonts.get(input.preferredFallbackKey);
      if (chosen) {
        return {
          replacementFontBytes: chosen.bytes,
          report: {
            originalFontName: input.originalFontName,
            originalNormalizedFamily: normalizedFamily,
            resolvedFontName: chosen.name,
            tier: 4,
            tierLabel: TIER_LABELS[4],
            isExactMatch: false,
            wasSubsetMiss: false,
            missingChars: [],
          },
        };
      }
    }

    // Check Tier 1: Embedded PDF font glyph coverage
    let missingChars: string[] = [];
    if (input.isEmbedded) {
      const cmap = input.embeddedFontBytes ? extractSupportedCodePoints(input.embeddedFontBytes) : null;
      if (cmap) {
        missingChars = findMissingCharsInFont(input.newText, input.embeddedFontBytes);
      } else if (input.pdfiumGlyphMissing) {
        missingChars = input.pdfiumGlyphMissing;
      }
    } else {
      missingChars = Array.from(new Set(Array.from(input.newText).filter((c) => !/\s/.test(c))));
    }

    const styleChanged =
      (input.forceBold !== undefined && input.forceBold !== originalIsBold) ||
      (input.forceItalic !== undefined && input.forceItalic !== input.isItalic);

    // When user explicitly toggles bold or italic, try matching a real variant font first
    if (styleChanged && !input.isRtl) {
      for (const uf of this.userFonts.values()) {
        const ufBold = uf.weight >= 600 || /bold|black|heavy/i.test(uf.name);
        const familyMatches =
          uf.family.toLowerCase() === normalizedFamily.toLowerCase() ||
          uf.name.toLowerCase().includes(normalizedFamily.toLowerCase());
        if (
          familyMatches &&
          ufBold === wantBold &&
          uf.italic === wantItalic &&
          findMissingCharsInFont(input.newText, uf.bytes).length === 0
        ) {
          return {
            replacementFontBytes: uf.bytes,
            report: {
              originalFontName: input.originalFontName,
              originalNormalizedFamily: normalizedFamily,
              resolvedFontName: uf.name,
              tier: 5,
              tierLabel: TIER_LABELS[5],
              isExactMatch: true,
              wasSubsetMiss: false,
              missingChars: [],
            },
          };
        }
      }

      if (this.fontAdapter) {
        try {
          const local = await this.fontAdapter.findLocalFont({
            baseName: input.originalFontName,
            family: normalizedFamily,
            weight: wantBold ? 700 : 400,
            italic: wantItalic,
            requiredChars,
          });
          if (local && findMissingCharsInFont(input.newText, local.bytes).length === 0) {
            const localBold = local.weight >= 600 || /bold|black|heavy/i.test(local.name);
            const exactFamily = local.family.toLowerCase() === normalizedFamily.toLowerCase();
            if (exactFamily && localBold === wantBold && local.italic === wantItalic) {
              return {
                replacementFontBytes: local.bytes,
                report: {
                  originalFontName: input.originalFontName,
                  originalNormalizedFamily: normalizedFamily,
                  resolvedFontName: local.name,
                  tier: 2,
                  tierLabel: TIER_LABELS[2],
                  isExactMatch: true,
                  wasSubsetMiss: false,
                  missingChars: [],
                },
              };
            }
          }
        } catch {
          // Fall through cleanly to Tier 1 synthetic bold/italic or normal resolution
        }
      }
    }

    const canUseEmbeddedDirectly =
      input.isEmbedded && missingChars.length === 0 && !input.isRtl;

    if (canUseEmbeddedDirectly) {
      return {
        replacementFontBytes: null,
        report: {
          originalFontName: input.originalFontName,
          originalNormalizedFamily: normalizedFamily,
          resolvedFontName: input.originalFontName,
          tier: 1,
          tierLabel: TIER_LABELS[1],
          isExactMatch: true,
          wasSubsetMiss: false,
          missingChars: [],
        },
      };
    }

    const wasSubsetMiss = input.isEmbedded && missingChars.length > 0;

    // Tier 5: Check if user already uploaded an exact family match
    for (const uf of this.userFonts.values()) {
      const familyMatches =
        uf.family.toLowerCase() === normalizedFamily.toLowerCase() ||
        uf.name.toLowerCase().includes(normalizedFamily.toLowerCase());
      if (familyMatches && findMissingCharsInFont(input.newText, uf.bytes).length === 0) {
        return {
          replacementFontBytes: uf.bytes,
          report: {
            originalFontName: input.originalFontName,
            originalNormalizedFamily: normalizedFamily,
            resolvedFontName: uf.name,
            tier: 5,
            tierLabel: TIER_LABELS[5],
            isExactMatch: true,
            wasSubsetMiss,
            missingChars,
          },
        };
      }
    }

    // Tier 2: Local OS font via FontAdapter (Rust fontdb on Desktop / Local Font Access API on Web)
    if (this.fontAdapter) {
      try {
        const local = await this.fontAdapter.findLocalFont({
          baseName: input.originalFontName,
          family: normalizedFamily,
          weight: wantBold ? 700 : input.weight,
          italic: wantItalic,
          requiredChars,
        });
        if (local && findMissingCharsInFont(input.newText, local.bytes).length === 0) {
          const exact = local.family.toLowerCase() === normalizedFamily.toLowerCase();
          return {
            replacementFontBytes: local.bytes,
            report: {
              originalFontName: input.originalFontName,
              originalNormalizedFamily: normalizedFamily,
              resolvedFontName: local.name,
              tier: 2,
              tierLabel: TIER_LABELS[2],
              isExactMatch: exact,
              wasSubsetMiss,
              missingChars,
            },
          };
        }
      } catch {
        // Proceed cleanly to Tier 3
      }
    }

    // Tier 3: Cached open-source font in offline OPFS/IndexedDB storage
    if (this.storageAdapter?.getCachedFont) {
      const cacheKey = `${normalizedFamily.toLowerCase()}-${isBold ? "bold" : "regular"}`;
      const cachedBytes = await this.storageAdapter.getCachedFont(cacheKey);
      if (cachedBytes && findMissingCharsInFont(input.newText, cachedBytes).length === 0) {
        return {
          replacementFontBytes: cachedBytes,
          report: {
            originalFontName: input.originalFontName,
            originalNormalizedFamily: normalizedFamily,
            resolvedFontName: normalizedFamily,
            tier: 3,
            tierLabel: TIER_LABELS[3],
            isExactMatch: true,
            wasSubsetMiss,
            missingChars,
          },
        };
      }
    }

    // Tier 4: Metric-compatible (same-width) bundled free OFL font
    const metricTarget = resolveMetricCompatibleEntry(input.originalFontName, {
      isBold: wantBold,
      isRtl: input.isRtl,
      preferUrdu: input.preferUrdu,
    });
    // For RTL PDFium rendering (which uses Presentation Forms-A/B), prefer Noto Naskh Arabic
    // whenever the primary Urdu Nastaliq font's cmap omits Presentation Forms codepoints.
    let fallback =
      this.fallbackFonts.get(metricTarget.fallbackFileKey) ??
      (input.isRtl ? this.fallbackFonts.get("arabic") : this.fallbackFonts.get("sans"));

    if (input.isRtl && fallback) {
      const arabicFallback = this.fallbackFonts.get("arabic");
      if (arabicFallback && arabicFallback !== fallback) {
        const cmap = extractSupportedCodePoints(fallback.bytes);
        // Check Arabic Presentation Form-B (e.g. U+FE8D Alef Isolated) required by PDFium visual text
        if (cmap && !cmap.has(0xfe8d)) {
          fallback = arabicFallback;
        }
      }
    }

    if (fallback) {
      return {
        replacementFontBytes: fallback.bytes,
        report: {
          originalFontName: input.originalFontName,
          originalNormalizedFamily: normalizedFamily,
          resolvedFontName: fallback.name,
          tier: 4,
          tierLabel: TIER_LABELS[4],
          isExactMatch: false,
          wasSubsetMiss,
          missingChars,
          metricScaleWarning: wasSubsetMiss
            ? `Embedded subset was missing glyph(s): ${missingChars.slice(0, 6).join(", ")}. Matched using metric-compatible ${fallback.name}.`
            : `Original font "${normalizedFamily}" was not installed locally. Matched using metric-compatible ${fallback.name}.`,
        },
      };
    }

    // Tier 1 embedded fallback if RTL & embedded font actually contains all visual glyphs
    if (input.isEmbedded && input.embeddedFontBytes && findMissingCharsInFont(input.newText, input.embeddedFontBytes).length === 0) {
      return {
        replacementFontBytes: input.embeddedFontBytes,
        report: {
          originalFontName: input.originalFontName,
          originalNormalizedFamily: normalizedFamily,
          resolvedFontName: input.originalFontName,
          tier: 1,
          tierLabel: TIER_LABELS[1],
          isExactMatch: true,
          wasSubsetMiss: false,
          missingChars: [],
        },
      };
    }

    // Last resort: honest report with no binary replacement (will warn UI)
    return {
      replacementFontBytes: null,
      report: {
        originalFontName: input.originalFontName,
        originalNormalizedFamily: normalizedFamily,
        resolvedFontName: metricTarget.metricFamily,
        tier: 4,
        tierLabel: TIER_LABELS[4],
        isExactMatch: false,
        wasSubsetMiss,
        missingChars,
        metricScaleWarning: `No local or bundled font binary registered for "${metricTarget.metricFamily}". Upload a .ttf/.otf font for exact rendering.`,
      },
    };
  }
}
