export const PENCIL_NOTES_STORAGE_KEY = 'qts_pencil_notes';
export const IOS_INSTALL_DISMISSED_KEY = 'qts_ios_install_dismissed';

export type PencilTool = 'pen' | 'highlighter' | 'eraser';

export interface PencilPoint {
  x: number;
  y: number;
  pressure: number;
}

export interface PencilStroke {
  tool: PencilTool;
  color: string;
  baseWidth: number;
  points: PencilPoint[];
}

export function getPencilNoteKey(surah: number, ayah: number): string {
  return `${Math.max(1, Math.floor(surah))}:${Math.max(1, Math.floor(ayah))}`;
}

export function computePencilStrokeWidth(
  baseWidth: number,
  pressure: number,
  pointerType: string
): number {
  const safePressure =
    pointerType === 'pen' && Number.isFinite(pressure) && pressure > 0
      ? Math.max(0.15, Math.min(1, pressure))
      : 0.5;
  return Number((baseWidth * (0.55 + safePressure * 0.9)).toFixed(2));
}

export function loadPencilNotesMap(
  storage?: Pick<Storage, 'getItem'>
): Record<string, PencilStroke[]> {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return {};
  try {
    const raw = store.getItem(PENCIL_NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PencilStroke[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadPencilStrokes(
  surah: number,
  ayah: number,
  storage?: Pick<Storage, 'getItem'>
): PencilStroke[] {
  const map = loadPencilNotesMap(storage);
  const key = getPencilNoteKey(surah, ayah);
  return Array.isArray(map[key]) ? map[key] : [];
}

export function savePencilStrokes(
  surah: number,
  ayah: number,
  strokes: PencilStroke[],
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    const map = loadPencilNotesMap(store);
    const key = getPencilNoteKey(surah, ayah);
    if (strokes.length === 0) {
      delete map[key];
    } else {
      map[key] = strokes;
    }
    store.setItem(PENCIL_NOTES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export type IpadKeyboardAction = 'toggle_mic' | 'next_ayah' | 'prev_ayah' | 'replay_qari';

export function isEditableTarget(tagName?: string, isContentEditable?: boolean): boolean {
  if (isContentEditable) return true;
  const tag = (tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function resolveIpadKeyboardAction(params: {
  key: string;
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  targetTagName?: string;
  isContentEditable?: boolean;
}): IpadKeyboardAction | null {
  if (params.metaKey || params.ctrlKey || params.altKey) {
    return null;
  }
  if (isEditableTarget(params.targetTagName, params.isContentEditable)) {
    return null;
  }
  if (params.key === ' ' || params.code === 'Space') {
    return 'toggle_mic';
  }
  if (params.key === 'ArrowRight') {
    return 'next_ayah';
  }
  if (params.key === 'ArrowLeft') {
    return 'prev_ayah';
  }
  if (params.key === 'r' || params.key === 'R') {
    return 'replay_qari';
  }
  return null;
}

export function isIosOrIpadOsSafari(userAgent: string, maxTouchPoints = 0): boolean {
  const isAppleTouch =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (!isAppleTouch) return false;
  return !/CriOS|FxiOS|EdgiOS/i.test(userAgent);
}

export function shouldShowIosInstallBanner(params: {
  userAgent: string;
  maxTouchPoints?: number;
  standalone?: boolean;
  dismissed?: boolean;
}): boolean {
  if (params.standalone || params.dismissed) {
    return false;
  }
  return isIosOrIpadOsSafari(params.userAgent, params.maxTouchPoints ?? 0);
}
