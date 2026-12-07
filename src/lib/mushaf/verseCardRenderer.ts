// ============================================================================
// lib/mushaf/verseCardRenderer.ts — 1080x1350 Shareable Verse Image Card
// Renders Uthmani Arabic text, translation, Surah/Ayah header, and Itqan
// attribution onto an offscreen HTML5 <canvas>, returning a PNG Blob.
// ============================================================================

export type VerseCardStyleId = 'sepia' | 'emerald_dark' | 'ivory';

export interface VerseCardPalette {
  id: VerseCardStyleId;
  label: string;
  bg: string;
  border: string;
  arabicInk: string;
  translationInk: string;
  accent: string;
}

export const VERSE_CARD_PALETTES: Record<VerseCardStyleId, VerseCardPalette> = {
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    bg: '#F7EFE0',
    border: '#D5C3A1',
    arabicInk: '#2B2118',
    translationInk: '#594A3A',
    accent: '#B57C24',
  },
  emerald_dark: {
    id: 'emerald_dark',
    label: 'Emerald Dark',
    bg: '#10241D',
    border: '#2B5B47',
    arabicInk: '#F6F1E5',
    translationInk: '#C8D6CE',
    accent: '#D4A853',
  },
  ivory: {
    id: 'ivory',
    label: 'Ivory',
    bg: '#FAF8F2',
    border: '#DCD6C8',
    arabicInk: '#181715',
    translationInk: '#555049',
    accent: '#236B4E',
  },
};

export const VERSE_CARD_WIDTH = 1080;
export const VERSE_CARD_HEIGHT = 1350;

export interface VerseCardInput {
  arabicText: string;
  translationText: string;
  surahName: string;
  surahNumber: number;
  ayahNumber: number;
  style?: VerseCardStyleId;
}

export interface VerseCardLayout {
  width: number;
  height: number;
  arabicLines: string[];
  translationLines: string[];
  headerText: string;
  footerText: string;
}

export function wrapTextByMaxChars(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxCharsPerLine) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function computeVerseCardLayout(input: VerseCardInput): VerseCardLayout {
  const arabicLines = wrapTextByMaxChars(input.arabicText, 28).slice(0, 8);
  const translationLines = wrapTextByMaxChars(input.translationText, 46).slice(0, 8);
  return {
    width: VERSE_CARD_WIDTH,
    height: VERSE_CARD_HEIGHT,
    arabicLines,
    translationLines,
    headerText: `${input.surahName} • Ayah ${input.ayahNumber}`,
    footerText: `Itqan · ${input.surahNumber}:${input.ayahNumber}`,
  };
}

export async function renderVerseCardPngBlob(
  input: VerseCardInput
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const palette = VERSE_CARD_PALETTES[input.style ?? 'sepia'];
  const layout = computeVerseCardLayout(input);

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Ornamental border
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, layout.width - 96, layout.height - 96);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, layout.width - 128, layout.height - 128);

  // Header
  ctx.fillStyle = palette.accent;
  ctx.font = '600 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(layout.headerText, layout.width / 2, 160);

  // Arabic text block
  ctx.fillStyle = palette.arabicInk;
  ctx.font = '64px "Amiri", "Scheherazade New", serif';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  let y = 340;
  for (const line of layout.arabicLines) {
    ctx.fillText(line, layout.width / 2, y);
    y += 96;
  }

  // Translation block
  ctx.direction = 'ltr';
  ctx.fillStyle = palette.translationInk;
  ctx.font = '32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  let ty = Math.max(y + 80, 760);
  for (const line of layout.translationLines) {
    ctx.fillText(line, layout.width / 2, ty);
    ty += 50;
  }

  // Attribution footer
  ctx.fillStyle = palette.accent;
  ctx.font = '500 26px monospace';
  ctx.fillText(layout.footerText, layout.width / 2, layout.height - 110);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareOrDownloadVerseCard(
  input: VerseCardInput
): Promise<'shared' | 'downloaded' | 'unsupported'> {
  const blob = await renderVerseCardPngBlob(input);
  if (!blob) return 'unsupported';

  const fileName = `itqan-${input.surahNumber}-${input.ayahNumber}.png`;
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    const file = new File([blob], fileName, { type: 'image/png' });
    const canShareFiles =
      typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: `${input.surahName} (${input.surahNumber}:${input.ayahNumber})`,
        });
        return 'shared';
      } catch {
        // Fall through to desktop download on cancel/error
      }
    }
  }

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  return 'unsupported';
}
