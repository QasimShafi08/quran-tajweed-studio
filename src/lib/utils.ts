import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function getSurahPageUrl(surahNumber: number): string {
  return `/surah/${surahNumber}`;
}

export function getAyahId(surahNumber: number, ayahNumber: number): string {
  return `ayah-${surahNumber}-${ayahNumber}`;
}

export function formatArabicNumber(num: number): string {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).split('').map((d) => arabicDigits[parseInt(d)] ?? d).join('');
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function convertTo12Hour(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`;
}

export function getJuzName(juzNumber: number): string {
  const juzNames = [
    'Alif Lam Meem', 'Sayaqool', 'Tilka ar-Rusul', 'Lan Tanaloo', 'Wal Muhsanat',
    'La Yuhibbullah', 'Wa Idha Samiu', 'Wa Lau Annana', 'Qalal Malao', 'Wa Alamu',
    'Yatazeroon', 'Wa Ma Min Dabbah', 'Wa Ma Ubrioo', 'Rubama', 'Subhanallazi',
    'Qal Alam', 'Iqtaraba', 'Qad Aflaha', 'Wa Qalallazina', 'Amman Khalaq',
    'Utlu Ma Oohiya', 'Wa Man Yaqnut', 'Wa Mali', 'Fa Man Azlam', 'Ilayhi Yuraddu',
    'Ha Meem', 'Qala Fama Khatbukum', 'Qad Sami Allah', 'Tabarakallazi', 'Amma',
  ];
  return juzNames[juzNumber - 1] ?? `Juz ${juzNumber}`;
}

export function getRevelationBadgeColor(type: 'Meccan' | 'Medinan'): string {
  return type === 'Meccan' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
}
