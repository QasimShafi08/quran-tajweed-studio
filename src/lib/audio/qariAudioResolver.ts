// ============================================================================
// lib/audio/qariAudioResolver.ts — Verified 10-Qari EveryAyah + Islamic Network
// CDN resolver & deterministic multi-CDN failover chain (100% human a cappella)
// ============================================================================

const SURAH_AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

export function computeGlobalAyahNumber(surahNumber: number, ayahNumber: number): number {
  const s = Math.max(1, Math.min(114, Math.floor(surahNumber)));
  const a = Math.max(1, Math.floor(ayahNumber));
  let offset = 0;
  for (let i = 0; i < s - 1; i++) {
    offset += SURAH_AYAH_COUNTS[i];
  }
  return offset + a;
}

export interface CanonicalQariEntry {
  id: string;
  name: string;
  everyAyahSlug: string;
  islamicNetworkEdition: string;
}

export const CANONICAL_QARI_SLUGS: CanonicalQariEntry[] = [
  {
    id: 'mahmoud_khalil_husary',
    name: 'Mahmoud Khalil Al-Husary',
    everyAyahSlug: 'Husary_128kbps',
    islamicNetworkEdition: 'ar.husary',
  },
  {
    id: 'muhammad_minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    everyAyahSlug: 'Minshawy_Murattal_128kbps',
    islamicNetworkEdition: 'ar.minshawi',
  },
  {
    id: 'abdul_basit_murattal',
    name: 'Abdul Basit Abdul Samad',
    everyAyahSlug: 'Abdul_Basit_Murattal_192kbps',
    islamicNetworkEdition: 'ar.abdulbasitmurattal',
  },
  {
    id: 'mishary_rashid',
    name: 'Mishary Rashid Alafasy',
    everyAyahSlug: 'Alafasy_128kbps',
    islamicNetworkEdition: 'ar.alafasy',
  },
  {
    id: 'abdurrahman_alsudais',
    name: 'Abdul Rahman Al-Sudais',
    everyAyahSlug: 'Abdurrahmaan_As-Sudais_192kbps',
    islamicNetworkEdition: 'ar.abdurrahmaansudais',
  },
  {
    id: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    everyAyahSlug: 'Saood_ash-Shuraym_128kbps',
    islamicNetworkEdition: 'ar.saoodshuraym',
  },
  {
    id: 'saad_al_ghamdi',
    name: 'Saad Al-Ghamdi',
    everyAyahSlug: 'Ghamadi_40kbps',
    islamicNetworkEdition: 'ar.saadalghamdi',
  },
  {
    id: 'ahmed_al_ajamy',
    name: 'Ahmed ibn Ali Al-Ajamy',
    everyAyahSlug: 'Ahmed_ibn_Ali_al-Ajamy_128kbps',
    islamicNetworkEdition: 'ar.ahmedajamy',
  },
  {
    id: 'maher_almuaiqly',
    name: 'Maher Al-Muaiqly',
    everyAyahSlug: 'MaherAlMuaiqly128kbps',
    islamicNetworkEdition: 'ar.mahermuaiqly',
  },
  {
    id: 'yasser_aldossari',
    name: 'Yasser Al-Dossari',
    everyAyahSlug: 'Yasser_Ad-Dussary_128kbps',
    islamicNetworkEdition: 'ar.yasseraldossari',
  },
];

// Legacy or shorthand folder aliases -> canonical EveryAyah folder slugs
const LEGACY_SLUG_ALIASES: Record<string, string> = {
  Sudais_192kbps: 'Abdurrahmaan_As-Sudais_192kbps',
  Shuraym_128kbps: 'Saood_ash-Shuraym_128kbps',
  Abdul_Basit_Murattal_128kbps: 'Abdul_Basit_Murattal_192kbps',
  'Yasser_Ad-Dossari_128kbps': 'Yasser_Ad-Dussary_128kbps',
};

export function normalizeEveryAyahSlug(subfolderOrId: string): string {
  const trimmed = subfolderOrId.trim();
  if (!trimmed) return 'Husary_128kbps';
  if (LEGACY_SLUG_ALIASES[trimmed]) return LEGACY_SLUG_ALIASES[trimmed];
  const byId = CANONICAL_QARI_SLUGS.find((q) => q.id === trimmed);
  if (byId) return byId.everyAyahSlug;
  return trimmed;
}

export function getEveryAyahAyahUrl(
  subfolderOrId: string,
  surahNumber: number,
  ayahNumber: number
): string {
  const slug = normalizeEveryAyahSlug(subfolderOrId);
  const s = String(Math.max(1, Math.min(114, surahNumber))).padStart(3, '0');
  const a = String(Math.max(1, ayahNumber)).padStart(3, '0');
  return `https://everyayah.com/data/${slug}/${s}${a}.mp3`;
}

export function getIslamicNetworkAyahUrl(
  edition: string,
  surahNumber: number,
  ayahNumber: number
): string {
  const globalAyah = computeGlobalAyahNumber(surahNumber, ayahNumber);
  return `https://cdn.islamic.network/quran/audio/128/${edition}/${globalAyah}.mp3`;
}

const QURANCDN_PATHS: Record<string, string> = {
  Alafasy_128kbps: 'Alafasy/mp3',
  Minshawy_Murattal_128kbps: 'Minshawi/Murattal/mp3',
  Abdul_Basit_Murattal_192kbps: 'AbdulBaset/Murattal/mp3',
};

export function getQuranCdnAyahUrl(
  subfolderOrId: string,
  surahNumber: number,
  ayahNumber: number
): string | null {
  const slug = normalizeEveryAyahSlug(subfolderOrId);
  const path = QURANCDN_PATHS[slug];
  if (!path) return null;
  const s = String(Math.max(1, Math.min(114, surahNumber))).padStart(3, '0');
  const a = String(Math.max(1, ayahNumber)).padStart(3, '0');
  return `https://audio.qurancdn.com/${path}/${s}${a}.mp3`;
}

/**
 * Returns an ordered, deduplicated 3-tier multi-CDN failover list for a given Qari & ayah:
 *  1. audio.qurancdn.com (when mapped for the Qari)
 *  2. everyayah.com
 *  3. cdn.islamic.network
 *  4. Husary / Alafasy universal fallbacks
 */
export function getAyahAudioCandidateUrls(
  reciterIdOrSubfolder: string,
  surahNumber: number,
  ayahNumber: number
): string[] {
  const normalizedSlug = normalizeEveryAyahSlug(reciterIdOrSubfolder);
  const matched =
    CANONICAL_QARI_SLUGS.find(
      (q) => q.everyAyahSlug === normalizedSlug || q.id === reciterIdOrSubfolder
    ) ?? null;

  const quranCdnUrl = getQuranCdnAyahUrl(normalizedSlug, surahNumber, ayahNumber);
  const candidates: string[] = [];
  if (quranCdnUrl) candidates.push(quranCdnUrl);

  candidates.push(getEveryAyahAyahUrl(normalizedSlug, surahNumber, ayahNumber));

  if (matched) {
    candidates.push(
      getIslamicNetworkAyahUrl(matched.islamicNetworkEdition, surahNumber, ayahNumber)
    );
  }

  candidates.push(
    getEveryAyahAyahUrl('Husary_128kbps', surahNumber, ayahNumber),
    getEveryAyahAyahUrl('Alafasy_128kbps', surahNumber, ayahNumber),
    getIslamicNetworkAyahUrl('ar.alafasy', surahNumber, ayahNumber),
    getQuranCdnAyahUrl('Alafasy_128kbps', surahNumber, ayahNumber) ??
      `https://audio.qurancdn.com/Alafasy/mp3/${String(Math.max(1, Math.min(114, surahNumber))).padStart(3, '0')}${String(Math.max(1, ayahNumber)).padStart(3, '0')}.mp3`
  );

  return Array.from(new Set(candidates));
}
