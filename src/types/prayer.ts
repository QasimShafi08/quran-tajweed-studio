// ============================================================================
// types/prayer.ts — Prayer Times, Celestial Calculations & Qibla Geometry
// ============================================================================

export type CanonicalPrayerName =
  | 'Fajr'
  | 'Sunrise'
  | 'Dhuhr'
  | 'Asr'
  | 'Sunset'
  | 'Maghrib'
  | 'Isha'
  | 'Midnight'
  | 'Firstthird'
  | 'Lastthird'
  | 'Imsak';

export interface PrayerTimings {
  Fajr: string; // e.g. "05:12"
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Sunset: string;
  Maghrib: string;
  Isha: string;
  Imsak: string;
  Midnight: string;
  Firstthird: string;
  Lastthird: string;
}

export type CalculationMethodId =
  | 1 // University of Islamic Sciences, Karachi
  | 2 // Islamic Society of North America (ISNA)
  | 3 // Muslim World League (MWL)
  | 4 // Umm Al-Qura University, Makkah
  | 5 // Egyptian General Authority of Survey
  | 7 // Institute of Geophysics, University of Tehran
  | 8 // Gulf Region
  | 9 // Kuwait
  | 10 // Qatar
  | 11 // Majlis Ugama Islam Singapura
  | 12 // Union des Organisations Islamiques de France
  | 13 // Diyanet İşleri Başkanlığı, Turkey
  | 14 // Spiritual Administration of Muslims of Russia
  | 15; // Moonsighting Committee Worldwide

export type JuristicSchool = 0 | 1; // 0 = Shafi/Maliki/Hanbali (standard shadow ratio 1:1), 1 = Hanafi (shadow ratio 2:1)

export type LatitudeAdjustmentMethod =
  | 1 // Middle of the Night method
  | 2 // One Seventh method
  | 3; // Angle Based method

export interface CalculationParameters {
  method: CalculationMethodId;
  school: JuristicSchool;
  latitudeAdjustmentMethod: LatitudeAdjustmentMethod;
  fajrAngle?: number;
  ishaAngle?: number;
  ishaInterval?: number; // Minutes after Maghrib (e.g. 90 or 120 in Ramadan)
  adjustments?: Partial<Record<CanonicalPrayerName, number>>; // Manual minute offsets
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  altitude?: number;
  city?: string;
  country?: string;
}

export interface LocationState {
  coordinates: Coordinates;
  city: string;
  country: string;
  countryCode?: string;
  timezone: string;
  isCustomManual: boolean;
  isFallback: boolean;
  lastUpdated: string;
}

export interface HijriDateInfo {
  date: string; // e.g. "10-05-1448"
  format: string;
  day: string;
  weekday: { en: string; ar: string };
  month: { number: number; en: string; ar: string };
  year: string;
  designation: { abbreviated: string; expanded: string };
  holidays: string[];
}

export interface GregorianDateInfo {
  date: string;
  format: string;
  day: string;
  weekday: { en: string };
  month: { number: number; en: string };
  year: string;
  designation: { abbreviated: string; expanded: string };
}

export interface DateMetaInfo {
  readable: string;
  timestamp: string;
  hijri: HijriDateInfo;
  gregorian: GregorianDateInfo;
}

export interface PrayerMetaInfo {
  latitude: number;
  longitude: number;
  timezone: string;
  method: {
    id: CalculationMethodId;
    name: string;
    params: { Fajr?: number; Isha?: number };
  };
  latitudeAdjustmentMethod: string;
  midnightMode: string;
  school: string;
  offset: Record<string, number>;
}

export interface PrayerTimesResponse {
  timings: PrayerTimings;
  date: DateMetaInfo;
  meta: PrayerMetaInfo;
}

export interface QiblaData {
  latitude: number;
  longitude: number;
  direction: number; // Degrees clockwise from True North (0-360)
  bearing?: number; // Backward-compatible alias for direction
  distanceKm: number; // Distance to the Holy Kaaba in Makkah
}

export interface AdhanAudio {
  id: string;
  name: string;
  arabicName?: string;
  reciter: string;
  url: string;
}

export interface PrayerSettings {
  method?: CalculationMethodId;
  calculationMethod?: CalculationMethodId;
  school: JuristicSchool;
  adhanNotification?: boolean;
  selectedAdhan: string;
  manualAdjustments?: Record<string, number>;
  use24Hour?: boolean;
  coordinates?: Coordinates | null;
  notifications?: string[];
}

export const ADHAN_AUDIOS: AdhanAudio[] = [
  { id: 'makkah', name: 'Adhan Makkah', reciter: 'Sheikh Ali Mulla', url: '/audio/adhan-makkah.mp3' },
  { id: 'madinah', name: 'Adhan Madinah', reciter: 'Sheikh Essam Bukhari', url: '/audio/adhan-madinah.mp3' },
  { id: 'aqsa', name: 'Adhan Al-Aqsa', reciter: 'Sheikh Naji Qazzaz', url: '/audio/adhan-aqsa.mp3' },
];

export interface ActivePrayerCycle {
  currentPrayer: CanonicalPrayerName;
  nextPrayer: CanonicalPrayerName;
  nextPrayerTime: string; // "HH:mm"
  remainingSeconds: number;
  percentageElapsed: number; // 0 - 100
}

export interface CalculationMethodDescription {
  id: CalculationMethodId;
  name: string;
  arabicName: string;
  region: string;
  fajrAngle: string;
  ishaAngle: string;
}

// ─── Canonical Calculation Methods ──────────────────────────────────────────

export const CALCULATION_METHODS: CalculationMethodDescription[] = [
  {
    id: 4,
    name: 'Umm Al-Qura University, Makkah',
    arabicName: 'جامعة أم القرى بمكة المكرمة',
    region: 'Arabian Peninsula',
    fajrAngle: '18.5°',
    ishaAngle: '90 min after Maghrib (120 in Ramadan)',
  },
  {
    id: 3,
    name: 'Muslim World League (MWL)',
    arabicName: 'رابطة العالم الإسلامي',
    region: 'Europe, Far East, parts of US',
    fajrAngle: '18.0°',
    ishaAngle: '17.0°',
  },
  {
    id: 2,
    name: 'Islamic Society of North America (ISNA)',
    arabicName: 'الجمعية الإسلامية لأمريكا الشمالية',
    region: 'North America',
    fajrAngle: '15.0°',
    ishaAngle: '15.0°',
  },
  {
    id: 5,
    name: 'Egyptian General Authority of Survey',
    arabicName: 'الهيئة المصرية العامة للمساحة',
    region: 'Africa, Levant, parts of Middle East',
    fajrAngle: '19.5°',
    ishaAngle: '17.5°',
  },
  {
    id: 1,
    name: 'University of Islamic Sciences, Karachi',
    arabicName: 'جامعة العلوم الإسلامية بكراتشي',
    region: 'Pakistan, India, Bangladesh, Afghanistan',
    fajrAngle: '18.0°',
    ishaAngle: '18.0°',
  },
  {
    id: 13,
    name: 'Diyanet İşleri Başkanlığı, Turkey',
    arabicName: 'رئاسة الشؤون الدينية التركية',
    region: 'Turkey and Turkish diaspora',
    fajrAngle: '18.0°',
    ishaAngle: '17.0°',
  },
  {
    id: 11,
    name: 'Majlis Ugama Islam Singapura (MUIS)',
    arabicName: 'المجلس الإسلامي السنغافوري',
    region: 'Singapore, Southeast Asia',
    fajrAngle: '20.0°',
    ishaAngle: '18.0°',
  },
  {
    id: 15,
    name: 'Moonsighting Committee Worldwide',
    arabicName: 'لجنة تحري الهلال العالمية',
    region: 'Worldwide',
    fajrAngle: '18.0°',
    ishaAngle: '18.0°',
  },
];

// Sanctuary Coordinates (Al-Masjid al-Haram, Makkah)
export const MAKKAH_COORDINATES: Coordinates = {
  latitude: 21.422487,
  longitude: 39.826206,
};
