export type QaidaStageId = 'alphabet' | 'harakat' | 'minimal-pairs' | 'first-ayahs';

export type MakhrajZone = 'throat' | 'tongue' | 'lips' | 'open';

export interface QaidaLetterCard {
  id: string;
  arabic: string;
  name: string;
  zone: MakhrajZone;
  articulationCue: string;
  mouthVisualCue: string;
}

export interface QaidaHarakatCard {
  id: string;
  title: string;
  exampleArabic: string;
  quranicCombo: string;
  quranRef: string;
  explanation: string;
}

export interface QaidaMinimalPairCard {
  id: string;
  lightOrSoft: string;
  heavyOrDeep: string;
  pairLabel: string;
  earCue: string;
  tongueCue: string;
  quranicExampleLight: string;
  quranicExampleHeavy: string;
}

export interface QaidaBridgeAyahCard {
  id: string;
  surah: number;
  ayah: number;
  title: string;
  arabic: string;
  note: string;
}

export const QAIDA_STAGES: Array<{
  id: QaidaStageId;
  step: number;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'alphabet',
    step: 1,
    title: 'Arabic Alphabet & Makharij',
    subtitle: '29 letters grouped by throat, tongue, and lip articulation points.',
  },
  {
    id: 'harakat',
    step: 2,
    title: 'Harakat & Tanween',
    subtitle: 'Fatha, Kasra, Damma, Sukoon, Shaddah & Tanween on real Quranic combinations.',
  },
  {
    id: 'minimal-pairs',
    step: 3,
    title: 'Heavy vs. Light & Minimal-Pair Drills',
    subtitle: 'Side-by-side ear and tongue drills for easily confused Quranic letters.',
  },
  {
    id: 'first-ayahs',
    step: 4,
    title: 'First Quranic Words & Short Ayahs',
    subtitle: 'Bridge straight into Surah Al-Fatihah and Juz Amma in Simple Mode.',
  },
];

export const QAIDA_ALPHABET_29: QaidaLetterCard[] = [
  { id: 'alif', arabic: 'أ', name: 'Alif', zone: 'open', articulationCue: 'Open throat & mouth', mouthVisualCue: 'Relaxed open vocal tract' },
  { id: 'ba', arabic: 'ب', name: 'Ba', zone: 'lips', articulationCue: 'Both lips press gently', mouthVisualCue: 'Wet-to-dry lip closure' },
  { id: 'ta', arabic: 'ت', name: 'Ta', zone: 'tongue', articulationCue: 'Tongue tip on upper gumline', mouthVisualCue: 'Light tip behind top teeth' },
  { id: 'tha', arabic: 'ث', name: 'Tha', zone: 'tongue', articulationCue: 'Tongue tip touches upper teeth edge', mouthVisualCue: 'Soft tip between front teeth' },
  { id: 'jim', arabic: 'ج', name: 'Jim', zone: 'tongue', articulationCue: 'Middle tongue meets hard palate', mouthVisualCue: 'Mid-tongue lift, crisp release' },
  { id: 'ha', arabic: 'ح', name: 'Ha', zone: 'throat', articulationCue: 'Middle throat constriction', mouthVisualCue: 'Warm breathy middle throat' },
  { id: 'kha', arabic: 'خ', name: 'Kha', zone: 'throat', articulationCue: 'Upper throat, heavy friction', mouthVisualCue: 'Back tongue raised near uvula' },
  { id: 'dal', arabic: 'د', name: 'Dal', zone: 'tongue', articulationCue: 'Tongue tip on upper gumline', mouthVisualCue: 'Light stop behind upper incisors' },
  { id: 'dhal', arabic: 'ذ', name: 'Dhal', zone: 'tongue', articulationCue: 'Tongue tip touches upper teeth edge', mouthVisualCue: 'Voiced soft tip on teeth edge' },
  { id: 'ra', arabic: 'ر', name: 'Ra', zone: 'tongue', articulationCue: 'Tongue tip taps upper ridge', mouthVisualCue: 'Single smooth tip tap' },
  { id: 'zay', arabic: 'ز', name: 'Zay', zone: 'tongue', articulationCue: 'Tip near lower front teeth', mouthVisualCue: 'Sharp voiced whistle' },
  { id: 'sin', arabic: 'س', name: 'Sin', zone: 'tongue', articulationCue: 'Tip near lower teeth, light', mouthVisualCue: 'Flat tongue, smiling lips' },
  { id: 'shin', arabic: 'ش', name: 'Shin', zone: 'tongue', articulationCue: 'Middle tongue lifted, wide breath', mouthVisualCue: 'Soft spread airflow' },
  { id: 'sad', arabic: 'ص', name: 'Sad', zone: 'tongue', articulationCue: 'Back tongue raised, heavy whistle', mouthVisualCue: 'Hollowed back tongue' },
  { id: 'dad', arabic: 'ض', name: 'Dad', zone: 'tongue', articulationCue: 'Side of tongue presses upper molars', mouthVisualCue: 'Lateral molar compression' },
  { id: 'taa', arabic: 'ط', name: 'Ta (Heavy)', zone: 'tongue', articulationCue: 'Tip on upper gum, back tongue high', mouthVisualCue: 'Full, elevated back tongue' },
  { id: 'dhaa', arabic: 'ظ', name: 'Dha (Heavy)', zone: 'tongue', articulationCue: 'Tip on upper teeth, back tongue high', mouthVisualCue: 'Deep voiced teeth-edge sound' },
  { id: 'ayn', arabic: 'ع', name: 'Ayn', zone: 'throat', articulationCue: 'Middle throat gentle squeeze', mouthVisualCue: 'Deep resonant mid-throat' },
  { id: 'ghayn', arabic: 'غ', name: 'Ghayn', zone: 'throat', articulationCue: 'Upper throat, heavy voiced', mouthVisualCue: 'Smooth upper-throat rumble' },
  { id: 'fa', arabic: 'ف', name: 'Fa', zone: 'lips', articulationCue: 'Upper teeth touch inner lower lip', mouthVisualCue: 'Gentle breath across lower lip' },
  { id: 'qaf', arabic: 'ق', name: 'Qaf', zone: 'tongue', articulationCue: 'Deep back tongue meets soft palate', mouthVisualCue: 'Uvular stop, full resonance' },
  { id: 'kaf', arabic: 'ك', name: 'Kaf', zone: 'tongue', articulationCue: 'Back tongue forward of Qaf, light', mouthVisualCue: 'Clean palatal stop' },
  { id: 'lam', arabic: 'ل', name: 'Lam', zone: 'tongue', articulationCue: 'Front tongue edges touch upper gum', mouthVisualCue: 'Light lateral release' },
  { id: 'mim', arabic: 'م', name: 'Mim', zone: 'lips', articulationCue: 'Lips close with nasal hum', mouthVisualCue: 'Gentle lip seal + nasal' },
  { id: 'nun', arabic: 'ن', name: 'Nun', zone: 'tongue', articulationCue: 'Tip on upper gum with nasal hum', mouthVisualCue: 'Gum contact + nasal flow' },
  { id: 'haa', arabic: 'هـ', name: 'Ha (Light)', zone: 'throat', articulationCue: 'Deepest chest/throat breath', mouthVisualCue: 'Effortless open-throat sigh' },
  { id: 'waw', arabic: 'و', name: 'Waw', zone: 'lips', articulationCue: 'Lips round into small circle', mouthVisualCue: 'Rounded lips, no teeth contact' },
  { id: 'ya', arabic: 'ي', name: 'Ya', zone: 'tongue', articulationCue: 'Middle tongue rises toward palate', mouthVisualCue: 'Light mid-tongue glide' },
  { id: 'hamzah', arabic: 'ء', name: 'Hamzah', zone: 'throat', articulationCue: 'Deepest throat clean glottal release', mouthVisualCue: 'Crisp vocal-fold onset' },
];

export const QAIDA_HARAKAT_CARDS: QaidaHarakatCard[] = [
  {
    id: 'fatha',
    title: 'Fatha ( ـَ )',
    exampleArabic: 'بَ تَ ثَ',
    quranicCombo: 'رَبِّ',
    quranRef: 'Al-Fatihah 1:2',
    explanation: 'Short open "a" sound—open the jaw naturally for 1 quick beat.',
  },
  {
    id: 'kasra',
    title: 'Kasra ( ـِ )',
    exampleArabic: 'بِ تِ ثِ',
    quranicCombo: 'بِسْمِ',
    quranRef: 'Al-Fatihah 1:1',
    explanation: 'Short clean "i" sound—keep the tongue light and jaw relaxed.',
  },
  {
    id: 'damma',
    title: 'Damma ( ـُ )',
    exampleArabic: 'بُ تُ ثُ',
    quranicCombo: 'قُلْ',
    quranRef: 'Al-Ikhlas 112:1',
    explanation: 'Short rounded "u" sound—circle the lips cleanly.',
  },
  {
    id: 'sukoon',
    title: 'Sukoon ( ـْ )',
    exampleArabic: 'أَبْ أَتْ قُلْ',
    quranicCombo: 'الْحَمْدُ',
    quranRef: 'Al-Fatihah 1:2',
    explanation: 'Resting consonant with no vowel—stop cleanly without adding an extra vowel.',
  },
  {
    id: 'shaddah',
    title: 'Shaddah ( ـّ )',
    exampleArabic: 'رَبَّ إِنَّ',
    quranicCombo: 'إِيَّاكَ',
    quranRef: 'Al-Fatihah 1:5',
    explanation: 'Doubled consonant—hold the letter briefly before releasing into its vowel.',
  },
  {
    id: 'tanween',
    title: 'Tanween ( ـً ـٍ ـٌ )',
    exampleArabic: 'بً بٍ بٌ',
    quranicCombo: 'عَلِيمٌ',
    quranRef: 'Al-Baqarah 2:32',
    explanation: 'Adds a clean "-n" ending (an, in, un) at the end of a noun.',
  },
];

export const QAIDA_MINIMAL_PAIRS: QaidaMinimalPairCard[] = [
  {
    id: 'sin-sad',
    lightOrSoft: 'س',
    heavyOrDeep: 'ص',
    pairLabel: 'س / ص',
    earCue: 'Sin is bright and thin; Sad sounds full and deep.',
    tongueCue: 'Raise the back of your tongue toward the soft palate for ص.',
    quranicExampleLight: 'سَبِّحِ',
    quranicExampleHeavy: 'الصِّرَاطَ',
  },
  {
    id: 'ta-taa',
    lightOrSoft: 'ت',
    heavyOrDeep: 'ط',
    pairLabel: 'ت / ط',
    earCue: 'Ta is crisp and light; heavy Ta (ط) has no puff of air and echoes.',
    tongueCue: 'Keep the tongue tip behind upper teeth while lifting the back tongue for ط.',
    quranicExampleLight: 'تَبَّتْ',
    quranicExampleHeavy: 'طَاهِرَةً',
  },
  {
    id: 'dal-dad',
    lightOrSoft: 'د',
    heavyOrDeep: 'ض',
    pairLabel: 'د / ض',
    earCue: 'Dal is a light tip tap; Dad presses the side of the tongue along the upper molars.',
    tongueCue: 'Never let ض sound like a plain D—press the side edge against back teeth.',
    quranicExampleLight: 'دِينِ',
    quranicExampleHeavy: 'الضَّالِّينَ',
  },
  {
    id: 'dhal-dhaa',
    lightOrSoft: 'ذ',
    heavyOrDeep: 'ظ',
    pairLabel: 'ذ / ظ',
    earCue: 'Both touch the edge of the upper front teeth; ظ adds deep back-tongue weight.',
    tongueCue: 'Keep the tip gently on the teeth edge while hollowing the back for ظ.',
    quranicExampleLight: 'الَّذِينَ',
    quranicExampleHeavy: 'عَظِيمٌ',
  },
  {
    id: 'ha-haa',
    lightOrSoft: 'هـ',
    heavyOrDeep: 'ح',
    pairLabel: 'ح / هـ',
    earCue: 'هـ is an airy sigh from the chest; ح is a crisp, warm middle-throat whisper.',
    tongueCue: 'Gently narrow the middle throat for ح without scraping.',
    quranicExampleLight: 'اهْدِنَا',
    quranicExampleHeavy: 'الرَّحْمَٰنِ',
  },
  {
    id: 'qaf-kaf',
    lightOrSoft: 'ك',
    heavyOrDeep: 'ق',
    pairLabel: 'ق / ك',
    earCue: 'Kaf is forward and light; Qaf strikes deeper at the uvula with resonance.',
    tongueCue: 'Move contact further back to the soft uvula for ق.',
    quranicExampleLight: 'كَرِيمٌ',
    quranicExampleHeavy: 'قُلْ',
  },
  {
    id: 'ayn-hamzah',
    lightOrSoft: 'ء',
    heavyOrDeep: 'ع',
    pairLabel: 'ع / ء',
    earCue: 'Hamzah is a clean glottal start; Ayn flows smoothly from the middle throat.',
    tongueCue: 'Do not cut off the sound on ع—let it resonate from the mid-throat.',
    quranicExampleLight: 'أَعُوذُ',
    quranicExampleHeavy: 'نَعْبُدُ',
  },
];

export const QAIDA_BRIDGE_AYAHS: QaidaBridgeAyahCard[] = [
  {
    id: 'fatihah-1',
    surah: 1,
    ayah: 1,
    title: 'Surah Al-Fatihah · 1:1',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    note: 'Practices crisp Kasra on بِسْمِ and warm middle-throat ح in الرَّحِيمِ.',
  },
  {
    id: 'fatihah-2',
    surah: 1,
    ayah: 2,
    title: 'Surah Al-Fatihah · 1:2',
    arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    note: 'Practices Sukoon on الْحَمْدُ, Shaddah on رَبِّ, and clear ع in الْعَالَمِينَ.',
  },
  {
    id: 'ikhlas-1',
    surah: 112,
    ayah: 1,
    title: 'Surah Al-Ikhlas · 112:1 (Juz Amma)',
    arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    note: 'Practices deep ق in قُلْ, airy هـ in هُوَ, and clean Qalqalah on أَحَدٌ.',
  },
  {
    id: 'nas-1',
    surah: 114,
    ayah: 1,
    title: 'Surah An-Nas · 114:1 (Juz Amma)',
    arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
    note: 'Practices ع vs. ء in أَعُوذُ and Ghunnah on النَّاسِ.',
  },
];

export function getQaidaStageIndex(stageId: QaidaStageId): number {
  const idx = QAIDA_STAGES.findIndex((s) => s.id === stageId);
  return idx >= 0 ? idx : 0;
}

export function getNextQaidaStage(
  current: QaidaStageId,
  direction: 1 | -1 = 1
): QaidaStageId {
  const idx = getQaidaStageIndex(current);
  const nextIdx = Math.max(0, Math.min(QAIDA_STAGES.length - 1, idx + direction));
  return QAIDA_STAGES[nextIdx].id;
}
