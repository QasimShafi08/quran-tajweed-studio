const COMBINING_MARK_RE =
  /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]$/;

export interface TajweedClusterSegment {
  text: string;
  rule: string | null;
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicIndicDigits(num: number): string {
  return String(Math.max(0, Math.floor(num)))
    .split('')
    .map((d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d)
    .join('');
}

/**
 * Parses Tajweed rule tags (e.g. `[g[نّ]]`, `[q[قْ]]`) into character-level tuples,
 * groups every base Arabic letter with all trailing combining marks so a consonant and
 * its harakah are never split across DOM spans, and merges adjacent clusters sharing
 * the same Tajweed rule.
 */
export function buildTajweedClusters(rawText: string): TajweedClusterSegment[] {
  if (!rawText) return [];

  // 1. Parse tags into (char, rule) tuples
  const charTuples: Array<{ ch: string; rule: string | null }> = [];
  const ruleStack: Array<{ tag: string; doubleClose: boolean }> = [];

  let i = 0;
  while (i < rawText.length) {
    // Match opening tag like [g[ or [madd_6[
    if (rawText[i] === '[') {
      const innerBracket = rawText.indexOf('[', i + 1);
      const closeBracket = rawText.indexOf(']', i + 1);
      if (innerBracket !== -1 && (closeBracket === -1 || innerBracket < closeBracket)) {
        const tag = rawText.slice(i + 1, innerBracket).trim();
        if (tag && !/\s/.test(tag)) {
          ruleStack.push({ tag, doubleClose: true });
          i = innerBracket + 1;
          continue;
        }
      }
    }

    // Match closing tag `]]` or `]` when a rule is active
    if (rawText[i] === ']' && ruleStack.length > 0) {
      const top = ruleStack.pop()!;
      if (top.doubleClose && rawText[i + 1] === ']') {
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }

    const activeRule = ruleStack.length > 0 ? ruleStack[ruleStack.length - 1].tag : null;
    charTuples.push({ ch: rawText[i], rule: activeRule });
    i += 1;
  }

  if (charTuples.length === 0) return [];

  // 2. Group base character + all trailing combining marks into atomic grapheme clusters
  const graphemeClusters: TajweedClusterSegment[] = [];
  for (const item of charTuples) {
    if (COMBINING_MARK_RE.test(item.ch) && graphemeClusters.length > 0) {
      const last = graphemeClusters[graphemeClusters.length - 1];
      last.text += item.ch;
      // Preserve rule from base letter; if base had none and mark had one, adopt mark's rule
      if (last.rule === null && item.rule !== null) {
        last.rule = item.rule;
      }
    } else {
      graphemeClusters.push({ text: item.ch, rule: item.rule });
    }
  }

  // 3. Merge adjacent clusters sharing the same Tajweed rule
  const merged: TajweedClusterSegment[] = [];
  for (const cluster of graphemeClusters) {
    const last = merged[merged.length - 1];
    if (last && last.rule === cluster.rule) {
      last.text += cluster.text;
    } else {
      merged.push({ ...cluster });
    }
  }

  return merged;
}

export function computeDynamicMushafFontSize(
  baseFontSizePx: number,
  renderedWidthPx: number,
  containerWidthPx: number
): number {
  if (renderedWidthPx <= 0 || containerWidthPx <= 0) return baseFontSizePx;
  const scale = containerWidthPx / renderedWidthPx;
  if (scale < 1) {
    return Number((baseFontSizePx * scale).toFixed(2));
  }
  if (scale < 1.6) {
    return Number((baseFontSizePx * Math.min(scale, 1.3)).toFixed(2));
  }
  return baseFontSizePx;
}
