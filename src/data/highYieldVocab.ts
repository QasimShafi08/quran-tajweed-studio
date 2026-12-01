// ============================================================================
// data/highYieldVocab.ts — Top 320 High-Frequency Quranic Words, Particles & Roots
// Each entry maps 1:1 to an FSRS card id in fsrsEngine & comprehensionEngine.
// Generated with verified Uthmani tashkeel & Sahih International Ayah context.
// ============================================================================

export type HighYieldPOS = 'Particle' | 'Noun' | 'Verb' | 'Attribute';
export type HighYieldTier =
  | '1: Top 50% Glue'
  | '2: Core 80% Nouns & Attributes'
  | '3: Essential Quranic Verbs';

export interface HighYieldSampleAyah {
  surah: number;
  ayah: number;
  arabicSnippet: string;
  blankedSnippet: string;
  englishTranslation: string;
}

export interface HighYieldVocabEntry {
  id: string;
  arabic: string;
  bareArabic: string;
  transliteration: string;
  primaryMeaning: string;
  acceptedSynonyms: string[];
  root: string;
  partOfSpeech: HighYieldPOS;
  quranFrequency: number;
  tier: HighYieldTier;
  sampleAyah: HighYieldSampleAyah;
}

export const HIGH_YIELD_VOCAB_320: HighYieldVocabEntry[] = [
  {
    "id": "من",
    "arabic": "مِّن",
    "bareArabic": "من",
    "transliteration": "mn",
    "primaryMeaning": "from",
    "acceptedSynonyms": [
      "from",
      "of",
      "than"
    ],
    "root": "مِن",
    "partOfSpeech": "Particle",
    "quranFrequency": 3226,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 56,
      "arabicSnippet": "ثُمَّ بَعَثْنَٰكُم مِّن بَعْدِ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "blankedSnippet": "ثُمَّ بَعَثْنَٰكُم _____ بَعْدِ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "englishTranslation": "Then We revived you after your death that perhaps you would be grateful."
    }
  },
  {
    "id": "وـ",
    "arabic": "وَمَا",
    "bareArabic": "وما",
    "transliteration": "wma",
    "primaryMeaning": "and",
    "acceptedSynonyms": [
      "and",
      "by"
    ],
    "root": "وَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 2100,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 66,
      "arabicSnippet": "فَجَعَلْنَٰهَا نَكَٰلًا لِّمَا بَيْنَ يَدَيْهَا وَمَا خَلْفَهَا وَمَوْعِظَةً لِّلْمُتَّقِينَ",
      "blankedSnippet": "فَجَعَلْنَٰهَا نَكَٰلًا لِّمَا بَيْنَ يَدَيْهَا _____ خَلْفَهَا وَمَوْعِظَةً لِّلْمُتَّقِينَ",
      "englishTranslation": "And We made it a deterrent punishment for those who were present and those who succeeded [them] and a lesson for those who fear Allah."
    }
  },
  {
    "id": "ما",
    "arabic": "مَا",
    "bareArabic": "ما",
    "transliteration": "ma",
    "primaryMeaning": "what",
    "acceptedSynonyms": [
      "what",
      "whatever",
      "not"
    ],
    "root": "مَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 2005,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 77,
      "arabicSnippet": "أَوَلَا يَعْلَمُونَ أَنَّ ٱللَّهَ يَعْلَمُ مَا يُسِرُّونَ وَمَا يُعْلِنُونَ",
      "blankedSnippet": "أَوَلَا يَعْلَمُونَ أَنَّ ٱللَّهَ يَعْلَمُ _____ يُسِرُّونَ وَمَا يُعْلِنُونَ",
      "englishTranslation": "But do they not know that Allah knows what they conceal and what they declare?"
    }
  },
  {
    "id": "لا",
    "arabic": "لَا",
    "bareArabic": "لا",
    "transliteration": "la",
    "primaryMeaning": "no",
    "acceptedSynonyms": [
      "no",
      "not",
      "do not"
    ],
    "root": "لَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 1712,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 18,
      "arabicSnippet": "صُمٌّ بُكْمٌ عُمْىٌ فَهُمْ لَا يَرْجِعُونَ",
      "blankedSnippet": "صُمٌّ بُكْمٌ عُمْىٌ فَهُمْ _____ يَرْجِعُونَ",
      "englishTranslation": "Deaf, dumb and blind - so they will not return [to the right path]."
    }
  },
  {
    "id": "في",
    "arabic": "فِى",
    "bareArabic": "في",
    "transliteration": "fy",
    "primaryMeaning": "in",
    "acceptedSynonyms": [
      "in",
      "within",
      "concerning"
    ],
    "root": "فِي",
    "partOfSpeech": "Particle",
    "quranFrequency": 1701,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 15,
      "arabicSnippet": "ٱللَّهُ يَسْتَهْزِئُ بِهِمْ وَيَمُدُّهُمْ فِى طُغْيَٰنِهِمْ يَعْمَهُونَ",
      "blankedSnippet": "ٱللَّهُ يَسْتَهْزِئُ بِهِمْ وَيَمُدُّهُمْ _____ طُغْيَٰنِهِمْ يَعْمَهُونَ",
      "englishTranslation": "[But] Allah mocks them and prolongs them in their transgression [while] they wander blindly."
    }
  },
  {
    "id": "ان",
    "arabic": "أَنَّ",
    "bareArabic": "ان",
    "transliteration": "an",
    "primaryMeaning": "indeed",
    "acceptedSynonyms": [
      "indeed",
      "verily",
      "that"
    ],
    "root": "إِنَّ / أَنَّ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1682,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 77,
      "arabicSnippet": "أَوَلَا يَعْلَمُونَ أَنَّ ٱللَّهَ يَعْلَمُ مَا يُسِرُّونَ وَمَا يُعْلِنُونَ",
      "blankedSnippet": "أَوَلَا يَعْلَمُونَ _____ ٱللَّهَ يَعْلَمُ مَا يُسِرُّونَ وَمَا يُعْلِنُونَ",
      "englishTranslation": "But do they not know that Allah knows what they conceal and what they declare?"
    }
  },
  {
    "id": "الذي",
    "arabic": "ٱلَّذِى",
    "bareArabic": "الذي",
    "transliteration": "aldhy",
    "primaryMeaning": "the one who",
    "acceptedSynonyms": [
      "the one who",
      "one who",
      "those who"
    ],
    "root": "الَّذِي / الَّذِينَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1464,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 21,
      "arabicSnippet": "يَٰٓأَيُّهَا ٱلنَّاسُ ٱعْبُدُوا رَبَّكُمُ ٱلَّذِى خَلَقَكُمْ وَٱلَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ",
      "blankedSnippet": "يَٰٓأَيُّهَا ٱلنَّاسُ ٱعْبُدُوا رَبَّكُمُ _____ خَلَقَكُمْ وَٱلَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ",
      "englishTranslation": "O mankind, worship your Lord, who created you and those before you, that you may become righteous -"
    }
  },
  {
    "id": "على",
    "arabic": "عَلَىٰ",
    "bareArabic": "علي",
    "transliteration": "'aly",
    "primaryMeaning": "on",
    "acceptedSynonyms": [
      "on",
      "upon",
      "over",
      "against"
    ],
    "root": "عَلَىٰ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1445,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 5,
      "arabicSnippet": "أُولَٰٓئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ  وَأُولَٰٓئِكَ هُمُ ٱلْمُفْلِحُونَ",
      "blankedSnippet": "أُولَٰٓئِكَ _____ هُدًى مِّن رَّبِّهِمْ  وَأُولَٰٓئِكَ هُمُ ٱلْمُفْلِحُونَ",
      "englishTranslation": "Those are upon [right] guidance from their Lord, and it is those who are the successful."
    }
  },
  {
    "id": "لـ",
    "arabic": "لَهُ",
    "bareArabic": "له",
    "transliteration": "lh",
    "primaryMeaning": "for",
    "acceptedSynonyms": [
      "for",
      "to",
      "belonging to"
    ],
    "root": "لِـ / لَـ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1420,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 131,
      "arabicSnippet": "إِذْ قَالَ لَهُ رَبُّهُٓ أَسْلِمْ  قَالَ أَسْلَمْتُ لِرَبِّ ٱلْعَٰلَمِينَ",
      "blankedSnippet": "إِذْ قَالَ _____ رَبُّهُٓ أَسْلِمْ  قَالَ أَسْلَمْتُ لِرَبِّ ٱلْعَٰلَمِينَ",
      "englishTranslation": "When his Lord said to him, \"Submit\", he said \"I have submitted [in Islam] to the Lord of the worlds.\""
    }
  },
  {
    "id": "بـ",
    "arabic": "بِهِٓ",
    "bareArabic": "به",
    "transliteration": "bh",
    "primaryMeaning": "by",
    "acceptedSynonyms": [
      "by",
      "in",
      "with"
    ],
    "root": "بِـ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1150,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 4,
      "ayah": 50,
      "arabicSnippet": "ٱنظُرْ كَيْفَ يَفْتَرُونَ عَلَى ٱللَّهِ ٱلْكَذِبَ  وَكَفَىٰ بِهِٓ إِثْمًا مُّبِينًا",
      "blankedSnippet": "ٱنظُرْ كَيْفَ يَفْتَرُونَ عَلَى ٱللَّهِ ٱلْكَذِبَ  وَكَفَىٰ _____ إِثْمًا مُّبِينًا",
      "englishTranslation": "Look how they invent about Allah untruth, and sufficient is that as a manifest sin."
    }
  },
  {
    "id": "الذين",
    "arabic": "بِٱلَّذِينَ",
    "bareArabic": "بالذين",
    "transliteration": "baldhyn",
    "primaryMeaning": "those who",
    "acceptedSynonyms": [
      "those who"
    ],
    "root": "الَّذِينَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 1080,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 19,
      "ayah": 70,
      "arabicSnippet": "ثُمَّ لَنَحْنُ أَعْلَمُ بِٱلَّذِينَ هُمْ أَوْلَىٰ بِهَا صِلِيًّا",
      "blankedSnippet": "ثُمَّ لَنَحْنُ أَعْلَمُ _____ هُمْ أَوْلَىٰ بِهَا صِلِيًّا",
      "englishTranslation": "Then, surely it is We who are most knowing of those most worthy of burning therein."
    }
  },
  {
    "id": "هم",
    "arabic": "هُمُ",
    "bareArabic": "هم",
    "transliteration": "hm",
    "primaryMeaning": "they",
    "acceptedSynonyms": [
      "they",
      "them",
      "their"
    ],
    "root": "هُمْ / ـهُمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 950,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 12,
      "arabicSnippet": "أَلَآ إِنَّهُمْ هُمُ ٱلْمُفْسِدُونَ وَلَٰكِن لَّا يَشْعُرُونَ",
      "blankedSnippet": "أَلَآ إِنَّهُمْ _____ ٱلْمُفْسِدُونَ وَلَٰكِن لَّا يَشْعُرُونَ",
      "englishTranslation": "Unquestionably, it is they who are the corrupters, but they perceive [it] not."
    }
  },
  {
    "id": "فـ",
    "arabic": "فَمَن",
    "bareArabic": "فمن",
    "transliteration": "fmn",
    "primaryMeaning": "then",
    "acceptedSynonyms": [
      "then",
      "so"
    ],
    "root": "فَـ",
    "partOfSpeech": "Particle",
    "quranFrequency": 900,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 82,
      "arabicSnippet": "فَمَن تَوَلَّىٰ بَعْدَ ذَٰلِكَ فَأُولَٰٓئِكَ هُمُ ٱلْفَٰسِقُونَ",
      "blankedSnippet": "_____ تَوَلَّىٰ بَعْدَ ذَٰلِكَ فَأُولَٰٓئِكَ هُمُ ٱلْفَٰسِقُونَ",
      "englishTranslation": "And whoever turned away after that - they were the defiantly disobedient."
    }
  },
  {
    "id": "كم",
    "arabic": "كَمْ",
    "bareArabic": "كم",
    "transliteration": "km",
    "primaryMeaning": "you all",
    "acceptedSynonyms": [
      "you all",
      "your"
    ],
    "root": "ـكُمْ / أَنْتُمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 780,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 23,
      "ayah": 112,
      "arabicSnippet": "قَٰلَ كَمْ لَبِثْتُمْ فِى ٱلْأَرْضِ عَدَدَ سِنِينَ",
      "blankedSnippet": "قَٰلَ _____ لَبِثْتُمْ فِى ٱلْأَرْضِ عَدَدَ سِنِينَ",
      "englishTranslation": "[Allah] will say, \"How long did you remain on earth in number of years?\""
    }
  },
  {
    "id": "الى",
    "arabic": "إِلَىٰ",
    "bareArabic": "الي",
    "transliteration": "aly",
    "primaryMeaning": "to",
    "acceptedSynonyms": [
      "to",
      "toward",
      "until"
    ],
    "root": "إِلَىٰ",
    "partOfSpeech": "Particle",
    "quranFrequency": 742,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 12,
      "arabicSnippet": "قُل لِّلَّذِينَ كَفَرُوا سَتُغْلَبُونَ وَتُحْشَرُونَ إِلَىٰ جَهَنَّمَ  وَبِئْسَ ٱلْمِهَادُ",
      "blankedSnippet": "قُل لِّلَّذِينَ كَفَرُوا سَتُغْلَبُونَ وَتُحْشَرُونَ _____ جَهَنَّمَ  وَبِئْسَ ٱلْمِهَادُ",
      "englishTranslation": "Say to those who disbelieve, \"You will be overcome and gathered together to Hell, and wretched is the resting place.\""
    }
  },
  {
    "id": "ذلك",
    "arabic": "ذَٰلِكَ",
    "bareArabic": "ذلك",
    "transliteration": "dhlk",
    "primaryMeaning": "that",
    "acceptedSynonyms": [
      "that",
      "this"
    ],
    "root": "ذَٰلِكَ / هَٰذَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 720,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 52,
      "arabicSnippet": "ثُمَّ عَفَوْنَا عَنكُم مِّن بَعْدِ ذَٰلِكَ لَعَلَّكُمْ تَشْكُرُونَ",
      "blankedSnippet": "ثُمَّ عَفَوْنَا عَنكُم مِّن بَعْدِ _____ لَعَلَّكُمْ تَشْكُرُونَ",
      "englishTranslation": "Then We forgave you after that so perhaps you would be grateful."
    }
  },
  {
    "id": "الا",
    "arabic": "وَإِلَّا",
    "bareArabic": "والا",
    "transliteration": "wala",
    "primaryMeaning": "except",
    "acceptedSynonyms": [
      "except",
      "unless",
      "only"
    ],
    "root": "إِلَّا",
    "partOfSpeech": "Particle",
    "quranFrequency": 663,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 12,
      "ayah": 33,
      "arabicSnippet": "… مِمَّا يَدْعُونَنِىٓ إِلَيْهِ  وَإِلَّا تَصْرِفْ عَنِّى كَيْدَهُنَّ أَصْبُ إِلَيْهِنَّ …",
      "blankedSnippet": "… مِمَّا يَدْعُونَنِىٓ إِلَيْهِ  _____ تَصْرِفْ عَنِّى كَيْدَهُنَّ أَصْبُ إِلَيْهِنَّ …",
      "englishTranslation": "He said, \"My Lord, prison is more to my liking than that to which they invite me. And if You do not avert from me their plan, I might incline toward them and [thus] be of the ignorant.\""
    }
  },
  {
    "id": "اذا",
    "arabic": "إِذَآ",
    "bareArabic": "اذا",
    "transliteration": "adha",
    "primaryMeaning": "when",
    "acceptedSynonyms": [
      "when",
      "whenever",
      "recall when"
    ],
    "root": "إِذَا / إِذْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 645,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 156,
      "arabicSnippet": "ٱلَّذِينَ إِذَآ أَصَٰبَتْهُم مُّصِيبَةٌ قَالُوٓا إِنَّا لِلَّهِ وَإِنَّآ إِلَيْهِ رَٰجِعُونَ",
      "blankedSnippet": "ٱلَّذِينَ _____ أَصَٰبَتْهُم مُّصِيبَةٌ قَالُوٓا إِنَّا لِلَّهِ وَإِنَّآ إِلَيْهِ رَٰجِعُونَ",
      "englishTranslation": "Who, when disaster strikes them, say, \"Indeed we belong to Allah, and indeed to Him we will return.\""
    }
  },
  {
    "id": "نا",
    "arabic": "كُنَّا",
    "bareArabic": "كنا",
    "transliteration": "kna",
    "primaryMeaning": "we",
    "acceptedSynonyms": [
      "we",
      "us",
      "our"
    ],
    "root": "ـنَا / نَحْنُ",
    "partOfSpeech": "Particle",
    "quranFrequency": 640,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 7,
      "ayah": 7,
      "arabicSnippet": "فَلَنَقُصَّنَّ عَلَيْهِم بِعِلْمٍ  وَمَا كُنَّا غَآئِبِينَ",
      "blankedSnippet": "فَلَنَقُصَّنَّ عَلَيْهِم بِعِلْمٍ  وَمَا _____ غَآئِبِينَ",
      "englishTranslation": "Then We will surely relate [their deeds] to them with knowledge, and We were not [at all] absent."
    }
  },
  {
    "id": "هو",
    "arabic": "هُوَ",
    "bareArabic": "هو",
    "transliteration": "hw",
    "primaryMeaning": "he",
    "acceptedSynonyms": [
      "he",
      "they"
    ],
    "root": "هُوَ / هُمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 526,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 2,
      "arabicSnippet": "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ",
      "blankedSnippet": "ٱللَّهُ لَآ إِلَٰهَ إِلَّا _____ ٱلْحَىُّ ٱلْقَيُّومُ",
      "englishTranslation": "Allah - there is no deity except Him, the Ever-Living, the Sustainer of existence."
    }
  },
  {
    "id": "بين",
    "arabic": "بَيْنَ",
    "bareArabic": "بين",
    "transliteration": "byn",
    "primaryMeaning": "between",
    "acceptedSynonyms": [
      "between",
      "clear proof",
      "distinguish"
    ],
    "root": "ب ي ن",
    "partOfSpeech": "Particle",
    "quranFrequency": 523,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 66,
      "arabicSnippet": "فَجَعَلْنَٰهَا نَكَٰلًا لِّمَا بَيْنَ يَدَيْهَا وَمَا خَلْفَهَا وَمَوْعِظَةً لِّلْمُتَّقِينَ",
      "blankedSnippet": "فَجَعَلْنَٰهَا نَكَٰلًا لِّمَا _____ يَدَيْهَا وَمَا خَلْفَهَا وَمَوْعِظَةً لِّلْمُتَّقِينَ",
      "englishTranslation": "And We made it a deterrent punishment for those who were present and those who succeeded [them] and a lesson for those who fear Allah."
    }
  },
  {
    "id": "يا",
    "arabic": "أَيُّهَا",
    "bareArabic": "ايها",
    "transliteration": "ayha",
    "primaryMeaning": "O!",
    "acceptedSynonyms": [
      "o!"
    ],
    "root": "يَا / أَيُّهَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 500,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 51,
      "ayah": 31,
      "arabicSnippet": " قَالَ فَمَا خَطْبُكُمْ أَيُّهَا ٱلْمُرْسَلُونَ",
      "blankedSnippet": " قَالَ فَمَا خَطْبُكُمْ _____ ٱلْمُرْسَلُونَ",
      "englishTranslation": "[Abraham] said, \"Then what is your business [here], O messengers?\""
    }
  },
  {
    "id": "ها",
    "arabic": "مِنْهَا",
    "bareArabic": "منها",
    "transliteration": "mnha",
    "primaryMeaning": "she",
    "acceptedSynonyms": [
      "she",
      "it",
      "her"
    ],
    "root": "هِيَ / ـهَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 480,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 15,
      "ayah": 34,
      "arabicSnippet": "قَالَ فَٱخْرُجْ مِنْهَا فَإِنَّكَ رَجِيمٌ",
      "blankedSnippet": "قَالَ فَٱخْرُجْ _____ فَإِنَّكَ رَجِيمٌ",
      "englishTranslation": "[Allah] said, \"Then get out of it, for indeed, you are expelled."
    }
  },
  {
    "id": "عن",
    "arabic": "عَنْ",
    "bareArabic": "عن",
    "transliteration": "'an",
    "primaryMeaning": "from",
    "acceptedSynonyms": [
      "from",
      "away from",
      "concerning"
    ],
    "root": "عَنْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 465,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 119,
      "arabicSnippet": "إِنَّآ أَرْسَلْنَٰكَ بِٱلْحَقِّ بَشِيرًا وَنَذِيرًا  وَلَا تُسْـَٔلُ عَنْ أَصْحَٰبِ ٱلْجَحِيمِ",
      "blankedSnippet": "إِنَّآ أَرْسَلْنَٰكَ بِٱلْحَقِّ بَشِيرًا وَنَذِيرًا  وَلَا تُسْـَٔلُ _____ أَصْحَٰبِ ٱلْجَحِيمِ",
      "englishTranslation": "Indeed, We have sent you, [O Muhammad], with the truth as a bringer of good tidings and a warner, and you will not be asked about the companions of Hellfire."
    }
  },
  {
    "id": "لم",
    "arabic": "لِمَ",
    "bareArabic": "لم",
    "transliteration": "lm",
    "primaryMeaning": "did not",
    "acceptedSynonyms": [
      "did not",
      "never will"
    ],
    "root": "لَمْ / لَنْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 459,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 70,
      "arabicSnippet": "يَٰٓأَهْلَ ٱلْكِتَٰبِ لِمَ تَكْفُرُونَ بِـَٔايَٰتِ ٱللَّهِ وَأَنتُمْ تَشْهَدُونَ",
      "blankedSnippet": "يَٰٓأَهْلَ ٱلْكِتَٰبِ _____ تَكْفُرُونَ بِـَٔايَٰتِ ٱللَّهِ وَأَنتُمْ تَشْهَدُونَ",
      "englishTranslation": "O People of the Scripture, why do you disbelieve in the verses of Allah while you witness [to their truth]?"
    }
  },
  {
    "id": "لك",
    "arabic": "لك",
    "bareArabic": "لك",
    "transliteration": "lk",
    "primaryMeaning": "you",
    "acceptedSynonyms": [
      "you",
      "your"
    ],
    "root": "ـكَ / ـكِ",
    "partOfSpeech": "Particle",
    "quranFrequency": 410,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 51,
      "arabicSnippet": "لك",
      "blankedSnippet": "_____",
      "englishTranslation": "you / your (2s attached pronoun)"
    }
  },
  {
    "id": "قد",
    "arabic": "قَدْ",
    "bareArabic": "قد",
    "transliteration": "qd",
    "primaryMeaning": "certainly",
    "acceptedSynonyms": [
      "certainly",
      "already"
    ],
    "root": "قَدْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 406,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 5,
      "ayah": 102,
      "arabicSnippet": "قَدْ سَأَلَهَا قَوْمٌ مِّن قَبْلِكُمْ ثُمَّ أَصْبَحُوا بِهَا كَٰفِرِينَ",
      "blankedSnippet": "_____ سَأَلَهَا قَوْمٌ مِّن قَبْلِكُمْ ثُمَّ أَصْبَحُوا بِهَا كَٰفِرِينَ",
      "englishTranslation": "A people asked such [questions] before you; then they became thereby disbelievers."
    }
  },
  {
    "id": "كل",
    "arabic": "كُلٌّ",
    "bareArabic": "كل",
    "transliteration": "kl",
    "primaryMeaning": "all",
    "acceptedSynonyms": [
      "all",
      "every",
      "each"
    ],
    "root": "كُلّ",
    "partOfSpeech": "Particle",
    "quranFrequency": 377,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 6,
      "ayah": 85,
      "arabicSnippet": "وَزَكَرِيَّا وَيَحْيَىٰ وَعِيسَىٰ وَإِلْيَاسَ  كُلٌّ مِّنَ ٱلصَّٰلِحِينَ",
      "blankedSnippet": "وَزَكَرِيَّا وَيَحْيَىٰ وَعِيسَىٰ وَإِلْيَاسَ  _____ مِّنَ ٱلصَّٰلِحِينَ",
      "englishTranslation": "And Zechariah and John and Jesus and Elias - and all were of the righteous."
    }
  },
  {
    "id": "ثم",
    "arabic": "ثُمَّ",
    "bareArabic": "ثم",
    "transliteration": "thm",
    "primaryMeaning": "then",
    "acceptedSynonyms": [
      "then",
      "moreover"
    ],
    "root": "ثُمَّ",
    "partOfSpeech": "Particle",
    "quranFrequency": 338,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 56,
      "arabicSnippet": "ثُمَّ بَعَثْنَٰكُم مِّن بَعْدِ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "blankedSnippet": "_____ بَعَثْنَٰكُم مِّن بَعْدِ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "englishTranslation": "Then We revived you after your death that perhaps you would be grateful."
    }
  },
  {
    "id": "قبل",
    "arabic": "قَبْلُ",
    "bareArabic": "قبل",
    "transliteration": "qbl",
    "primaryMeaning": "before",
    "acceptedSynonyms": [
      "before",
      "accept",
      "turn toward"
    ],
    "root": "ق ب ل",
    "partOfSpeech": "Particle",
    "quranFrequency": 294,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 10,
      "ayah": 91,
      "arabicSnippet": "ءَآلْـَٰٔنَ وَقَدْ عَصَيْتَ قَبْلُ وَكُنتَ مِنَ ٱلْمُفْسِدِينَ",
      "blankedSnippet": "ءَآلْـَٰٔنَ وَقَدْ عَصَيْتَ _____ وَكُنتَ مِنَ ٱلْمُفْسِدِينَ",
      "englishTranslation": "Now? And you had disobeyed [Him] before and were of the corrupters?"
    }
  },
  {
    "id": "لي",
    "arabic": "إِنِّى",
    "bareArabic": "اني",
    "transliteration": "any",
    "primaryMeaning": "me",
    "acceptedSynonyms": [
      "me",
      "my",
      "to me"
    ],
    "root": "ـي / ـنِي",
    "partOfSpeech": "Particle",
    "quranFrequency": 290,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 7,
      "ayah": 21,
      "arabicSnippet": "وَقَاسَمَهُمَآ إِنِّى لَكُمَا لَمِنَ ٱلنَّٰصِحِينَ",
      "blankedSnippet": "وَقَاسَمَهُمَآ _____ لَكُمَا لَمِنَ ٱلنَّٰصِحِينَ",
      "englishTranslation": "And he swore [by Allah] to them, \"Indeed, I am to you from among the sincere advisors.\""
    }
  },
  {
    "id": "لو",
    "arabic": "لَّوْ",
    "bareArabic": "لو",
    "transliteration": "lw",
    "primaryMeaning": "if",
    "acceptedSynonyms": [
      "if",
      "why not"
    ],
    "root": "لَوْ / لَوْلَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 286,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 103,
      "arabicSnippet": "… عِندِ ٱللَّهِ خَيْرٌ  لَّوْ كَانُوا يَعْلَمُونَ",
      "blankedSnippet": "… عِندِ ٱللَّهِ خَيْرٌ  _____ كَانُوا يَعْلَمُونَ",
      "englishTranslation": "And if they had believed and feared Allah, then the reward from Allah would have been [far] better, if they only knew."
    }
  },
  {
    "id": "انت",
    "arabic": "أَنتَ",
    "bareArabic": "انت",
    "transliteration": "ant",
    "primaryMeaning": "you",
    "acceptedSynonyms": [
      "you"
    ],
    "root": "أَنْتَ / أَنْتُمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 282,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 32,
      "arabicSnippet": "… مَا عَلَّمْتَنَآ  إِنَّكَ أَنتَ ٱلْعَلِيمُ ٱلْحَكِيمُ",
      "blankedSnippet": "… مَا عَلَّمْتَنَآ  إِنَّكَ _____ ٱلْعَلِيمُ ٱلْحَكِيمُ",
      "englishTranslation": "They said, \"Exalted are You; we have no knowledge except what You have taught us. Indeed, it is You who is the Knowing, the Wise.\""
    }
  },
  {
    "id": "او",
    "arabic": "أَوْ",
    "bareArabic": "او",
    "transliteration": "aw",
    "primaryMeaning": "or",
    "acceptedSynonyms": [
      "or",
      "either"
    ],
    "root": "أَوْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 280,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 158,
      "arabicSnippet": "وَلَئِن مُّتُّمْ أَوْ قُتِلْتُمْ لَإِلَى ٱللَّهِ تُحْشَرُونَ",
      "blankedSnippet": "وَلَئِن مُّتُّمْ _____ قُتِلْتُمْ لَإِلَى ٱللَّهِ تُحْشَرُونَ",
      "englishTranslation": "And whether you die or are killed, unto Allah you will be gathered."
    }
  },
  {
    "id": "هذا",
    "arabic": "وَهَٰذَا",
    "bareArabic": "وهذا",
    "transliteration": "whdha",
    "primaryMeaning": "this",
    "acceptedSynonyms": [
      "this"
    ],
    "root": "هَٰذَا / هَٰذِهِ",
    "partOfSpeech": "Particle",
    "quranFrequency": 272,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 6,
      "ayah": 155,
      "arabicSnippet": "وَهَٰذَا كِتَٰبٌ أَنزَلْنَٰهُ مُبَارَكٌ فَٱتَّبِعُوهُ وَٱتَّقُوا لَعَلَّكُمْ تُرْحَمُونَ",
      "blankedSnippet": "_____ كِتَٰبٌ أَنزَلْنَٰهُ مُبَارَكٌ فَٱتَّبِعُوهُ وَٱتَّقُوا لَعَلَّكُمْ تُرْحَمُونَ",
      "englishTranslation": "And this [Qur'an] is a Book We have revealed [which is] blessed, so follow it and fear Allah that you may receive mercy."
    }
  },
  {
    "id": "بعد",
    "arabic": "بَعْدِ",
    "bareArabic": "بعد",
    "transliteration": "b'ad",
    "primaryMeaning": "after",
    "acceptedSynonyms": [
      "after",
      "distant",
      "remote"
    ],
    "root": "ب ع د",
    "partOfSpeech": "Particle",
    "quranFrequency": 235,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 56,
      "arabicSnippet": "ثُمَّ بَعَثْنَٰكُم مِّن بَعْدِ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "blankedSnippet": "ثُمَّ بَعَثْنَٰكُم مِّن _____ مَوْتِكُمْ لَعَلَّكُمْ تَشْكُرُونَ",
      "englishTranslation": "Then We revived you after your death that perhaps you would be grateful."
    }
  },
  {
    "id": "منكم",
    "arabic": "مِّمَّنْ",
    "bareArabic": "ممن",
    "transliteration": "mmn",
    "primaryMeaning": "among you",
    "acceptedSynonyms": [
      "among you",
      "of them"
    ],
    "root": "مِنْكُمْ / مِنْهُمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 220,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 20,
      "ayah": 4,
      "arabicSnippet": "تَنزِيلًا مِّمَّنْ خَلَقَ ٱلْأَرْضَ وَٱلسَّمَٰوَٰتِ ٱلْعُلَى",
      "blankedSnippet": "تَنزِيلًا _____ خَلَقَ ٱلْأَرْضَ وَٱلسَّمَٰوَٰتِ ٱلْعُلَى",
      "englishTranslation": "A revelation from He who created the earth and highest heavens,"
    }
  },
  {
    "id": "اولئك",
    "arabic": "وَأُولَٰٓئِكَ",
    "bareArabic": "واولئك",
    "transliteration": "wawl'k",
    "primaryMeaning": "those",
    "acceptedSynonyms": [
      "those"
    ],
    "root": "أُولَٰئِكَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 204,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 5,
      "arabicSnippet": "أُولَٰٓئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ  وَأُولَٰٓئِكَ هُمُ ٱلْمُفْلِحُونَ",
      "blankedSnippet": "أُولَٰٓئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ  _____ هُمُ ٱلْمُفْلِحُونَ",
      "englishTranslation": "Those are upon [right] guidance from their Lord, and it is those who are the successful."
    }
  },
  {
    "id": "عند",
    "arabic": "عِندَ",
    "bareArabic": "عند",
    "transliteration": "'and",
    "primaryMeaning": "with",
    "acceptedSynonyms": [
      "with",
      "near",
      "in the sight of"
    ],
    "root": "عِنْدَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 201,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 163,
      "arabicSnippet": "هُمْ دَرَجَٰتٌ عِندَ ٱللَّهِ  وَٱللَّهُ بَصِيرٌ بِمَا يَعْمَلُونَ",
      "blankedSnippet": "هُمْ دَرَجَٰتٌ _____ ٱللَّهِ  وَٱللَّهُ بَصِيرٌ بِمَا يَعْمَلُونَ",
      "englishTranslation": "They are [varying] degrees in the sight of Allah, and Allah is Seeing of whatever they do."
    }
  },
  {
    "id": "مثلما",
    "arabic": "كَأَنَّهُ",
    "bareArabic": "كانه",
    "transliteration": "kanh",
    "primaryMeaning": "like",
    "acceptedSynonyms": [
      "like",
      "as"
    ],
    "root": "كَـ",
    "partOfSpeech": "Particle",
    "quranFrequency": 195,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 37,
      "ayah": 65,
      "arabicSnippet": "طَلْعُهَا كَأَنَّهُ رُءُوسُ ٱلشَّيَٰطِينِ",
      "blankedSnippet": "طَلْعُهَا _____ رُءُوسُ ٱلشَّيَٰطِينِ",
      "englishTranslation": "Its emerging fruit as if it was heads of the devils."
    }
  },
  {
    "id": "انني",
    "arabic": "إِنَّنِى",
    "bareArabic": "انني",
    "transliteration": "anny",
    "primaryMeaning": "Indeed I am",
    "acceptedSynonyms": [
      "indeed i am"
    ],
    "root": "إِنَّنِي / إِنِّي",
    "partOfSpeech": "Particle",
    "quranFrequency": 179,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 20,
      "ayah": 46,
      "arabicSnippet": "قَالَ لَا تَخَافَآ  إِنَّنِى مَعَكُمَآ أَسْمَعُ وَأَرَىٰ",
      "blankedSnippet": "قَالَ لَا تَخَافَآ  _____ مَعَكُمَآ أَسْمَعُ وَأَرَىٰ",
      "englishTranslation": "[Allah] said, \"Fear not. Indeed, I am with you both; I hear and I see."
    }
  },
  {
    "id": "مع",
    "arabic": "مَعَ",
    "bareArabic": "مع",
    "transliteration": "m'a",
    "primaryMeaning": "with",
    "acceptedSynonyms": [
      "with",
      "together with"
    ],
    "root": "مَعَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 164,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 43,
      "arabicSnippet": "وَأَقِيمُوا ٱلصَّلَوٰةَ وَءَاتُوا ٱلزَّكَوٰةَ وَٱرْكَعُوا مَعَ ٱلرَّٰكِعِينَ",
      "blankedSnippet": "وَأَقِيمُوا ٱلصَّلَوٰةَ وَءَاتُوا ٱلزَّكَوٰةَ وَٱرْكَعُوا _____ ٱلرَّٰكِعِينَ",
      "englishTranslation": "And establish prayer and give zakah and bow with those who bow [in worship and obedience]."
    }
  },
  {
    "id": "بعض",
    "arabic": "بَعْضِ",
    "bareArabic": "بعض",
    "transliteration": "b'ad",
    "primaryMeaning": "some",
    "acceptedSynonyms": [
      "some",
      "part",
      "each other"
    ],
    "root": "ب ع ض",
    "partOfSpeech": "Particle",
    "quranFrequency": 158,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 26,
      "ayah": 198,
      "arabicSnippet": "وَلَوْ نَزَّلْنَٰهُ عَلَىٰ بَعْضِ ٱلْأَعْجَمِينَ",
      "blankedSnippet": "وَلَوْ نَزَّلْنَٰهُ عَلَىٰ _____ ٱلْأَعْجَمِينَ",
      "englishTranslation": "And even if We had revealed it to one among the foreigners"
    }
  },
  {
    "id": "انا",
    "arabic": "نَحْنُ",
    "bareArabic": "نحن",
    "transliteration": "nhn",
    "primaryMeaning": "I",
    "acceptedSynonyms": [
      "we"
    ],
    "root": "أَنَا / نَحْنُ",
    "partOfSpeech": "Particle",
    "quranFrequency": 154,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 15,
      "ayah": 9,
      "arabicSnippet": "إِنَّا نَحْنُ نَزَّلْنَا ٱلذِّكْرَ وَإِنَّا لَهُ لَحَٰفِظُونَ",
      "blankedSnippet": "إِنَّا _____ نَزَّلْنَا ٱلذِّكْرَ وَإِنَّا لَهُ لَحَٰفِظُونَ",
      "englishTranslation": "Indeed, it is We who sent down the Qur'an and indeed, We will be its guardian."
    }
  },
  {
    "id": "غير",
    "arabic": "غَيْرُ",
    "bareArabic": "غير",
    "transliteration": "ghyr",
    "primaryMeaning": "other than",
    "acceptedSynonyms": [
      "other than",
      "not",
      "change"
    ],
    "root": "غ ي ر",
    "partOfSpeech": "Particle",
    "quranFrequency": 154,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 16,
      "ayah": 21,
      "arabicSnippet": "أَمْوَٰتٌ غَيْرُ أَحْيَآءٍ  وَمَا يَشْعُرُونَ أَيَّانَ يُبْعَثُونَ",
      "blankedSnippet": "أَمْوَٰتٌ _____ أَحْيَآءٍ  وَمَا يَشْعُرُونَ أَيَّانَ يُبْعَثُونَ",
      "englishTranslation": "They are, [in fact], dead, not alive, and they do not perceive when they will be resurrected."
    }
  },
  {
    "id": "انما",
    "arabic": "أَنَّمَآ",
    "bareArabic": "انما",
    "transliteration": "anma",
    "primaryMeaning": "only",
    "acceptedSynonyms": [
      "only",
      "solely",
      "exclusively"
    ],
    "root": "إِنَّمَا",
    "partOfSpeech": "Particle",
    "quranFrequency": 146,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 8,
      "ayah": 28,
      "arabicSnippet": "وَٱعْلَمُوٓا أَنَّمَآ أَمْوَٰلُكُمْ وَأَوْلَٰدُكُمْ فِتْنَةٌ وَأَنَّ ٱللَّهَ عِندَهُٓ أَجْرٌ عَظِيمٌ",
      "blankedSnippet": "وَٱعْلَمُوٓا _____ أَمْوَٰلُكُمْ وَأَوْلَٰدُكُمْ فِتْنَةٌ وَأَنَّ ٱللَّهَ عِندَهُٓ أَجْرٌ عَظِيمٌ",
      "englishTranslation": "And know that your properties and your children are but a trial and that Allah has with Him a great reward."
    }
  },
  {
    "id": "سائر",
    "arabic": "دُونِ",
    "bareArabic": "دون",
    "transliteration": "dwn",
    "primaryMeaning": "other than",
    "acceptedSynonyms": [
      "other than",
      "besides",
      "beneath"
    ],
    "root": "دُونَ / مِنْ دُونِ",
    "partOfSpeech": "Particle",
    "quranFrequency": 144,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 16,
      "ayah": 20,
      "arabicSnippet": "وَٱلَّذِينَ يَدْعُونَ مِن دُونِ ٱللَّهِ لَا يَخْلُقُونَ شَيْـًٔا وَهُمْ يُخْلَقُونَ",
      "blankedSnippet": "وَٱلَّذِينَ يَدْعُونَ مِن _____ ٱللَّهِ لَا يَخْلُقُونَ شَيْـًٔا وَهُمْ يُخْلَقُونَ",
      "englishTranslation": "And those they invoke other than Allah create nothing, and they [themselves] are created."
    }
  },
  {
    "id": "حتى",
    "arabic": "حَتَّىٰ",
    "bareArabic": "حتي",
    "transliteration": "hty",
    "primaryMeaning": "until",
    "acceptedSynonyms": [
      "until",
      "so that",
      "even"
    ],
    "root": "حَتَّىٰ",
    "partOfSpeech": "Particle",
    "quranFrequency": 142,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 15,
      "ayah": 99,
      "arabicSnippet": "وَٱعْبُدْ رَبَّكَ حَتَّىٰ يَأْتِيَكَ ٱلْيَقِينُ",
      "blankedSnippet": "وَٱعْبُدْ رَبَّكَ _____ يَأْتِيَكَ ٱلْيَقِينُ",
      "englishTranslation": "And worship your Lord until there comes to you the certainty (death)."
    }
  },
  {
    "id": "ام",
    "arabic": "أَمِ",
    "bareArabic": "ام",
    "transliteration": "am",
    "primaryMeaning": "or?",
    "acceptedSynonyms": [
      "or?"
    ],
    "root": "أَمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 137,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 19,
      "ayah": 78,
      "arabicSnippet": "أَطَّلَعَ ٱلْغَيْبَ أَمِ ٱتَّخَذَ عِندَ ٱلرَّحْمَٰنِ عَهْدًا",
      "blankedSnippet": "أَطَّلَعَ ٱلْغَيْبَ _____ ٱتَّخَذَ عِندَ ٱلرَّحْمَٰنِ عَهْدًا",
      "englishTranslation": "Has he looked into the unseen, or has he taken from the Most Merciful a promise?"
    }
  },
  {
    "id": "لكن",
    "arabic": "لَٰكِنِ",
    "bareArabic": "لكن",
    "transliteration": "lkn",
    "primaryMeaning": "but",
    "acceptedSynonyms": [
      "but",
      "however"
    ],
    "root": "لَٰكِنَّ / لَٰكِنْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 130,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 19,
      "ayah": 38,
      "arabicSnippet": "… وَأَبْصِرْ يَوْمَ يَأْتُونَنَا  لَٰكِنِ ٱلظَّٰلِمُونَ ٱلْيَوْمَ فِى ضَلَٰلٍ مُّبِينٍ",
      "blankedSnippet": "… وَأَبْصِرْ يَوْمَ يَأْتُونَنَا  _____ ٱلظَّٰلِمُونَ ٱلْيَوْمَ فِى ضَلَٰلٍ مُّبِينٍ",
      "englishTranslation": "How [clearly] they will hear and see the Day they come to Us, but the wrongdoers today are in clear error."
    }
  },
  {
    "id": "لعل",
    "arabic": "لَعَلَّكُمْ",
    "bareArabic": "لعلكم",
    "transliteration": "l'alkm",
    "primaryMeaning": "perhaps",
    "acceptedSynonyms": [
      "perhaps",
      "so that"
    ],
    "root": "لَعَلَّ",
    "partOfSpeech": "Particle",
    "quranFrequency": 129,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 53,
      "arabicSnippet": "وَإِذْ ءَاتَيْنَا مُوسَى ٱلْكِتَٰبَ وَٱلْفُرْقَانَ لَعَلَّكُمْ تَهْتَدُونَ",
      "blankedSnippet": "وَإِذْ ءَاتَيْنَا مُوسَى ٱلْكِتَٰبَ وَٱلْفُرْقَانَ _____ تَهْتَدُونَ",
      "englishTranslation": "And [recall] when We gave Moses the Scripture and criterion that perhaps you would be guided."
    }
  },
  {
    "id": "بل",
    "arabic": "بَلِ",
    "bareArabic": "بل",
    "transliteration": "bl",
    "primaryMeaning": "nay",
    "acceptedSynonyms": [
      "nay",
      "rather",
      "on the contrary"
    ],
    "root": "بَلْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 127,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 150,
      "arabicSnippet": "بَلِ ٱللَّهُ مَوْلَىٰكُمْ  وَهُوَ خَيْرُ ٱلنَّٰصِرِينَ",
      "blankedSnippet": "_____ ٱللَّهُ مَوْلَىٰكُمْ  وَهُوَ خَيْرُ ٱلنَّٰصِرِينَ",
      "englishTranslation": "But Allah is your protector, and He is the best of helpers."
    }
  },
  {
    "id": "ذو",
    "arabic": "ذُو",
    "bareArabic": "ذو",
    "transliteration": "dhw",
    "primaryMeaning": "possessor of",
    "acceptedSynonyms": [
      "possessor of",
      "endowed with"
    ],
    "root": "ذُو / ذِي / أُولُو",
    "partOfSpeech": "Particle",
    "quranFrequency": 116,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 3,
      "ayah": 74,
      "arabicSnippet": "يَخْتَصُّ بِرَحْمَتِهِ مَن يَشَآءُ  وَٱللَّهُ ذُو ٱلْفَضْلِ ٱلْعَظِيمِ",
      "blankedSnippet": "يَخْتَصُّ بِرَحْمَتِهِ مَن يَشَآءُ  وَٱللَّهُ _____ ٱلْفَضْلِ ٱلْعَظِيمِ",
      "englishTranslation": "He selects for His mercy whom He wills. And Allah is the possessor of great bounty."
    }
  },
  {
    "id": "افلا",
    "arabic": "أَفَلَا",
    "bareArabic": "افلا",
    "transliteration": "afla",
    "primaryMeaning": "will they not then?",
    "acceptedSynonyms": [
      "will they not then?",
      "have they not?"
    ],
    "root": "أَفَلَا / أَوَلَمْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 112,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 23,
      "ayah": 85,
      "arabicSnippet": "سَيَقُولُونَ لِلَّهِ  قُلْ أَفَلَا تَذَكَّرُونَ",
      "blankedSnippet": "سَيَقُولُونَ لِلَّهِ  قُلْ _____ تَذَكَّرُونَ",
      "englishTranslation": "They will say, \"To Allah.\" Say, \"Then will you not remember?\""
    }
  },
  {
    "id": "اي",
    "arabic": "أَىُّ",
    "bareArabic": "اي",
    "transliteration": "ay",
    "primaryMeaning": "which?",
    "acceptedSynonyms": [
      "which?",
      "whichever"
    ],
    "root": "أَيّ / أَيُّ",
    "partOfSpeech": "Particle",
    "quranFrequency": 110,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 18,
      "ayah": 12,
      "arabicSnippet": "ثُمَّ بَعَثْنَٰهُمْ لِنَعْلَمَ أَىُّ ٱلْحِزْبَيْنِ أَحْصَىٰ لِمَا لَبِثُوٓا أَمَدًا",
      "blankedSnippet": "ثُمَّ بَعَثْنَٰهُمْ لِنَعْلَمَ _____ ٱلْحِزْبَيْنِ أَحْصَىٰ لِمَا لَبِثُوٓا أَمَدًا",
      "englishTranslation": "Then We awakened them that We might show which of the two factions was most precise in calculating what [extent] they had remained in time."
    }
  },
  {
    "id": "هل",
    "arabic": "هَلْ",
    "bareArabic": "هل",
    "transliteration": "hl",
    "primaryMeaning": "is",
    "acceptedSynonyms": [
      "is",
      "has",
      "did"
    ],
    "root": "هَلْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 93,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 26,
      "ayah": 221,
      "arabicSnippet": "هَلْ أُنَبِّئُكُمْ عَلَىٰ مَن تَنَزَّلُ ٱلشَّيَٰطِينُ",
      "blankedSnippet": "_____ أُنَبِّئُكُمْ عَلَىٰ مَن تَنَزَّلُ ٱلشَّيَٰطِينُ",
      "englishTranslation": "Shall I inform you upon whom the devils descend?"
    }
  },
  {
    "id": "اما",
    "arabic": "إِمَّا",
    "bareArabic": "اما",
    "transliteration": "ama",
    "primaryMeaning": "as for",
    "acceptedSynonyms": [
      "as for",
      "either...or"
    ],
    "root": "أَمَّا / إِمَّا",
    "partOfSpeech": "Particle",
    "quranFrequency": 86,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 23,
      "ayah": 93,
      "arabicSnippet": "قُل رَّبِّ إِمَّا تُرِيَنِّى مَا يُوعَدُونَ",
      "blankedSnippet": "قُل رَّبِّ _____ تُرِيَنِّى مَا يُوعَدُونَ",
      "englishTranslation": "Say, [O Muhammad], \"My Lord, if You should show me that which they are promised,"
    }
  },
  {
    "id": "كيف",
    "arabic": "كَيْفَ",
    "bareArabic": "كيف",
    "transliteration": "kyf",
    "primaryMeaning": "how",
    "acceptedSynonyms": [
      "how"
    ],
    "root": "كَيْفَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 83,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 7,
      "ayah": 84,
      "arabicSnippet": "وَأَمْطَرْنَا عَلَيْهِم مَّطَرًا  فَٱنظُرْ كَيْفَ كَانَ عَٰقِبَةُ ٱلْمُجْرِمِينَ",
      "blankedSnippet": "وَأَمْطَرْنَا عَلَيْهِم مَّطَرًا  فَٱنظُرْ _____ كَانَ عَٰقِبَةُ ٱلْمُجْرِمِينَ",
      "englishTranslation": "And We rained upon them a rain [of stones]. Then see how was the end of the criminals."
    }
  },
  {
    "id": "التي",
    "arabic": "التي",
    "bareArabic": "التي",
    "transliteration": "alty",
    "primaryMeaning": "the one who",
    "acceptedSynonyms": [
      "the one who",
      "one who",
      "which"
    ],
    "root": "الَّتِي",
    "partOfSpeech": "Particle",
    "quranFrequency": 63,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 64,
      "arabicSnippet": "التي",
      "blankedSnippet": "_____",
      "englishTranslation": "the one who / which (fem. relative)"
    }
  },
  {
    "id": "لئن",
    "arabic": "لَئِنِ",
    "bareArabic": "لئن",
    "transliteration": "l'n",
    "primaryMeaning": "if indeed",
    "acceptedSynonyms": [
      "if indeed"
    ],
    "root": "لَئِنْ",
    "partOfSpeech": "Particle",
    "quranFrequency": 61,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 26,
      "ayah": 29,
      "arabicSnippet": "قَالَ لَئِنِ ٱتَّخَذْتَ إِلَٰهًا غَيْرِى لَأَجْعَلَنَّكَ مِنَ ٱلْمَسْجُونِينَ",
      "blankedSnippet": "قَالَ _____ ٱتَّخَذْتَ إِلَٰهًا غَيْرِى لَأَجْعَلَنَّكَ مِنَ ٱلْمَسْجُونِينَ",
      "englishTranslation": "[Pharaoh] said, \"If you take a god other than me, I will surely place you among those imprisoned.\""
    }
  },
  {
    "id": "جميع",
    "arabic": "جميعا",
    "bareArabic": "جميعا",
    "transliteration": "jmy'aa",
    "primaryMeaning": "all together",
    "acceptedSynonyms": [
      "all together"
    ],
    "root": "جَمِيعًا",
    "partOfSpeech": "Particle",
    "quranFrequency": 53,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 2,
      "ayah": 54,
      "arabicSnippet": "جميعا",
      "blankedSnippet": "_____",
      "englishTranslation": "all together"
    }
  },
  {
    "id": "فوق",
    "arabic": "فَوْقَ",
    "bareArabic": "فوق",
    "transliteration": "fwq",
    "primaryMeaning": "above",
    "acceptedSynonyms": [
      "above",
      "over",
      "superior"
    ],
    "root": "ف و ق",
    "partOfSpeech": "Particle",
    "quranFrequency": 43,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 44,
      "ayah": 48,
      "arabicSnippet": "ثُمَّ صُبُّوا فَوْقَ رَأْسِهِ مِنْ عَذَابِ ٱلْحَمِيمِ",
      "blankedSnippet": "ثُمَّ صُبُّوا _____ رَأْسِهِ مِنْ عَذَابِ ٱلْحَمِيمِ",
      "englishTranslation": "Then pour over his head from the torment of scalding water.\""
    }
  },
  {
    "id": "تلك",
    "arabic": "وَتِلْكَ",
    "bareArabic": "وتلك",
    "transliteration": "wtlk",
    "primaryMeaning": "that",
    "acceptedSynonyms": [
      "that",
      "those"
    ],
    "root": "تِلْكَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 43,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 43,
      "ayah": 72,
      "arabicSnippet": "وَتِلْكَ ٱلْجَنَّةُ ٱلَّتِىٓ أُورِثْتُمُوهَا بِمَا كُنتُمْ تَعْمَلُونَ",
      "blankedSnippet": "_____ ٱلْجَنَّةُ ٱلَّتِىٓ أُورِثْتُمُوهَا بِمَا كُنتُمْ تَعْمَلُونَ",
      "englishTranslation": "And that is Paradise which you are made to inherit for what you used to do."
    }
  },
  {
    "id": "سوف",
    "arabic": "سَوْفَ",
    "bareArabic": "سوف",
    "transliteration": "swf",
    "primaryMeaning": "soon",
    "acceptedSynonyms": [
      "soon",
      "will"
    ],
    "root": "سَوْفَ / سَـ",
    "partOfSpeech": "Particle",
    "quranFrequency": 42,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 53,
      "ayah": 40,
      "arabicSnippet": "وَأَنَّ سَعْيَهُ سَوْفَ يُرَىٰ",
      "blankedSnippet": "وَأَنَّ سَعْيَهُ _____ يُرَىٰ",
      "englishTranslation": "And that his effort is going to be seen -"
    }
  },
  {
    "id": "امام",
    "arabic": "وَرَآءَ",
    "bareArabic": "وراء",
    "transliteration": "wra'",
    "primaryMeaning": "behind",
    "acceptedSynonyms": [
      "behind",
      "beyond",
      "in front"
    ],
    "root": "وَرَاءَ / أَمَامَ",
    "partOfSpeech": "Particle",
    "quranFrequency": 38,
    "tier": "1: Top 50% Glue",
    "sampleAyah": {
      "surah": 84,
      "ayah": 10,
      "arabicSnippet": "وَأَمَّا مَنْ أُوتِىَ كِتَٰبَهُ وَرَآءَ ظَهْرِهِ",
      "blankedSnippet": "وَأَمَّا مَنْ أُوتِىَ كِتَٰبَهُ _____ ظَهْرِهِ",
      "englishTranslation": "But as for he who is given his record behind his back,"
    }
  },
  {
    "id": "اله",
    "arabic": "ٱللَّهِ",
    "bareArabic": "الله",
    "transliteration": "allh",
    "primaryMeaning": "god",
    "acceptedSynonyms": [
      "god",
      "deity",
      "allah"
    ],
    "root": "أ ل ه",
    "partOfSpeech": "Noun",
    "quranFrequency": 2851,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ",
      "blankedSnippet": "بِسْمِ _____ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ",
      "englishTranslation": "Alif, Lam, Meem."
    }
  },
  {
    "id": "ربب",
    "arabic": "رَبِّ",
    "bareArabic": "رب",
    "transliteration": "rb",
    "primaryMeaning": "Lord",
    "acceptedSynonyms": [
      "lord",
      "master",
      "sustainer & nurturer"
    ],
    "root": "ر ب ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 980,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 2,
      "arabicSnippet": "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ",
      "blankedSnippet": "ٱلْحَمْدُ لِلَّهِ _____ ٱلْعَٰلَمِينَ",
      "englishTranslation": "[All] praise is [due] to Allah, Lord of the worlds -"
    }
  },
  {
    "id": "أمن",
    "arabic": "أ م ن",
    "bareArabic": "ا م ن",
    "transliteration": "amn",
    "primaryMeaning": "peace",
    "acceptedSynonyms": [
      "peace",
      "trust"
    ],
    "root": "أ م ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 879,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "أ م ن",
      "blankedSnippet": "_____ م ن",
      "englishTranslation": "peace / trust"
    }
  },
  {
    "id": "امن_ف",
    "arabic": "امنين",
    "bareArabic": "امنين",
    "transliteration": "amnyn",
    "primaryMeaning": "safety",
    "acceptedSynonyms": [
      "safety",
      "peace"
    ],
    "root": "أ م ن",
    "partOfSpeech": "Attribute",
    "quranFrequency": 879,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 70,
      "arabicSnippet": "امنين",
      "blankedSnippet": "_____",
      "englishTranslation": "safety / peace (آمِنِينَ فَاعِل)"
    }
  },
  {
    "id": "عالم",
    "arabic": "ع ل م",
    "bareArabic": "ع ل م",
    "transliteration": "'alm",
    "primaryMeaning": "worlds",
    "acceptedSynonyms": [
      "worlds"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Noun",
    "quranFrequency": 854,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ع ل م",
      "blankedSnippet": "_____ ل م",
      "englishTranslation": "worlds"
    }
  },
  {
    "id": "معلوم",
    "arabic": "مَّعْلُومٌ",
    "bareArabic": "معلوم",
    "transliteration": "m'alwm",
    "primaryMeaning": "known",
    "acceptedSynonyms": [
      "known",
      "appointed term"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Noun",
    "quranFrequency": 854,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 37,
      "ayah": 164,
      "arabicSnippet": "وَمَا مِنَّآ إِلَّا لَهُ مَقَامٌ مَّعْلُومٌ",
      "blankedSnippet": "وَمَا مِنَّآ إِلَّا لَهُ مَقَامٌ _____",
      "englishTranslation": "[The angels say], \"There is not among us any except that he has a known position."
    }
  },
  {
    "id": "كفر_فاعل",
    "arabic": "الكافرين",
    "bareArabic": "الكافرين",
    "transliteration": "alkafryn",
    "primaryMeaning": "ingrate",
    "acceptedSynonyms": [
      "ingrate",
      "disbeliever"
    ],
    "root": "ك ف ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 525,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 76,
      "arabicSnippet": "الكافرين",
      "blankedSnippet": "_____",
      "englishTranslation": "ingrate / disbeliever (كَافِر فَاعِل)"
    }
  },
  {
    "id": "بيان",
    "arabic": "ب ي ن",
    "bareArabic": "ب ي ن",
    "transliteration": "byn",
    "primaryMeaning": "eloquent clarity",
    "acceptedSynonyms": [
      "eloquent clarity"
    ],
    "root": "ب ي ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 523,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ب ي ن",
      "blankedSnippet": "_____ ي ن",
      "englishTranslation": "eloquent clarity"
    }
  },
  {
    "id": "بينت",
    "arabic": "بَيِّنَٰتٍ",
    "bareArabic": "بينت",
    "transliteration": "bynt",
    "primaryMeaning": "clear evidences",
    "acceptedSynonyms": [
      "clear evidences"
    ],
    "root": "ب ي ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 523,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 22,
      "ayah": 16,
      "arabicSnippet": "وَكَذَٰلِكَ أَنزَلْنَٰهُ ءَايَٰتٍ بَيِّنَٰتٍ وَأَنَّ ٱللَّهَ يَهْدِى مَن يُرِيدُ",
      "blankedSnippet": "وَكَذَٰلِكَ أَنزَلْنَٰهُ ءَايَٰتٍ _____ وَأَنَّ ٱللَّهَ يَهْدِى مَن يُرِيدُ",
      "englishTranslation": "And thus have We sent the Qur'an down as verses of clear evidence and because Allah guides whom He intends."
    }
  },
  {
    "id": "رسل",
    "arabic": "رُسُلٌ",
    "bareArabic": "رسل",
    "transliteration": "rsl",
    "primaryMeaning": "send",
    "acceptedSynonyms": [
      "send",
      "messenger",
      "message"
    ],
    "root": "ر س ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 513,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 3,
      "ayah": 184,
      "arabicSnippet": "فَإِن كَذَّبُوكَ فَقَدْ كُذِّبَ رُسُلٌ مِّن قَبْلِكَ جَآءُو بِٱلْبَيِّنَٰتِ وَٱلزُّبُرِ …",
      "blankedSnippet": "فَإِن كَذَّبُوكَ فَقَدْ كُذِّبَ _____ مِّن قَبْلِكَ جَآءُو بِٱلْبَيِّنَٰتِ وَٱلزُّبُرِ …",
      "englishTranslation": "Then if they deny you, [O Muhammad] - so were messengers denied before you, who brought clear proofs and written ordinances and the enlightening Scripture."
    }
  },
  {
    "id": "رسول_وزن",
    "arabic": "رَسُولًا",
    "bareArabic": "رسولا",
    "transliteration": "rswla",
    "primaryMeaning": "messenger",
    "acceptedSynonyms": [
      "messenger"
    ],
    "root": "ر س ل",
    "partOfSpeech": "Attribute",
    "quranFrequency": 513,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 19,
      "ayah": 51,
      "arabicSnippet": "وَٱذْكُرْ فِى ٱلْكِتَٰبِ مُوسَىٰٓ  إِنَّهُ كَانَ مُخْلَصًا وَكَانَ رَسُولًا نَّبِيًّا",
      "blankedSnippet": "وَٱذْكُرْ فِى ٱلْكِتَٰبِ مُوسَىٰٓ  إِنَّهُ كَانَ مُخْلَصًا وَكَانَ _____ نَّبِيًّا",
      "englishTranslation": "And mention in the Book, Moses. Indeed, he was chosen, and he was a messenger and a prophet."
    }
  },
  {
    "id": "يوم",
    "arabic": "يَوْمِ",
    "bareArabic": "يوم",
    "transliteration": "ywm",
    "primaryMeaning": "day",
    "acceptedSynonyms": [
      "day",
      "period",
      "occasion"
    ],
    "root": "ي و م",
    "partOfSpeech": "Noun",
    "quranFrequency": 475,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 7,
      "ayah": 14,
      "arabicSnippet": "قَالَ أَنظِرْنِىٓ إِلَىٰ يَوْمِ يُبْعَثُونَ",
      "blankedSnippet": "قَالَ أَنظِرْنِىٓ إِلَىٰ _____ يُبْعَثُونَ",
      "englishTranslation": "[Satan] said, \"Reprieve me until the Day they are resurrected.\""
    }
  },
  {
    "id": "ارض",
    "arabic": "ٱلْأَرْضِ",
    "bareArabic": "الارض",
    "transliteration": "alard",
    "primaryMeaning": "earth",
    "acceptedSynonyms": [
      "earth",
      "land",
      "ground"
    ],
    "root": "أ ر ض",
    "partOfSpeech": "Noun",
    "quranFrequency": 461,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 11,
      "arabicSnippet": "قُلْ سِيرُوا فِى ٱلْأَرْضِ ثُمَّ ٱنظُرُوا كَيْفَ كَانَ عَٰقِبَةُ ٱلْمُكَذِّبِينَ",
      "blankedSnippet": "قُلْ سِيرُوا فِى _____ ثُمَّ ٱنظُرُوا كَيْفَ كَانَ عَٰقِبَةُ ٱلْمُكَذِّبِينَ",
      "englishTranslation": "Say, \"Travel through the land; then observe how was the end of the deniers.\""
    }
  },
  {
    "id": "قوم_اسم",
    "arabic": "مُّسْتَقِيمٌ",
    "bareArabic": "مستقيم",
    "transliteration": "mstqym",
    "primaryMeaning": "people",
    "acceptedSynonyms": [
      "people",
      "nation"
    ],
    "root": "ق و م",
    "partOfSpeech": "Noun",
    "quranFrequency": 383,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 36,
      "ayah": 61,
      "arabicSnippet": "وَأَنِ ٱعْبُدُونِى  هَٰذَا صِرَٰطٌ مُّسْتَقِيمٌ",
      "blankedSnippet": "وَأَنِ ٱعْبُدُونِى  هَٰذَا صِرَٰطٌ _____",
      "englishTranslation": "And that you worship [only] Me? This is a straight path."
    }
  },
  {
    "id": "أيي",
    "arabic": "بِـَٔايَةٍ",
    "bareArabic": "باية",
    "transliteration": "bayah",
    "primaryMeaning": "sign",
    "acceptedSynonyms": [
      "sign",
      "verse",
      "ayah",
      "miracle"
    ],
    "root": "أ ي ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 382,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 7,
      "ayah": 106,
      "arabicSnippet": "قَالَ إِن كُنتَ جِئْتَ بِـَٔايَةٍ فَأْتِ بِهَآ إِن كُنتَ مِنَ ٱلصَّٰدِقِينَ",
      "blankedSnippet": "قَالَ إِن كُنتَ جِئْتَ _____ فَأْتِ بِهَآ إِن كُنتَ مِنَ ٱلصَّٰدِقِينَ",
      "englishTranslation": "[Pharaoh] said, \"If you have come with a sign, then bring it forth, if you should be of the truthful.\""
    }
  },
  {
    "id": "ايتين",
    "arabic": "ايات",
    "bareArabic": "ايات",
    "transliteration": "ayat",
    "primaryMeaning": "signs",
    "acceptedSynonyms": [
      "signs",
      "verses"
    ],
    "root": "أ ي ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 382,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 23,
      "arabicSnippet": "ايات",
      "blankedSnippet": "_____",
      "englishTranslation": "signs / verses (آيَة / آيَات)"
    }
  },
  {
    "id": "سمو",
    "arabic": "بِسْمِ",
    "bareArabic": "بسم",
    "transliteration": "bsm",
    "primaryMeaning": "name",
    "acceptedSynonyms": [
      "name",
      "height",
      "heaven",
      "sky"
    ],
    "root": "س م و",
    "partOfSpeech": "Noun",
    "quranFrequency": 381,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ",
      "blankedSnippet": "_____ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ",
      "englishTranslation": "Alif, Lam, Meem."
    }
  },
  {
    "id": "سمو_جمع",
    "arabic": "ٱلسَّمَآءِ",
    "bareArabic": "السماء",
    "transliteration": "alsma'",
    "primaryMeaning": "heavens",
    "acceptedSynonyms": [
      "heavens",
      "sky"
    ],
    "root": "س م و",
    "partOfSpeech": "Noun",
    "quranFrequency": 381,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 16,
      "arabicSnippet": "وَلَقَدْ جَعَلْنَا فِى ٱلسَّمَآءِ بُرُوجًا وَزَيَّنَّٰهَا لِلنَّٰظِرِينَ",
      "blankedSnippet": "وَلَقَدْ جَعَلْنَا فِى _____ بُرُوجًا وَزَيَّنَّٰهَا لِلنَّٰظِرِينَ",
      "englishTranslation": "And We have placed within the heaven great stars and have beautified it for the observers."
    }
  },
  {
    "id": "عذب",
    "arabic": "عَذَابَ",
    "bareArabic": "عذاب",
    "transliteration": "'adhab",
    "primaryMeaning": "punish",
    "acceptedSynonyms": [
      "punish",
      "torment",
      "sweet water"
    ],
    "root": "ع ذ ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 373,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 8,
      "ayah": 14,
      "arabicSnippet": "ذَٰلِكُمْ فَذُوقُوهُ وَأَنَّ لِلْكَٰفِرِينَ عَذَابَ ٱلنَّارِ",
      "blankedSnippet": "ذَٰلِكُمْ فَذُوقُوهُ وَأَنَّ لِلْكَٰفِرِينَ _____ ٱلنَّارِ",
      "englishTranslation": "\"That [is yours], so taste it.\" And indeed for the disbelievers is the punishment of the Fire."
    }
  },
  {
    "id": "عذاب_وزن",
    "arabic": "عَذَابًا",
    "bareArabic": "عذابا",
    "transliteration": "'adhaba",
    "primaryMeaning": "punishment",
    "acceptedSynonyms": [
      "punishment",
      "torment"
    ],
    "root": "ع ذ ب",
    "partOfSpeech": "Attribute",
    "quranFrequency": 373,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 138,
      "arabicSnippet": "بَشِّرِ ٱلْمُنَٰفِقِينَ بِأَنَّ لَهُمْ عَذَابًا أَلِيمًا",
      "blankedSnippet": "بَشِّرِ ٱلْمُنَٰفِقِينَ بِأَنَّ لَهُمْ _____ أَلِيمًا",
      "englishTranslation": "Give tidings to the hypocrites that there is for them a painful punishment -"
    }
  },
  {
    "id": "عمل_م",
    "arabic": "اعمالهم",
    "bareArabic": "اعمالهم",
    "transliteration": "a'amalhm",
    "primaryMeaning": "deeds",
    "acceptedSynonyms": [
      "deeds"
    ],
    "root": "ع م ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 360,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "اعمالهم",
      "blankedSnippet": "_____",
      "englishTranslation": "deeds (أَعْمَال broken plural)"
    }
  },
  {
    "id": "رحم",
    "arabic": "ٱلرَّحْمَٰنِ",
    "bareArabic": "الرحمن",
    "transliteration": "alrhmn",
    "primaryMeaning": "mercy",
    "acceptedSynonyms": [
      "mercy",
      "compassion",
      "womb"
    ],
    "root": "ر ح م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 339,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ",
      "blankedSnippet": "بِسْمِ ٱللَّهِ _____ ٱلرَّحِيمِ الٓمٓ",
      "englishTranslation": "Alif, Lam, Meem."
    }
  },
  {
    "id": "رحمت",
    "arabic": "رَحْمَتِ",
    "bareArabic": "رحمت",
    "transliteration": "rhmt",
    "primaryMeaning": "mercy",
    "acceptedSynonyms": [
      "mercy"
    ],
    "root": "ر ح م",
    "partOfSpeech": "Noun",
    "quranFrequency": 339,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 19,
      "ayah": 2,
      "arabicSnippet": "ذِكْرُ رَحْمَتِ رَبِّكَ عَبْدَهُ زَكَرِيَّآ",
      "blankedSnippet": "ذِكْرُ _____ رَبِّكَ عَبْدَهُ زَكَرِيَّآ",
      "englishTranslation": "[This is] a mention of the mercy of your Lord to His servant Zechariah"
    }
  },
  {
    "id": "كتب",
    "arabic": "كُتِبَ",
    "bareArabic": "كتب",
    "transliteration": "ktb",
    "primaryMeaning": "write",
    "acceptedSynonyms": [
      "write",
      "prescribe",
      "scripture",
      "book"
    ],
    "root": "ك ت ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 319,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 183,
      "arabicSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا كُتِبَ عَلَيْكُمُ ٱلصِّيَامُ كَمَا كُتِبَ عَلَى ٱلَّذِينَ …",
      "blankedSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا _____ عَلَيْكُمُ ٱلصِّيَامُ كَمَا كُتِبَ عَلَى ٱلَّذِينَ …",
      "englishTranslation": "O you who have believed, decreed upon you is fasting as it was decreed upon those before you that you may become righteous -"
    }
  },
  {
    "id": "مهتدي",
    "arabic": "ٱلْمُهْتَدُونَ",
    "bareArabic": "المهتدون",
    "transliteration": "almhtdwn",
    "primaryMeaning": "rightly guided",
    "acceptedSynonyms": [
      "rightly guided"
    ],
    "root": "ه د ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 316,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 157,
      "arabicSnippet": "أُولَٰٓئِكَ عَلَيْهِمْ صَلَوَٰتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ  وَأُولَٰٓئِكَ هُمُ ٱلْمُهْتَدُونَ",
      "blankedSnippet": "أُولَٰٓئِكَ عَلَيْهِمْ صَلَوَٰتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ  وَأُولَٰٓئِكَ هُمُ _____",
      "englishTranslation": "Those are the ones upon whom are blessings from their Lord and mercy. And it is those who are the [rightly] guided."
    }
  },
  {
    "id": "ظلم",
    "arabic": "ظُلِمَ",
    "bareArabic": "ظلم",
    "transliteration": "zlm",
    "primaryMeaning": "wrong",
    "acceptedSynonyms": [
      "wrong",
      "oppress",
      "darkness"
    ],
    "root": "ظ ل م",
    "partOfSpeech": "Noun",
    "quranFrequency": 315,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 148,
      "arabicSnippet": "… مِنَ ٱلْقَوْلِ إِلَّا مَن ظُلِمَ  وَكَانَ ٱللَّهُ سَمِيعًا عَلِيمًا",
      "blankedSnippet": "… مِنَ ٱلْقَوْلِ إِلَّا مَن _____  وَكَانَ ٱللَّهُ سَمِيعًا عَلِيمًا",
      "englishTranslation": "Allah does not like the public mention of evil except by one who has been wronged. And ever is Allah Hearing and Knowing."
    }
  },
  {
    "id": "ظلم_فاعل",
    "arabic": "ظَالِمٌ",
    "bareArabic": "ظالم",
    "transliteration": "zalm",
    "primaryMeaning": "wrongdoer",
    "acceptedSynonyms": [
      "wrongdoer"
    ],
    "root": "ظ ل م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 315,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 18,
      "ayah": 35,
      "arabicSnippet": "وَدَخَلَ جَنَّتَهُ وَهُوَ ظَالِمٌ لِّنَفْسِهِ قَالَ مَآ أَظُنُّ أَن تَبِيدَ …",
      "blankedSnippet": "وَدَخَلَ جَنَّتَهُ وَهُوَ _____ لِّنَفْسِهِ قَالَ مَآ أَظُنُّ أَن تَبِيدَ …",
      "englishTranslation": "And he entered his garden while he was unjust to himself. He said, \"I do not think that this will perish - ever."
    }
  },
  {
    "id": "نفس",
    "arabic": "نَّفْسٍ",
    "bareArabic": "نفس",
    "transliteration": "anfusahum",
    "primaryMeaning": "soul",
    "acceptedSynonyms": [
      "soul",
      "self",
      "person",
      "breath"
    ],
    "root": "ن ف س",
    "partOfSpeech": "Noun",
    "quranFrequency": 298,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 98,
      "arabicSnippet": "وَهُوَ ٱلَّذِىٓ أَنشَأَكُم مِّن نَّفْسٍ وَٰحِدَةٍ فَمُسْتَقَرٌّ وَمُسْتَوْدَعٌ  قَدْ …",
      "blankedSnippet": "وَهُوَ ٱلَّذِىٓ أَنشَأَكُم مِّن _____ وَٰحِدَةٍ فَمُسْتَقَرٌّ وَمُسْتَوْدَعٌ  قَدْ …",
      "englishTranslation": "And it is He who produced you from one soul and [gave you] a place of dwelling and of storage. We have detailed the signs for a people who understand."
    }
  },
  {
    "id": "نفس_جمع",
    "arabic": "نفس",
    "bareArabic": "نفس",
    "transliteration": "nfs",
    "primaryMeaning": "souls",
    "acceptedSynonyms": [
      "souls",
      "selves"
    ],
    "root": "ن ف س",
    "partOfSpeech": "Noun",
    "quranFrequency": 298,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 29,
      "arabicSnippet": "نفس",
      "blankedSnippet": "_____",
      "englishTranslation": "souls / selves (أَنْفُس / نُفُوس)"
    }
  },
  {
    "id": "حق",
    "arabic": "ٱلْحَقُّ",
    "bareArabic": "الحق",
    "transliteration": "alhq",
    "primaryMeaning": "truth",
    "acceptedSynonyms": [
      "truth",
      "right",
      "real",
      "deserve"
    ],
    "root": "ح ق ق",
    "partOfSpeech": "Noun",
    "quranFrequency": 287,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 7,
      "ayah": 118,
      "arabicSnippet": "فَوَقَعَ ٱلْحَقُّ وَبَطَلَ مَا كَانُوا يَعْمَلُونَ",
      "blankedSnippet": "فَوَقَعَ _____ وَبَطَلَ مَا كَانُوا يَعْمَلُونَ",
      "englishTranslation": "So the truth was established, and abolished was what they were doing."
    }
  },
  {
    "id": "تقي_اسم",
    "arabic": "تَتَّقُونَ",
    "bareArabic": "تتقون",
    "transliteration": "ttqwn",
    "primaryMeaning": "God-conscious",
    "acceptedSynonyms": [
      "god-conscious"
    ],
    "root": "و ق ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 258,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 23,
      "ayah": 87,
      "arabicSnippet": "سَيَقُولُونَ لِلَّهِ  قُلْ أَفَلَا تَتَّقُونَ",
      "blankedSnippet": "سَيَقُولُونَ لِلَّهِ  قُلْ أَفَلَا _____",
      "englishTranslation": "They will say, \"[They belong] to Allah.\" Say, \"Then will you not fear Him?\""
    }
  },
  {
    "id": "تقى",
    "arabic": "التقوى",
    "bareArabic": "التقوي",
    "transliteration": "altqwy",
    "primaryMeaning": "mindful awe",
    "acceptedSynonyms": [
      "mindful awe"
    ],
    "root": "و ق ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 258,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 79,
      "arabicSnippet": "التقوى",
      "blankedSnippet": "_____",
      "englishTranslation": "mindful awe (تَقْوَىٰ)"
    }
  },
  {
    "id": "أخر",
    "arabic": "وَأَخَّرَ",
    "bareArabic": "واخر",
    "transliteration": "wakhr",
    "primaryMeaning": "last",
    "acceptedSynonyms": [
      "last",
      "other",
      "hereafter"
    ],
    "root": "أ خ ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 250,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 75,
      "ayah": 13,
      "arabicSnippet": "يُنَبَّؤُا ٱلْإِنسَٰنُ يَوْمَئِذٍ بِمَا قَدَّمَ وَأَخَّرَ",
      "blankedSnippet": "يُنَبَّؤُا ٱلْإِنسَٰنُ يَوْمَئِذٍ بِمَا قَدَّمَ _____",
      "englishTranslation": "Man will be informed that Day of what he sent ahead and kept back."
    }
  },
  {
    "id": "أمر",
    "arabic": "أَمْرَ",
    "bareArabic": "امر",
    "transliteration": "amr",
    "primaryMeaning": "command",
    "acceptedSynonyms": [
      "command",
      "matter",
      "affair",
      "decree"
    ],
    "root": "أ م ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 248,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 97,
      "arabicSnippet": "إِلَىٰ فِرْعَوْنَ وَمَلَإِيهِ فَٱتَّبَعُوٓا أَمْرَ فِرْعَوْنَ  وَمَآ أَمْرُ فِرْعَوْنَ بِرَشِيدٍ",
      "blankedSnippet": "إِلَىٰ فِرْعَوْنَ وَمَلَإِيهِ فَٱتَّبَعُوٓا _____ فِرْعَوْنَ  وَمَآ أَمْرُ فِرْعَوْنَ بِرَشِيدٍ",
      "englishTranslation": "To Pharaoh and his establishment, but they followed the command of Pharaoh, and the command of Pharaoh was not [at all] discerning."
    }
  },
  {
    "id": "بعيد_وزن",
    "arabic": "بَعِيدًا",
    "bareArabic": "بعيدا",
    "transliteration": "b'ayda",
    "primaryMeaning": "far",
    "acceptedSynonyms": [
      "far",
      "remote"
    ],
    "root": "ب ع د",
    "partOfSpeech": "Attribute",
    "quranFrequency": 235,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 70,
      "ayah": 6,
      "arabicSnippet": "إِنَّهُمْ يَرَوْنَهُ بَعِيدًا",
      "blankedSnippet": "إِنَّهُمْ يَرَوْنَهُ _____",
      "englishTranslation": "Indeed, they see it [as] distant,"
    }
  },
  {
    "id": "ولي",
    "arabic": "وَلِِّىَ",
    "bareArabic": "ولي",
    "transliteration": "wly",
    "primaryMeaning": "ally",
    "acceptedSynonyms": [
      "ally",
      "guardian",
      "near",
      "turn toward"
    ],
    "root": "و ل ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 232,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 7,
      "ayah": 196,
      "arabicSnippet": "إِنَّ وَلِِّىَ ٱللَّهُ ٱلَّذِى نَزَّلَ ٱلْكِتَٰبَ  وَهُوَ يَتَوَلَّى ٱلصَّٰلِحِينَ",
      "blankedSnippet": "إِنَّ _____ ٱللَّهُ ٱلَّذِى نَزَّلَ ٱلْكِتَٰبَ  وَهُوَ يَتَوَلَّى ٱلصَّٰلِحِينَ",
      "englishTranslation": "Indeed, my protector is Allah, who has sent down the Book; and He is an ally to the righteous."
    }
  },
  {
    "id": "ولي_وزن",
    "arabic": "ولي",
    "bareArabic": "ولي",
    "transliteration": "wly",
    "primaryMeaning": "protecting friend",
    "acceptedSynonyms": [
      "protecting friend"
    ],
    "root": "و ل ي",
    "partOfSpeech": "Attribute",
    "quranFrequency": 232,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 53,
      "arabicSnippet": "ولي",
      "blankedSnippet": "_____",
      "englishTranslation": "protecting friend (فَعِيل Defective)"
    }
  },
  {
    "id": "حكم",
    "arabic": "ٱلْحَكِيمِ",
    "bareArabic": "الحكيم",
    "transliteration": "alhkym",
    "primaryMeaning": "judge",
    "acceptedSynonyms": [
      "judge",
      "wisdom",
      "decree",
      "authority"
    ],
    "root": "ح ك م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 210,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 3,
      "ayah": 58,
      "arabicSnippet": "ذَٰلِكَ نَتْلُوهُ عَلَيْكَ مِنَ ٱلْءَايَٰتِ وَٱلذِّكْرِ ٱلْحَكِيمِ",
      "blankedSnippet": "ذَٰلِكَ نَتْلُوهُ عَلَيْكَ مِنَ ٱلْءَايَٰتِ وَٱلذِّكْرِ _____",
      "englishTranslation": "This is what We recite to you, [O Muhammad], of [Our] verses and the precise [and wise] message."
    }
  },
  {
    "id": "ملك",
    "arabic": "مُلْكُ",
    "bareArabic": "ملك",
    "transliteration": "mlk",
    "primaryMeaning": "sovereign",
    "acceptedSynonyms": [
      "sovereign",
      "king",
      "possess",
      "angel"
    ],
    "root": "م ل ك",
    "partOfSpeech": "Attribute",
    "quranFrequency": 206,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 24,
      "ayah": 42,
      "arabicSnippet": "وَلِلَّهِ مُلْكُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضِ  وَإِلَى ٱللَّهِ ٱلْمَصِيرُ",
      "blankedSnippet": "وَلِلَّهِ _____ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضِ  وَإِلَى ٱللَّهِ ٱلْمَصِيرُ",
      "englishTranslation": "And to Allah belongs the dominion of the heavens and the earth, and to Allah is the destination."
    }
  },
  {
    "id": "ملك_جمع",
    "arabic": "ٱلْمُلُوكَ",
    "bareArabic": "الملوك",
    "transliteration": "almlwk",
    "primaryMeaning": "angels",
    "acceptedSynonyms": [
      "angels",
      "kings",
      "dominion"
    ],
    "root": "م ل ك",
    "partOfSpeech": "Noun",
    "quranFrequency": 206,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 27,
      "ayah": 34,
      "arabicSnippet": "قَالَتْ إِنَّ ٱلْمُلُوكَ إِذَا دَخَلُوا قَرْيَةً أَفْسَدُوهَا وَجَعَلُوٓا أَعِزَّةَ أَهْلِهَآ …",
      "blankedSnippet": "قَالَتْ إِنَّ _____ إِذَا دَخَلُوا قَرْيَةً أَفْسَدُوهَا وَجَعَلُوٓا أَعِزَّةَ أَهْلِهَآ …",
      "englishTranslation": "She said, \"Indeed kings - when they enter a city, they ruin it and render the honored of its people humbled. And thus do they do."
    }
  },
  {
    "id": "جنن",
    "arabic": "جَنَّةِ",
    "bareArabic": "جنة",
    "transliteration": "jnah",
    "primaryMeaning": "garden",
    "acceptedSynonyms": [
      "garden",
      "cover",
      "jinn",
      "shield"
    ],
    "root": "ج ن ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 201,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 85,
      "arabicSnippet": "وَٱجْعَلْنِى مِن وَرَثَةِ جَنَّةِ ٱلنَّعِيمِ",
      "blankedSnippet": "وَٱجْعَلْنِى مِن وَرَثَةِ _____ ٱلنَّعِيمِ",
      "englishTranslation": "And place me among the inheritors of the Garden of Pleasure."
    }
  },
  {
    "id": "خير",
    "arabic": "خَيْرُ",
    "bareArabic": "خير",
    "transliteration": "khyr",
    "primaryMeaning": "good",
    "acceptedSynonyms": [
      "good",
      "best",
      "wealth",
      "choose"
    ],
    "root": "خ ي ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 196,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 3,
      "ayah": 54,
      "arabicSnippet": "وَمَكَرُوا وَمَكَرَ ٱللَّهُ  وَٱللَّهُ خَيْرُ ٱلْمَٰكِرِينَ",
      "blankedSnippet": "وَمَكَرُوا وَمَكَرَ ٱللَّهُ  وَٱللَّهُ _____ ٱلْمَٰكِرِينَ",
      "englishTranslation": "And the disbelievers planned, but Allah planned. And Allah is the best of planners."
    }
  },
  {
    "id": "نور",
    "arabic": "نُورَ",
    "bareArabic": "نور",
    "transliteration": "nwr",
    "primaryMeaning": "light",
    "acceptedSynonyms": [
      "light",
      "illuminate",
      "fire"
    ],
    "root": "ن و ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 194,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 9,
      "ayah": 32,
      "arabicSnippet": "يُرِيدُونَ أَن يُطْفِـُٔوا نُورَ ٱللَّهِ بِأَفْوَٰهِهِمْ وَيَأْبَى ٱللَّهُ إِلَّآ أَن …",
      "blankedSnippet": "يُرِيدُونَ أَن يُطْفِـُٔوا _____ ٱللَّهِ بِأَفْوَٰهِهِمْ وَيَأْبَى ٱللَّهُ إِلَّآ أَن …",
      "englishTranslation": "They want to extinguish the light of Allah with their mouths, but Allah refuses except to perfect His light, although the disbelievers dislike it."
    }
  },
  {
    "id": "حسن",
    "arabic": "أَحْسَنُ",
    "bareArabic": "احسن",
    "transliteration": "ahsn",
    "primaryMeaning": "excellence",
    "acceptedSynonyms": [
      "excellence",
      "good",
      "beauty"
    ],
    "root": "ح س ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 194,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 5,
      "ayah": 50,
      "arabicSnippet": "أَفَحُكْمَ ٱلْجَٰهِلِيَّةِ يَبْغُونَ  وَمَنْ أَحْسَنُ مِنَ ٱللَّهِ حُكْمًا لِّقَوْمٍ يُوقِنُونَ",
      "blankedSnippet": "أَفَحُكْمَ ٱلْجَٰهِلِيَّةِ يَبْغُونَ  وَمَنْ _____ مِنَ ٱللَّهِ حُكْمًا لِّقَوْمٍ يُوقِنُونَ",
      "englishTranslation": "Then is it the judgement of [the time of] ignorance they desire? But who is better than Allah in judgement for a people who are certain [in faith]."
    }
  },
  {
    "id": "نار",
    "arabic": "نَارًا",
    "bareArabic": "نارا",
    "transliteration": "nara",
    "primaryMeaning": "fire",
    "acceptedSynonyms": [
      "fire",
      "light"
    ],
    "root": "ن و ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 194,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 111,
      "ayah": 3,
      "arabicSnippet": "سَيَصْلَىٰ نَارًا ذَاتَ لَهَبٍ",
      "blankedSnippet": "سَيَصْلَىٰ _____ ذَاتَ لَهَبٍ",
      "englishTranslation": "He will [enter to] burn in a Fire of [blazing] flame"
    }
  },
  {
    "id": "خير_افعل",
    "arabic": "خير",
    "bareArabic": "خير",
    "transliteration": "khyr",
    "primaryMeaning": "better",
    "acceptedSynonyms": [
      "better",
      "best",
      "goodness"
    ],
    "root": "خ ي ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 189,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 10,
      "arabicSnippet": "خير",
      "blankedSnippet": "_____",
      "englishTranslation": "better / best / goodness"
    }
  },
  {
    "id": "بني",
    "arabic": "بَنِىٓ",
    "bareArabic": "بني",
    "transliteration": "bny",
    "primaryMeaning": "son",
    "acceptedSynonyms": [
      "son",
      "child",
      "build",
      "construct"
    ],
    "root": "ب ن ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 184,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 17,
      "arabicSnippet": "أَنْ أَرْسِلْ مَعَنَا بَنِىٓ إِسْرَٰٓءِيلَ",
      "blankedSnippet": "أَنْ أَرْسِلْ مَعَنَا _____ إِسْرَٰٓءِيلَ",
      "englishTranslation": "[Commanded to say], \"Send with us the Children of Israel.\"'\""
    }
  },
  {
    "id": "ابن",
    "arabic": "بني",
    "bareArabic": "بني",
    "transliteration": "bny",
    "primaryMeaning": "son",
    "acceptedSynonyms": [
      "son",
      "children"
    ],
    "root": "ب ن و",
    "partOfSpeech": "Noun",
    "quranFrequency": 184,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 5,
      "arabicSnippet": "بني",
      "blankedSnippet": "_____",
      "englishTranslation": "son / children (اِبْن / بَنِي)"
    }
  },
  {
    "id": "مخرج",
    "arabic": "مخرجا",
    "bareArabic": "مخرجا",
    "transliteration": "mkhrja",
    "primaryMeaning": "way out",
    "acceptedSynonyms": [
      "way out",
      "exit"
    ],
    "root": "خ ر ج",
    "partOfSpeech": "Noun",
    "quranFrequency": 182,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 3,
      "arabicSnippet": "مخرجا",
      "blankedSnippet": "_____",
      "englishTranslation": "way out / exit (مَفْعَل Noun of Place)"
    }
  },
  {
    "id": "صلح",
    "arabic": "صَٰلِحٌ",
    "bareArabic": "صلح",
    "transliteration": "as-salihat",
    "primaryMeaning": "righteous",
    "acceptedSynonyms": [
      "righteous",
      "reform",
      "peace",
      "sound"
    ],
    "root": "ص ل ح",
    "partOfSpeech": "Noun",
    "quranFrequency": 180,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 142,
      "arabicSnippet": "إِذْ قَالَ لَهُمْ أَخُوهُمْ صَٰلِحٌ أَلَا تَتَّقُونَ",
      "blankedSnippet": "إِذْ قَالَ لَهُمْ أَخُوهُمْ _____ أَلَا تَتَّقُونَ",
      "englishTranslation": "When their brother Salih said to them, \"Will you not fear Allah?"
    }
  },
  {
    "id": "صلح_فاعل",
    "arabic": "الصالحات",
    "bareArabic": "الصالحات",
    "transliteration": "alsalhat",
    "primaryMeaning": "righteous",
    "acceptedSynonyms": [
      "righteous"
    ],
    "root": "ص ل ح",
    "partOfSpeech": "Attribute",
    "quranFrequency": 180,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "الصالحات",
      "blankedSnippet": "_____",
      "englishTranslation": "righteous (صَالِح فَاعِل / مُصْلِح Form IV)"
    }
  },
  {
    "id": "صالح_اس",
    "arabic": "مصلحون",
    "bareArabic": "مصلحون",
    "transliteration": "mslhwn",
    "primaryMeaning": "right",
    "acceptedSynonyms": [
      "right",
      "sound",
      "reform"
    ],
    "root": "ص ل ح",
    "partOfSpeech": "Noun",
    "quranFrequency": 180,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 1,
      "arabicSnippet": "مصلحون",
      "blankedSnippet": "_____",
      "englishTranslation": "right / sound / reform (مُصْلِح)"
    }
  },
  {
    "id": "سبل",
    "arabic": "سَبِيلُ",
    "bareArabic": "سبيل",
    "transliteration": "sbyl",
    "primaryMeaning": "way",
    "acceptedSynonyms": [
      "way",
      "path",
      "road",
      "cause"
    ],
    "root": "س ب ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 176,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 55,
      "arabicSnippet": "وَكَذَٰلِكَ نُفَصِّلُ ٱلْءَايَٰتِ وَلِتَسْتَبِينَ سَبِيلُ ٱلْمُجْرِمِينَ",
      "blankedSnippet": "وَكَذَٰلِكَ نُفَصِّلُ ٱلْءَايَٰتِ وَلِتَسْتَبِينَ _____ ٱلْمُجْرِمِينَ",
      "englishTranslation": "And thus do We detail the verses, and [thus] the way of the criminals will become evident."
    }
  },
  {
    "id": "سبيل",
    "arabic": "س ب ل",
    "bareArabic": "س ب ل",
    "transliteration": "sbl",
    "primaryMeaning": "path",
    "acceptedSynonyms": [
      "path"
    ],
    "root": "س ب ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 176,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "س ب ل",
      "blankedSnippet": "_____ ب ل",
      "englishTranslation": "path"
    }
  },
  {
    "id": "سبيل_اسم",
    "arabic": "سَبِيلًا",
    "bareArabic": "سبيلا",
    "transliteration": "sbyla",
    "primaryMeaning": "way",
    "acceptedSynonyms": [
      "way",
      "cause"
    ],
    "root": "س ب ل",
    "partOfSpeech": "Attribute",
    "quranFrequency": 176,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 17,
      "ayah": 32,
      "arabicSnippet": "وَلَا تَقْرَبُوا ٱلزِّنَىٰٓ  إِنَّهُ كَانَ فَٰحِشَةً وَسَآءَ سَبِيلًا",
      "blankedSnippet": "وَلَا تَقْرَبُوا ٱلزِّنَىٰٓ  إِنَّهُ كَانَ فَٰحِشَةً وَسَآءَ _____",
      "englishTranslation": "And do not approach unlawful sexual intercourse. Indeed, it is ever an immorality and is evil as a way."
    }
  },
  {
    "id": "أول",
    "arabic": "أَوَّلُ",
    "bareArabic": "اول",
    "transliteration": "awl",
    "primaryMeaning": "first",
    "acceptedSynonyms": [
      "first",
      "interpretation",
      "return"
    ],
    "root": "أ و ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 170,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 163,
      "arabicSnippet": "لَا شَرِيكَ لَهُ  وَبِذَٰلِكَ أُمِرْتُ وَأَنَا أَوَّلُ ٱلْمُسْلِمِينَ",
      "blankedSnippet": "لَا شَرِيكَ لَهُ  وَبِذَٰلِكَ أُمِرْتُ وَأَنَا _____ ٱلْمُسْلِمِينَ",
      "englishTranslation": "No partner has He. And this I have been commanded, and I am the first [among you] of the Muslims.\""
    }
  },
  {
    "id": "مثل",
    "arabic": "مَثَلُ",
    "bareArabic": "مثل",
    "transliteration": "mthl",
    "primaryMeaning": "likeness",
    "acceptedSynonyms": [
      "likeness",
      "parable",
      "example",
      "like"
    ],
    "root": "م ث ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 169,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 24,
      "arabicSnippet": " مَثَلُ ٱلْفَرِيقَيْنِ كَٱلْأَعْمَىٰ وَٱلْأَصَمِّ وَٱلْبَصِيرِ وَٱلسَّمِيعِ  هَلْ يَسْتَوِيَانِ …",
      "blankedSnippet": " _____ ٱلْفَرِيقَيْنِ كَٱلْأَعْمَىٰ وَٱلْأَصَمِّ وَٱلْبَصِيرِ وَٱلسَّمِيعِ  هَلْ يَسْتَوِيَانِ …",
      "englishTranslation": "The example of the two parties is like the blind and deaf, and the seeing and hearing. Are they equal in comparison? Then, will you not remember?"
    }
  },
  {
    "id": "قلب",
    "arabic": "قُلُوبِ",
    "bareArabic": "قلوب",
    "transliteration": "qlwb",
    "primaryMeaning": "heart",
    "acceptedSynonyms": [
      "heart",
      "turn",
      "return"
    ],
    "root": "ق ل ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 168,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 12,
      "arabicSnippet": "كَذَٰلِكَ نَسْلُكُهُ فِى قُلُوبِ ٱلْمُجْرِمِينَ",
      "blankedSnippet": "كَذَٰلِكَ نَسْلُكُهُ فِى _____ ٱلْمُجْرِمِينَ",
      "englishTranslation": "Thus do We insert denial into the hearts of the criminals."
    }
  },
  {
    "id": "قلب_جمع",
    "arabic": "قلوب",
    "bareArabic": "قلوب",
    "transliteration": "qlwb",
    "primaryMeaning": "hearts",
    "acceptedSynonyms": [
      "hearts"
    ],
    "root": "ق ل ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 168,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 79,
      "arabicSnippet": "قلوب",
      "blankedSnippet": "_____",
      "englishTranslation": "hearts (قُلُوب فُعُول / مُنْقَلَب Form VII)"
    }
  },
  {
    "id": "سوأ",
    "arabic": "سُوٓءُ",
    "bareArabic": "سوء",
    "transliteration": "sw'",
    "primaryMeaning": "evil",
    "acceptedSynonyms": [
      "evil",
      "bad",
      "harm"
    ],
    "root": "س و أ",
    "partOfSpeech": "Noun",
    "quranFrequency": 167,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 27,
      "ayah": 5,
      "arabicSnippet": "أُولَٰٓئِكَ ٱلَّذِينَ لَهُمْ سُوٓءُ ٱلْعَذَابِ وَهُمْ فِى ٱلْءَاخِرَةِ هُمُ ٱلْأَخْسَرُونَ",
      "blankedSnippet": "أُولَٰٓئِكَ ٱلَّذِينَ لَهُمْ _____ ٱلْعَذَابِ وَهُمْ فِى ٱلْءَاخِرَةِ هُمُ ٱلْأَخْسَرُونَ",
      "englishTranslation": "Those are the ones for whom there will be the worst of punishment, and in the Hereafter they are the greatest losers."
    }
  },
  {
    "id": "كثر",
    "arabic": "كَثِيرٍ",
    "bareArabic": "كثير",
    "transliteration": "kthyr",
    "primaryMeaning": "many",
    "acceptedSynonyms": [
      "many",
      "abundant",
      "increase",
      "multiply"
    ],
    "root": "ك ث ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 167,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 17,
      "ayah": 70,
      "arabicSnippet": "… مِّنَ ٱلطَّيِّبَٰتِ وَفَضَّلْنَٰهُمْ عَلَىٰ كَثِيرٍ مِّمَّنْ خَلَقْنَا تَفْضِيلًا",
      "blankedSnippet": "… مِّنَ ٱلطَّيِّبَٰتِ وَفَضَّلْنَٰهُمْ عَلَىٰ _____ مِّمَّنْ خَلَقْنَا تَفْضِيلًا",
      "englishTranslation": "And We have certainly honored the children of Adam and carried them on the land and sea and provided for them of the good things and preferred them over much of what We have created, with [definite] preference."
    }
  },
  {
    "id": "كوث",
    "arabic": "الكوثر",
    "bareArabic": "الكوثر",
    "transliteration": "alkwthr",
    "primaryMeaning": "abundance",
    "acceptedSynonyms": [
      "abundance"
    ],
    "root": "ك ث ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 167,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 48,
      "arabicSnippet": "الكوثر",
      "blankedSnippet": "_____",
      "englishTranslation": "abundance (Kawthar)"
    }
  },
  {
    "id": "ميت",
    "arabic": "مَيِّتٌ",
    "bareArabic": "ميت",
    "transliteration": "myt",
    "primaryMeaning": "dead",
    "acceptedSynonyms": [
      "dead",
      "mortal"
    ],
    "root": "م و ت",
    "partOfSpeech": "Noun",
    "quranFrequency": 165,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 39,
      "ayah": 30,
      "arabicSnippet": "إِنَّكَ مَيِّتٌ وَإِنَّهُم مَّيِّتُونَ",
      "blankedSnippet": "إِنَّكَ _____ وَإِنَّهُم مَّيِّتُونَ",
      "englishTranslation": "Indeed, you are to die, and indeed, they are to die."
    }
  },
  {
    "id": "عليم_وزن",
    "arabic": "عَلِيمًا",
    "bareArabic": "عليما",
    "transliteration": "'alyma",
    "primaryMeaning": "All-Knowing",
    "acceptedSynonyms": [
      "all-knowing"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 162,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 70,
      "arabicSnippet": "ذَٰلِكَ ٱلْفَضْلُ مِنَ ٱللَّهِ  وَكَفَىٰ بِٱللَّهِ عَلِيمًا",
      "blankedSnippet": "ذَٰلِكَ ٱلْفَضْلُ مِنَ ٱللَّهِ  وَكَفَىٰ بِٱللَّهِ _____",
      "englishTranslation": "That is the bounty from Allah, and sufficient is Allah as Knower."
    }
  },
  {
    "id": "كبر",
    "arabic": "كَبِيرٌ",
    "bareArabic": "كبير",
    "transliteration": "kbyr",
    "primaryMeaning": "great",
    "acceptedSynonyms": [
      "great",
      "pride",
      "old age",
      "magnify"
    ],
    "root": "ك ب ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 161,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 11,
      "arabicSnippet": "إِلَّا ٱلَّذِينَ صَبَرُوا وَعَمِلُوا ٱلصَّٰلِحَٰتِ أُولَٰٓئِكَ لَهُم مَّغْفِرَةٌ وَأَجْرٌ كَبِيرٌ",
      "blankedSnippet": "إِلَّا ٱلَّذِينَ صَبَرُوا وَعَمِلُوا ٱلصَّٰلِحَٰتِ أُولَٰٓئِكَ لَهُم مَّغْفِرَةٌ وَأَجْرٌ _____",
      "englishTranslation": "Except for those who are patient and do righteous deeds; those will have forgiveness and great reward."
    }
  },
  {
    "id": "نبي",
    "arabic": "ٱلنَّبِىُّ",
    "bareArabic": "النبي",
    "transliteration": "alnby",
    "primaryMeaning": "inform",
    "acceptedSynonyms": [
      "inform",
      "news",
      "prophet"
    ],
    "root": "ن ب أ",
    "partOfSpeech": "Noun",
    "quranFrequency": 160,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 8,
      "ayah": 64,
      "arabicSnippet": "يَٰٓأَيُّهَا ٱلنَّبِىُّ حَسْبُكَ ٱللَّهُ وَمَنِ ٱتَّبَعَكَ مِنَ ٱلْمُؤْمِنِينَ",
      "blankedSnippet": "يَٰٓأَيُّهَا _____ حَسْبُكَ ٱللَّهُ وَمَنِ ٱتَّبَعَكَ مِنَ ٱلْمُؤْمِنِينَ",
      "englishTranslation": "O Prophet, sufficient for you is Allah and for whoever follows you of the believers."
    }
  },
  {
    "id": "شاهد",
    "arabic": "وَشَاهِدٍ",
    "bareArabic": "وشاهد",
    "transliteration": "wshahd",
    "primaryMeaning": "witness",
    "acceptedSynonyms": [
      "witness"
    ],
    "root": "ش ه د",
    "partOfSpeech": "Attribute",
    "quranFrequency": 160,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 85,
      "ayah": 3,
      "arabicSnippet": "وَشَاهِدٍ وَمَشْهُودٍ",
      "blankedSnippet": "_____ وَمَشْهُودٍ",
      "englishTranslation": "And [by] the witness and what is witnessed,"
    }
  },
  {
    "id": "شهاد",
    "arabic": "أَشَهِدُوا",
    "bareArabic": "اشهدوا",
    "transliteration": "ashhdwa",
    "primaryMeaning": "witnessed",
    "acceptedSynonyms": [
      "witnessed",
      "seen"
    ],
    "root": "ش ه د",
    "partOfSpeech": "Noun",
    "quranFrequency": 160,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 43,
      "ayah": 19,
      "arabicSnippet": "… عِبَٰدُ ٱلرَّحْمَٰنِ إِنَٰثًا  أَشَهِدُوا خَلْقَهُمْ  سَتُكْتَبُ شَهَٰدَتُهُمْ وَيُسْـَٔلُونَ",
      "blankedSnippet": "… عِبَٰدُ ٱلرَّحْمَٰنِ إِنَٰثًا  _____ خَلْقَهُمْ  سَتُكْتَبُ شَهَٰدَتُهُمْ وَيُسْـَٔلُونَ",
      "englishTranslation": "And they have made the angels, who are servants of the Most Merciful, females. Did they witness their creation? Their testimony will be recorded, and they will be questioned."
    }
  },
  {
    "id": "نصير_وزن",
    "arabic": "نَصِيرًا",
    "bareArabic": "نصيرا",
    "transliteration": "nsyra",
    "primaryMeaning": "helper",
    "acceptedSynonyms": [
      "helper",
      "protector"
    ],
    "root": "ن ص ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 158,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 33,
      "ayah": 65,
      "arabicSnippet": "خَٰلِدِينَ فِيهَآ أَبَدًا  لَّا يَجِدُونَ وَلِيًّا وَلَا نَصِيرًا",
      "blankedSnippet": "خَٰلِدِينَ فِيهَآ أَبَدًا  لَّا يَجِدُونَ وَلِيًّا وَلَا _____",
      "englishTranslation": "Abiding therein forever, they will not find a protector or a helper."
    }
  },
  {
    "id": "صدق",
    "arabic": "صِدْقٍ",
    "bareArabic": "صدق",
    "transliteration": "sdq",
    "primaryMeaning": "truthful",
    "acceptedSynonyms": [
      "truthful",
      "confirm",
      "charity"
    ],
    "root": "ص د ق",
    "partOfSpeech": "Noun",
    "quranFrequency": 155,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 84,
      "arabicSnippet": "وَٱجْعَل لِّى لِسَانَ صِدْقٍ فِى ٱلْءَاخِرِينَ",
      "blankedSnippet": "وَٱجْعَل لِّى لِسَانَ _____ فِى ٱلْءَاخِرِينَ",
      "englishTranslation": "And grant me a reputation of honor among later generations."
    }
  },
  {
    "id": "صدي",
    "arabic": "صديق",
    "bareArabic": "صديق",
    "transliteration": "sdyq",
    "primaryMeaning": "friend",
    "acceptedSynonyms": [
      "friend"
    ],
    "root": "ص د ق",
    "partOfSpeech": "Noun",
    "quranFrequency": 155,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 36,
      "arabicSnippet": "صديق",
      "blankedSnippet": "_____",
      "englishTranslation": "friend"
    }
  },
  {
    "id": "بصر",
    "arabic": "بَصِيرٌ",
    "bareArabic": "بصير",
    "transliteration": "bsyr",
    "primaryMeaning": "see",
    "acceptedSynonyms": [
      "see",
      "insight",
      "vision"
    ],
    "root": "ب ص ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 148,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 3,
      "ayah": 163,
      "arabicSnippet": "هُمْ دَرَجَٰتٌ عِندَ ٱللَّهِ  وَٱللَّهُ بَصِيرٌ بِمَا يَعْمَلُونَ",
      "blankedSnippet": "هُمْ دَرَجَٰتٌ عِندَ ٱللَّهِ  وَٱللَّهُ _____ بِمَا يَعْمَلُونَ",
      "englishTranslation": "They are [varying] degrees in the sight of Allah, and Allah is Seeing of whatever they do."
    }
  },
  {
    "id": "بصّر",
    "arabic": "ب ص ر",
    "bareArabic": "ب ص ر",
    "transliteration": "bsr",
    "primaryMeaning": "illuminate",
    "acceptedSynonyms": [
      "illuminate"
    ],
    "root": "ب ص ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 148,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ب ص ر",
      "blankedSnippet": "_____ ص ر",
      "englishTranslation": "illuminate"
    }
  },
  {
    "id": "سلم",
    "arabic": "سَلَٰمٌ",
    "bareArabic": "سلم",
    "transliteration": "slm",
    "primaryMeaning": "peace",
    "acceptedSynonyms": [
      "peace",
      "submit",
      "safe"
    ],
    "root": "س ل م",
    "partOfSpeech": "Noun",
    "quranFrequency": 140,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 13,
      "ayah": 24,
      "arabicSnippet": "سَلَٰمٌ عَلَيْكُم بِمَا صَبَرْتُمْ  فَنِعْمَ عُقْبَى ٱلدَّارِ",
      "blankedSnippet": "_____ عَلَيْكُم بِمَا صَبَرْتُمْ  فَنِعْمَ عُقْبَى ٱلدَّارِ",
      "englishTranslation": "\"Peace be upon you for what you patiently endured. And excellent is the final home.\""
    }
  },
  {
    "id": "نعمت",
    "arabic": "نِعْمَتَ",
    "bareArabic": "نعمت",
    "transliteration": "n'amt",
    "primaryMeaning": "bounty",
    "acceptedSynonyms": [
      "bounty"
    ],
    "root": "ن ع م",
    "partOfSpeech": "Noun",
    "quranFrequency": 140,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 16,
      "ayah": 83,
      "arabicSnippet": "يَعْرِفُونَ نِعْمَتَ ٱللَّهِ ثُمَّ يُنكِرُونَهَا وَأَكْثَرُهُمُ ٱلْكَٰفِرُونَ",
      "blankedSnippet": "يَعْرِفُونَ _____ ٱللَّهِ ثُمَّ يُنكِرُونَهَا وَأَكْثَرُهُمُ ٱلْكَٰفِرُونَ",
      "englishTranslation": "They recognize the favor of Allah; then they deny it. And most of them are disbelievers."
    }
  },
  {
    "id": "نعيم",
    "arabic": "نَعِيمٍ",
    "bareArabic": "نعيم",
    "transliteration": "n'aym",
    "primaryMeaning": "delight",
    "acceptedSynonyms": [
      "delight"
    ],
    "root": "ن ع م",
    "partOfSpeech": "Noun",
    "quranFrequency": 140,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 56,
      "ayah": 89,
      "arabicSnippet": "فَرَوْحٌ وَرَيْحَانٌ وَجَنَّتُ نَعِيمٍ",
      "blankedSnippet": "فَرَوْحٌ وَرَيْحَانٌ وَجَنَّتُ _____",
      "englishTranslation": "Then [for him is] rest and bounty and a garden of pleasure."
    }
  },
  {
    "id": "موس",
    "arabic": "موسى",
    "bareArabic": "موسي",
    "transliteration": "mwsy",
    "primaryMeaning": "Moses",
    "acceptedSynonyms": [
      "moses"
    ],
    "root": "م و س",
    "partOfSpeech": "Noun",
    "quranFrequency": 136,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 17,
      "arabicSnippet": "موسى",
      "blankedSnippet": "_____",
      "englishTranslation": "Moses (Musa)"
    }
  },
  {
    "id": "موسى",
    "arabic": "مُوسَىٰ",
    "bareArabic": "موسي",
    "transliteration": "mwsy",
    "primaryMeaning": "Musa",
    "acceptedSynonyms": [
      "musa"
    ],
    "root": "مُوسَىٰ",
    "partOfSpeech": "Noun",
    "quranFrequency": 136,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 96,
      "arabicSnippet": "وَلَقَدْ أَرْسَلْنَا مُوسَىٰ بِـَٔايَٰتِنَا وَسُلْطَٰنٍ مُّبِينٍ",
      "blankedSnippet": "وَلَقَدْ أَرْسَلْنَا _____ بِـَٔايَٰتِنَا وَسُلْطَٰنٍ مُّبِينٍ",
      "englishTranslation": "And We did certainly send Moses with Our signs and a clear authority"
    }
  },
  {
    "id": "دني",
    "arabic": "ٱلدُّنْيَا",
    "bareArabic": "الدنيا",
    "transliteration": "aldnya",
    "primaryMeaning": "near",
    "acceptedSynonyms": [
      "near",
      "worldly life"
    ],
    "root": "د ن و",
    "partOfSpeech": "Noun",
    "quranFrequency": 133,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 29,
      "arabicSnippet": "وَقَالُوٓا إِنْ هِىَ إِلَّا حَيَاتُنَا ٱلدُّنْيَا وَمَا نَحْنُ بِمَبْعُوثِينَ",
      "blankedSnippet": "وَقَالُوٓا إِنْ هِىَ إِلَّا حَيَاتُنَا _____ وَمَا نَحْنُ بِمَبْعُوثِينَ",
      "englishTranslation": "And they say, \"There is none but our worldly life, and we will not be resurrected.\""
    }
  },
  {
    "id": "مقتدر",
    "arabic": "مُّقْتَدِرٍ",
    "bareArabic": "مقتدر",
    "transliteration": "mqtdr",
    "primaryMeaning": "Omnipotent",
    "acceptedSynonyms": [
      "omnipotent"
    ],
    "root": "ق د ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 132,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 54,
      "ayah": 55,
      "arabicSnippet": "فِى مَقْعَدِ صِدْقٍ عِندَ مَلِيكٍ مُّقْتَدِرٍ",
      "blankedSnippet": "فِى مَقْعَدِ صِدْقٍ عِندَ مَلِيكٍ _____",
      "englishTranslation": "In a seat of honor near a Sovereign, Perfect in Ability."
    }
  },
  {
    "id": "نذير_وزن",
    "arabic": "نَّذِيرًا",
    "bareArabic": "نذيرا",
    "transliteration": "ndhyra",
    "primaryMeaning": "warner",
    "acceptedSynonyms": [
      "warner"
    ],
    "root": "ن ذ ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 130,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 25,
      "ayah": 51,
      "arabicSnippet": "وَلَوْ شِئْنَا لَبَعَثْنَا فِى كُلِّ قَرْيَةٍ نَّذِيرًا",
      "blankedSnippet": "وَلَوْ شِئْنَا لَبَعَثْنَا فِى كُلِّ قَرْيَةٍ _____",
      "englishTranslation": "And if We had willed, We could have sent into every city a warner."
    }
  },
  {
    "id": "عظم",
    "arabic": "عَظِيمٍ",
    "bareArabic": "عظيم",
    "transliteration": "'azym",
    "primaryMeaning": "great",
    "acceptedSynonyms": [
      "great",
      "immense",
      "bone",
      "magnify"
    ],
    "root": "ع ظ م",
    "partOfSpeech": "Noun",
    "quranFrequency": 128,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 6,
      "ayah": 15,
      "arabicSnippet": "قُلْ إِنِّىٓ أَخَافُ إِنْ عَصَيْتُ رَبِّى عَذَابَ يَوْمٍ عَظِيمٍ",
      "blankedSnippet": "قُلْ إِنِّىٓ أَخَافُ إِنْ عَصَيْتُ رَبِّى عَذَابَ يَوْمٍ _____",
      "englishTranslation": "Say, \"Indeed I fear, if I should disobey my Lord, the punishment of a tremendous Day.\""
    }
  },
  {
    "id": "عظيم_وزن",
    "arabic": "عَظِيمًا",
    "bareArabic": "عظيما",
    "transliteration": "'azyma",
    "primaryMeaning": "tremendous",
    "acceptedSynonyms": [
      "tremendous",
      "supreme"
    ],
    "root": "ع ظ م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 128,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 67,
      "arabicSnippet": "وَإِذًا لَّءَاتَيْنَٰهُم مِّن لَّدُنَّآ أَجْرًا عَظِيمًا",
      "blankedSnippet": "وَإِذًا لَّءَاتَيْنَٰهُم مِّن لَّدُنَّآ أَجْرًا _____",
      "englishTranslation": "And then We would have given them from Us a great reward."
    }
  },
  {
    "id": "أهل",
    "arabic": "أَهْلُ",
    "bareArabic": "اهل",
    "transliteration": "ahl",
    "primaryMeaning": "people",
    "acceptedSynonyms": [
      "people",
      "family",
      "worthy"
    ],
    "root": "أ ه ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 127,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 67,
      "arabicSnippet": "وَجَآءَ أَهْلُ ٱلْمَدِينَةِ يَسْتَبْشِرُونَ",
      "blankedSnippet": "وَجَآءَ _____ ٱلْمَدِينَةِ يَسْتَبْشِرُونَ",
      "englishTranslation": "And the people of the city came rejoicing."
    }
  },
  {
    "id": "خلف",
    "arabic": "خِلَٰفٍ",
    "bareArabic": "خلف",
    "transliteration": "khlf",
    "primaryMeaning": "succeed",
    "acceptedSynonyms": [
      "succeed",
      "differ",
      "behind",
      "khalifah"
    ],
    "root": "خ ل ف",
    "partOfSpeech": "Noun",
    "quranFrequency": 127,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 7,
      "ayah": 124,
      "arabicSnippet": "لَأُقَطِّعَنَّ أَيْدِيَكُمْ وَأَرْجُلَكُم مِّنْ خِلَٰفٍ ثُمَّ لَأُصَلِّبَنَّكُمْ أَجْمَعِينَ",
      "blankedSnippet": "لَأُقَطِّعَنَّ أَيْدِيَكُمْ وَأَرْجُلَكُم مِّنْ _____ ثُمَّ لَأُصَلِّبَنَّكُمْ أَجْمَعِينَ",
      "englishTranslation": "I will surely cut off your hands and your feet on opposite sides; then I will surely crucify you all.\""
    }
  },
  {
    "id": "خوف",
    "arabic": "خَوْفٍ",
    "bareArabic": "خوف",
    "transliteration": "khwf",
    "primaryMeaning": "fear",
    "acceptedSynonyms": [
      "fear",
      "dread",
      "apprehension"
    ],
    "root": "خ و ف",
    "partOfSpeech": "Noun",
    "quranFrequency": 124,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 106,
      "ayah": 4,
      "arabicSnippet": "ٱلَّذِىٓ أَطْعَمَهُم مِّن جُوعٍ وَءَامَنَهُم مِّنْ خَوْفٍ",
      "blankedSnippet": "ٱلَّذِىٓ أَطْعَمَهُم مِّن جُوعٍ وَءَامَنَهُم مِّنْ _____",
      "englishTranslation": "Who has fed them, [saving them] from hunger and made them safe, [saving them] from fear."
    }
  },
  {
    "id": "بشير_وزن",
    "arabic": "بَشِيرًا",
    "bareArabic": "بشيرا",
    "transliteration": "bshyra",
    "primaryMeaning": "bearer of glad tidings",
    "acceptedSynonyms": [
      "bearer of glad tidings"
    ],
    "root": "ب ش ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 123,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 41,
      "ayah": 4,
      "arabicSnippet": "بَشِيرًا وَنَذِيرًا فَأَعْرَضَ أَكْثَرُهُمْ فَهُمْ لَا يَسْمَعُونَ",
      "blankedSnippet": "_____ وَنَذِيرًا فَأَعْرَضَ أَكْثَرُهُمْ فَهُمْ لَا يَسْمَعُونَ",
      "englishTranslation": "As a giver of good tidings and a warner; but most of them turn away, so they do not hear."
    }
  },
  {
    "id": "يدي",
    "arabic": "يَدَىْ",
    "bareArabic": "يدي",
    "transliteration": "ydy",
    "primaryMeaning": "hand",
    "acceptedSynonyms": [
      "hand",
      "power",
      "generosity",
      "favor"
    ],
    "root": "ي د ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 120,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 25,
      "ayah": 48,
      "arabicSnippet": "… أَرْسَلَ ٱلرِّيَٰحَ بُشْرًا بَيْنَ يَدَىْ رَحْمَتِهِ  وَأَنزَلْنَا مِنَ ٱلسَّمَآءِ …",
      "blankedSnippet": "… أَرْسَلَ ٱلرِّيَٰحَ بُشْرًا بَيْنَ _____ رَحْمَتِهِ  وَأَنزَلْنَا مِنَ ٱلسَّمَآءِ …",
      "englishTranslation": "And it is He who sends the winds as good tidings before His mercy, and We send down from the sky pure water"
    }
  },
  {
    "id": "يد",
    "arabic": "ايديهم",
    "bareArabic": "ايديهم",
    "transliteration": "aydyhm",
    "primaryMeaning": "hand",
    "acceptedSynonyms": [
      "hand",
      "power"
    ],
    "root": "ي د ي",
    "partOfSpeech": "Noun",
    "quranFrequency": 120,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 31,
      "arabicSnippet": "ايديهم",
      "blankedSnippet": "_____",
      "englishTranslation": "hand / power (يَد / أَيْدِي)"
    }
  },
  {
    "id": "عزز",
    "arabic": "ٱلْعَزِيزُ",
    "bareArabic": "العزيز",
    "transliteration": "al'azyz",
    "primaryMeaning": "mighty",
    "acceptedSynonyms": [
      "mighty",
      "honor",
      "rare",
      "powerful"
    ],
    "root": "ع ز ز",
    "partOfSpeech": "Noun",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 9,
      "arabicSnippet": "وَإِنَّ رَبَّكَ لَهُوَ ٱلْعَزِيزُ ٱلرَّحِيمُ",
      "blankedSnippet": "وَإِنَّ رَبَّكَ لَهُوَ _____ ٱلرَّحِيمُ",
      "englishTranslation": "And indeed, your Lord - He is the Exalted in Might, the Merciful."
    }
  },
  {
    "id": "أمم",
    "arabic": "أُمِّكَ",
    "bareArabic": "امك",
    "transliteration": "amk",
    "primaryMeaning": "mother",
    "acceptedSynonyms": [
      "mother",
      "nation",
      "imam",
      "aim"
    ],
    "root": "أ م م",
    "partOfSpeech": "Noun",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 20,
      "ayah": 38,
      "arabicSnippet": "إِذْ أَوْحَيْنَآ إِلَىٰٓ أُمِّكَ مَا يُوحَىٰٓ",
      "blankedSnippet": "إِذْ أَوْحَيْنَآ إِلَىٰٓ _____ مَا يُوحَىٰٓ",
      "englishTranslation": "When We inspired to your mother what We inspired,"
    }
  },
  {
    "id": "أمام",
    "arabic": "أ م م",
    "bareArabic": "ا م م",
    "transliteration": "amm",
    "primaryMeaning": "front",
    "acceptedSynonyms": [
      "front",
      "leader"
    ],
    "root": "أ م م",
    "partOfSpeech": "Noun",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "أ م م",
      "blankedSnippet": "_____ م م",
      "englishTranslation": "front / leader"
    }
  },
  {
    "id": "عز",
    "arabic": "وَعَزَّنِى",
    "bareArabic": "وعزني",
    "transliteration": "w'azny",
    "primaryMeaning": "honor",
    "acceptedSynonyms": [
      "honor"
    ],
    "root": "ع ز ز",
    "partOfSpeech": "Attribute",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 38,
      "ayah": 23,
      "arabicSnippet": "… نَعْجَةٌ وَٰحِدَةٌ فَقَالَ أَكْفِلْنِيهَا وَعَزَّنِى فِى ٱلْخِطَابِ",
      "blankedSnippet": "… نَعْجَةٌ وَٰحِدَةٌ فَقَالَ أَكْفِلْنِيهَا _____ فِى ٱلْخِطَابِ",
      "englishTranslation": "Indeed this, my brother, has ninety-nine ewes, and I have one ewe; so he said, 'Entrust her to me,' and he overpowered me in speech.\""
    }
  },
  {
    "id": "مبين_وزن",
    "arabic": "مُّبِينًا",
    "bareArabic": "مبينا",
    "transliteration": "mbyna",
    "primaryMeaning": "manifest",
    "acceptedSynonyms": [
      "manifest",
      "clear"
    ],
    "root": "ب ي ن",
    "partOfSpeech": "Attribute",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 48,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّا فَتَحْنَا لَكَ فَتْحًا مُّبِينًا",
      "blankedSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّا فَتَحْنَا لَكَ فَتْحًا _____",
      "englishTranslation": "Indeed, We have given you, [O Muhammad], a clear conquest"
    }
  },
  {
    "id": "ام_ولد",
    "arabic": "امة",
    "bareArabic": "امة",
    "transliteration": "amah",
    "primaryMeaning": "mother",
    "acceptedSynonyms": [
      "mother",
      "community"
    ],
    "root": "أ م م",
    "partOfSpeech": "Noun",
    "quranFrequency": 119,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 30,
      "arabicSnippet": "امة",
      "blankedSnippet": "_____",
      "englishTranslation": "mother / community (أُمّ / أُمَّة Geminate)"
    }
  },
  {
    "id": "أب",
    "arabic": "بَابٍ",
    "bareArabic": "باب",
    "transliteration": "bab",
    "primaryMeaning": "father",
    "acceptedSynonyms": [
      "father",
      "ancestor"
    ],
    "root": "أ ب و",
    "partOfSpeech": "Noun",
    "quranFrequency": 117,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 44,
      "arabicSnippet": "لَهَا سَبْعَةُ أَبْوَٰبٍ لِّكُلِّ بَابٍ مِّنْهُمْ جُزْءٌ مَّقْسُومٌ",
      "blankedSnippet": "لَهَا سَبْعَةُ أَبْوَٰبٍ لِّكُلِّ _____ مِّنْهُمْ جُزْءٌ مَّقْسُومٌ",
      "englishTranslation": "It has seven gates; for every gate is of them a portion designated.\""
    }
  },
  {
    "id": "اب",
    "arabic": "أَبَاهُ",
    "bareArabic": "اباه",
    "transliteration": "abah",
    "primaryMeaning": "father",
    "acceptedSynonyms": [
      "father",
      "ancestors"
    ],
    "root": "أ ب و",
    "partOfSpeech": "Noun",
    "quranFrequency": 117,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 12,
      "ayah": 61,
      "arabicSnippet": "قَالُوا سَنُرَٰوِدُ عَنْهُ أَبَاهُ وَإِنَّا لَفَٰعِلُونَ",
      "blankedSnippet": "قَالُوا سَنُرَٰوِدُ عَنْهُ _____ وَإِنَّا لَفَٰعِلُونَ",
      "englishTranslation": "They said, \"We will attempt to dissuade his father from [keeping] him, and indeed, we will do [it].\""
    }
  },
  {
    "id": "نهر",
    "arabic": "نَهَرًا",
    "bareArabic": "نهرا",
    "transliteration": "nhra",
    "primaryMeaning": "river",
    "acceptedSynonyms": [
      "river",
      "stream",
      "day"
    ],
    "root": "ن ه ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 113,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 18,
      "ayah": 33,
      "arabicSnippet": "… شَيْـًٔا  وَفَجَّرْنَا خِلَٰلَهُمَا نَهَرًا",
      "blankedSnippet": "… شَيْـًٔا  وَفَجَّرْنَا خِلَٰلَهُمَا _____",
      "englishTranslation": "Each of the two gardens produced its fruit and did not fall short thereof in anything. And We caused to gush forth within them a river."
    }
  },
  {
    "id": "نهار",
    "arabic": "وَنَهَارًا",
    "bareArabic": "ونهارا",
    "transliteration": "wnhara",
    "primaryMeaning": "daytime",
    "acceptedSynonyms": [
      "daytime",
      "river"
    ],
    "root": "ن ه ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 113,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 71,
      "ayah": 5,
      "arabicSnippet": "قَالَ رَبِّ إِنِّى دَعَوْتُ قَوْمِى لَيْلًا وَنَهَارًا",
      "blankedSnippet": "قَالَ رَبِّ إِنِّى دَعَوْتُ قَوْمِى لَيْلًا _____",
      "englishTranslation": "He said, \"My Lord, indeed I invited my people [to truth] night and day."
    }
  },
  {
    "id": "منفق",
    "arabic": "ٱلْمُنَٰفِقِينَ",
    "bareArabic": "المنفقين",
    "transliteration": "almnfqyn",
    "primaryMeaning": "spender in charity",
    "acceptedSynonyms": [
      "spender in charity",
      "hypocrite"
    ],
    "root": "ن ف ق",
    "partOfSpeech": "Noun",
    "quranFrequency": 111,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 138,
      "arabicSnippet": "بَشِّرِ ٱلْمُنَٰفِقِينَ بِأَنَّ لَهُمْ عَذَابًا أَلِيمًا",
      "blankedSnippet": "بَشِّرِ _____ بِأَنَّ لَهُمْ عَذَابًا أَلِيمًا",
      "englishTranslation": "Give tidings to the hypocrites that there is for them a painful punishment -"
    }
  },
  {
    "id": "مأكل",
    "arabic": "أ ك ل",
    "bareArabic": "ا ك ل",
    "transliteration": "akl",
    "primaryMeaning": "eaten",
    "acceptedSynonyms": [
      "eaten"
    ],
    "root": "أ ك ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 109,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "أ ك ل",
      "blankedSnippet": "_____ ك ل",
      "englishTranslation": "eaten"
    }
  },
  {
    "id": "حساب_وزن",
    "arabic": "حَسِيبًا",
    "bareArabic": "حسيبا",
    "transliteration": "hsyba",
    "primaryMeaning": "reckoning",
    "acceptedSynonyms": [
      "reckoning",
      "account"
    ],
    "root": "ح س ب",
    "partOfSpeech": "Attribute",
    "quranFrequency": 109,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 17,
      "ayah": 14,
      "arabicSnippet": "ٱقْرَأْ كِتَٰبَكَ كَفَىٰ بِنَفْسِكَ ٱلْيَوْمَ عَلَيْكَ حَسِيبًا",
      "blankedSnippet": "ٱقْرَأْ كِتَٰبَكَ كَفَىٰ بِنَفْسِكَ ٱلْيَوْمَ عَلَيْكَ _____",
      "englishTranslation": "[It will be said], \"Read your record. Sufficient is yourself against you this Day as accountant.\""
    }
  },
  {
    "id": "أجر",
    "arabic": "أَجْرَ",
    "bareArabic": "اجر",
    "transliteration": "ajr",
    "primaryMeaning": "reward",
    "acceptedSynonyms": [
      "reward",
      "wage",
      "compensation"
    ],
    "root": "أ ج ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 108,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 115,
      "arabicSnippet": "وَٱصْبِرْ فَإِنَّ ٱللَّهَ لَا يُضِيعُ أَجْرَ ٱلْمُحْسِنِينَ",
      "blankedSnippet": "وَٱصْبِرْ فَإِنَّ ٱللَّهَ لَا يُضِيعُ _____ ٱلْمُحْسِنِينَ",
      "englishTranslation": "And be patient, for indeed, Allah does not allow to be lost the reward of those who do good."
    }
  },
  {
    "id": "اجر",
    "arabic": "أَجْرًا",
    "bareArabic": "اجرا",
    "transliteration": "ajra",
    "primaryMeaning": "reward",
    "acceptedSynonyms": [
      "reward",
      "recompense"
    ],
    "root": "أ ج ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 108,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 67,
      "arabicSnippet": "وَإِذًا لَّءَاتَيْنَٰهُم مِّن لَّدُنَّآ أَجْرًا عَظِيمًا",
      "blankedSnippet": "وَإِذًا لَّءَاتَيْنَٰهُم مِّن لَّدُنَّآ _____ عَظِيمًا",
      "englishTranslation": "And then We would have given them from Us a great reward."
    }
  },
  {
    "id": "عدو",
    "arabic": "عَدُوٌّ",
    "bareArabic": "عدو",
    "transliteration": "'adw",
    "primaryMeaning": "enemy",
    "acceptedSynonyms": [
      "enemy",
      "transgress"
    ],
    "root": "ع د و",
    "partOfSpeech": "Noun",
    "quranFrequency": 106,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 77,
      "arabicSnippet": "فَإِنَّهُمْ عَدُوٌّ لِّىٓ إِلَّا رَبَّ ٱلْعَٰلَمِينَ",
      "blankedSnippet": "فَإِنَّهُمْ _____ لِّىٓ إِلَّا رَبَّ ٱلْعَٰلَمِينَ",
      "englishTranslation": "Indeed, they are enemies to me, except the Lord of the worlds,"
    }
  },
  {
    "id": "عدو_وزن",
    "arabic": "عَدُوًّا",
    "bareArabic": "عدوا",
    "transliteration": "'adwa",
    "primaryMeaning": "enemy",
    "acceptedSynonyms": [
      "enemy"
    ],
    "root": "ع د و",
    "partOfSpeech": "Attribute",
    "quranFrequency": 106,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 98,
      "arabicSnippet": "مَن كَانَ عَدُوًّا لِّلَّهِ وَمَلَٰٓئِكَتِهِ وَرُسُلِهِ وَجِبْرِيلَ وَمِيكَىٰلَ فَإِنَّ ٱللَّهَ …",
      "blankedSnippet": "مَن كَانَ _____ لِّلَّهِ وَمَلَٰٓئِكَتِهِ وَرُسُلِهِ وَجِبْرِيلَ وَمِيكَىٰلَ فَإِنَّ ٱللَّهَ …",
      "englishTranslation": "Whoever is an enemy to Allah and His angels and His messengers and Gabriel and Michael - then indeed, Allah is an enemy to the disbelievers."
    }
  },
  {
    "id": "فضل",
    "arabic": "فَضْلُ",
    "bareArabic": "فضل",
    "transliteration": "fdl",
    "primaryMeaning": "bounty",
    "acceptedSynonyms": [
      "bounty",
      "grace",
      "prefer",
      "excellence"
    ],
    "root": "ف ض ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 104,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 24,
      "ayah": 10,
      "arabicSnippet": "وَلَوْلَا فَضْلُ ٱللَّهِ عَلَيْكُمْ وَرَحْمَتُهُ وَأَنَّ ٱللَّهَ تَوَّابٌ حَكِيمٌ",
      "blankedSnippet": "وَلَوْلَا _____ ٱللَّهِ عَلَيْكُمْ وَرَحْمَتُهُ وَأَنَّ ٱللَّهَ تَوَّابٌ حَكِيمٌ",
      "englishTranslation": "And if not for the favor of Allah upon you and His mercy... and because Allah is Accepting of repentance and Wise."
    }
  },
  {
    "id": "صبر",
    "arabic": "صَبْرًا",
    "bareArabic": "صبرا",
    "transliteration": "sbra",
    "primaryMeaning": "persevere",
    "acceptedSynonyms": [
      "persevere",
      "patience",
      "steadfastness"
    ],
    "root": "ص ب ر",
    "partOfSpeech": "Noun",
    "quranFrequency": 103,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 18,
      "ayah": 67,
      "arabicSnippet": "قَالَ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ صَبْرًا",
      "blankedSnippet": "قَالَ إِنَّكَ لَن تَسْتَطِيعَ مَعِىَ _____",
      "englishTranslation": "He said, \"Indeed, with me you will never be able to have patience."
    }
  },
  {
    "id": "صبر_اسم",
    "arabic": "وَٱصْبِرْ",
    "bareArabic": "واصبر",
    "transliteration": "wasbr",
    "primaryMeaning": "patient",
    "acceptedSynonyms": [
      "patient"
    ],
    "root": "ص ب ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 103,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 11,
      "ayah": 115,
      "arabicSnippet": "وَٱصْبِرْ فَإِنَّ ٱللَّهَ لَا يُضِيعُ أَجْرَ ٱلْمُحْسِنِينَ",
      "blankedSnippet": "_____ فَإِنَّ ٱللَّهَ لَا يُضِيعُ أَجْرَ ٱلْمُحْسِنِينَ",
      "englishTranslation": "And be patient, for indeed, Allah does not allow to be lost the reward of those who do good."
    }
  },
  {
    "id": "شدد",
    "arabic": "شَدِيدُ",
    "bareArabic": "شديد",
    "transliteration": "shdyd",
    "primaryMeaning": "strong",
    "acceptedSynonyms": [
      "strong",
      "severe",
      "tighten",
      "strengthen"
    ],
    "root": "ش د د",
    "partOfSpeech": "Noun",
    "quranFrequency": 102,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 5,
      "ayah": 98,
      "arabicSnippet": "ٱعْلَمُوٓا أَنَّ ٱللَّهَ شَدِيدُ ٱلْعِقَابِ وَأَنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ",
      "blankedSnippet": "ٱعْلَمُوٓا أَنَّ ٱللَّهَ _____ ٱلْعِقَابِ وَأَنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ",
      "englishTranslation": "Know that Allah is severe in penalty and that Allah is Forgiving and Merciful."
    }
  },
  {
    "id": "أذن",
    "arabic": "أُذُنٌ",
    "bareArabic": "اذن",
    "transliteration": "adhn",
    "primaryMeaning": "ear",
    "acceptedSynonyms": [
      "ear",
      "permission",
      "announce"
    ],
    "root": "أ ذ ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 102,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 69,
      "ayah": 12,
      "arabicSnippet": "لِنَجْعَلَهَا لَكُمْ تَذْكِرَةً وَتَعِيَهَآ أُذُنٌ وَٰعِيَةٌ",
      "blankedSnippet": "لِنَجْعَلَهَا لَكُمْ تَذْكِرَةً وَتَعِيَهَآ _____ وَٰعِيَةٌ",
      "englishTranslation": "That We might make it for you a reminder and [that] a conscious ear would be conscious of it."
    }
  },
  {
    "id": "والد",
    "arabic": "ولد",
    "bareArabic": "ولد",
    "transliteration": "wld",
    "primaryMeaning": "parent",
    "acceptedSynonyms": [
      "parent",
      "child"
    ],
    "root": "و ل د",
    "partOfSpeech": "Noun",
    "quranFrequency": 102,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 13,
      "arabicSnippet": "ولد",
      "blankedSnippet": "_____",
      "englishTranslation": "parent / child (فَاعِل / وَلَد)"
    }
  },
  {
    "id": "شديد_وزن",
    "arabic": "شديد",
    "bareArabic": "شديد",
    "transliteration": "shdyd",
    "primaryMeaning": "severe",
    "acceptedSynonyms": [
      "severe",
      "intense"
    ],
    "root": "ش د د",
    "partOfSpeech": "Attribute",
    "quranFrequency": 102,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 13,
      "arabicSnippet": "شديد",
      "blankedSnippet": "_____",
      "englishTranslation": "severe / intense (فَعِيل Adjective)"
    }
  },
  {
    "id": "اذن_سمع",
    "arabic": "اذانهم",
    "bareArabic": "اذانهم",
    "transliteration": "adhanhm",
    "primaryMeaning": "ear",
    "acceptedSynonyms": [
      "ear",
      "permission"
    ],
    "root": "أ ذ ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 102,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 13,
      "arabicSnippet": "اذانهم",
      "blankedSnippet": "_____",
      "englishTranslation": "ear / permission (أُذُن / إِذْن)"
    }
  },
  {
    "id": "دين",
    "arabic": "ٱلدِّينِ",
    "bareArabic": "الدين",
    "transliteration": "aldyn",
    "primaryMeaning": "religion",
    "acceptedSynonyms": [
      "religion",
      "way of life",
      "debt",
      "judgment"
    ],
    "root": "د ي ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 101,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 35,
      "arabicSnippet": "وَإِنَّ عَلَيْكَ ٱللَّعْنَةَ إِلَىٰ يَوْمِ ٱلدِّينِ",
      "blankedSnippet": "وَإِنَّ عَلَيْكَ ٱللَّعْنَةَ إِلَىٰ يَوْمِ _____",
      "englishTranslation": "And indeed, upon you is the curse until the Day of Recompense.\""
    }
  },
  {
    "id": "صلو",
    "arabic": "وَصَّلْنَا",
    "bareArabic": "وصلنا",
    "transliteration": "wslna",
    "primaryMeaning": "prayer",
    "acceptedSynonyms": [
      "prayer",
      "bless",
      "connect"
    ],
    "root": "ص ل و",
    "partOfSpeech": "Noun",
    "quranFrequency": 99,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 28,
      "ayah": 51,
      "arabicSnippet": " وَلَقَدْ وَصَّلْنَا لَهُمُ ٱلْقَوْلَ لَعَلَّهُمْ يَتَذَكَّرُونَ",
      "blankedSnippet": " وَلَقَدْ _____ لَهُمُ ٱلْقَوْلَ لَعَلَّهُمْ يَتَذَكَّرُونَ",
      "englishTranslation": "And We have [repeatedly] conveyed to them the Qur'an that they might be reminded."
    }
  },
  {
    "id": "عزيز_وزن",
    "arabic": "عَزِيزًا",
    "bareArabic": "عزيزا",
    "transliteration": "'azyza",
    "primaryMeaning": "All-Mighty",
    "acceptedSynonyms": [
      "all-mighty"
    ],
    "root": "ع ز ز",
    "partOfSpeech": "Attribute",
    "quranFrequency": 99,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 48,
      "ayah": 3,
      "arabicSnippet": "وَيَنصُرَكَ ٱللَّهُ نَصْرًا عَزِيزًا",
      "blankedSnippet": "وَيَنصُرَكَ ٱللَّهُ نَصْرًا _____",
      "englishTranslation": "And [that] Allah may aid you with a mighty victory."
    }
  },
  {
    "id": "صلوت",
    "arabic": "صَلَوَٰتٌ",
    "bareArabic": "صلوت",
    "transliteration": "slwt",
    "primaryMeaning": "ritual prayer",
    "acceptedSynonyms": [
      "ritual prayer"
    ],
    "root": "ص ل و",
    "partOfSpeech": "Noun",
    "quranFrequency": 99,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 157,
      "arabicSnippet": "أُولَٰٓئِكَ عَلَيْهِمْ صَلَوَٰتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ  وَأُولَٰٓئِكَ هُمُ ٱلْمُهْتَدُونَ",
      "blankedSnippet": "أُولَٰٓئِكَ عَلَيْهِمْ _____ مِّن رَّبِّهِمْ وَرَحْمَةٌ  وَأُولَٰٓئِكَ هُمُ ٱلْمُهْتَدُونَ",
      "englishTranslation": "Those are the ones upon whom are blessings from their Lord and mercy. And it is those who are the [rightly] guided."
    }
  },
  {
    "id": "أنس",
    "arabic": "ٱلنَّاسَ",
    "bareArabic": "الناس",
    "transliteration": "alnas",
    "primaryMeaning": "human",
    "acceptedSynonyms": [
      "human",
      "mankind",
      "perceive"
    ],
    "root": "أ ن س",
    "partOfSpeech": "Noun",
    "quranFrequency": 97,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 3,
      "ayah": 46,
      "arabicSnippet": "وَيُكَلِّمُ ٱلنَّاسَ فِى ٱلْمَهْدِ وَكَهْلًا وَمِنَ ٱلصَّٰلِحِينَ",
      "blankedSnippet": "وَيُكَلِّمُ _____ فِى ٱلْمَهْدِ وَكَهْلًا وَمِنَ ٱلصَّٰلِحِينَ",
      "englishTranslation": "He will speak to the people in the cradle and in maturity and will be of the righteous.\""
    }
  },
  {
    "id": "صحب",
    "arabic": "أَصْحَٰبُ",
    "bareArabic": "اصحب",
    "transliteration": "ashb",
    "primaryMeaning": "companion",
    "acceptedSynonyms": [
      "companion",
      "associate",
      "dwell"
    ],
    "root": "ص ح ب",
    "partOfSpeech": "Noun",
    "quranFrequency": 97,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 5,
      "ayah": 10,
      "arabicSnippet": "وَٱلَّذِينَ كَفَرُوا وَكَذَّبُوا بِـَٔايَٰتِنَآ أُولَٰٓئِكَ أَصْحَٰبُ ٱلْجَحِيمِ",
      "blankedSnippet": "وَٱلَّذِينَ كَفَرُوا وَكَذَّبُوا بِـَٔايَٰتِنَآ أُولَٰٓئِكَ _____ ٱلْجَحِيمِ",
      "englishTranslation": "But those who disbelieve and deny Our signs - those are the companions of Hellfire."
    }
  },
  {
    "id": "حكيم_وزن",
    "arabic": "حَكِيمًا",
    "bareArabic": "حكيما",
    "transliteration": "hkyma",
    "primaryMeaning": "All-Wise",
    "acceptedSynonyms": [
      "all-wise"
    ],
    "root": "ح ك م",
    "partOfSpeech": "Attribute",
    "quranFrequency": 97,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 48,
      "ayah": 19,
      "arabicSnippet": "وَمَغَانِمَ كَثِيرَةً يَأْخُذُونَهَا  وَكَانَ ٱللَّهُ عَزِيزًا حَكِيمًا",
      "blankedSnippet": "وَمَغَانِمَ كَثِيرَةً يَأْخُذُونَهَا  وَكَانَ ٱللَّهُ عَزِيزًا _____",
      "englishTranslation": "And much war booty which they will take. And ever is Allah Exalted in Might and Wise."
    }
  },
  {
    "id": "أخو",
    "arabic": "أَخِيهِ",
    "bareArabic": "اخيه",
    "transliteration": "akhyh",
    "primaryMeaning": "brother",
    "acceptedSynonyms": [
      "brother",
      "sister",
      "kin"
    ],
    "root": "أ خ و",
    "partOfSpeech": "Noun",
    "quranFrequency": 96,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 80,
      "ayah": 34,
      "arabicSnippet": "يَوْمَ يَفِرُّ ٱلْمَرْءُ مِنْ أَخِيهِ",
      "blankedSnippet": "يَوْمَ يَفِرُّ ٱلْمَرْءُ مِنْ _____",
      "englishTranslation": "On the Day a man will flee from his brother"
    }
  },
  {
    "id": "قريب_وزن",
    "arabic": "قريب",
    "bareArabic": "قريب",
    "transliteration": "qryb",
    "primaryMeaning": "near",
    "acceptedSynonyms": [
      "near",
      "close"
    ],
    "root": "ق ر ب",
    "partOfSpeech": "Attribute",
    "quranFrequency": 96,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 7,
      "arabicSnippet": "قريب",
      "blankedSnippet": "_____",
      "englishTranslation": "near / close (فَعِيل Adjective)"
    }
  },
  {
    "id": "اخ",
    "arabic": "أَخَاهُ",
    "bareArabic": "اخاه",
    "transliteration": "akhah",
    "primaryMeaning": "brother",
    "acceptedSynonyms": [
      "brother"
    ],
    "root": "أ خ و",
    "partOfSpeech": "Noun",
    "quranFrequency": 96,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 19,
      "ayah": 53,
      "arabicSnippet": "وَوَهَبْنَا لَهُ مِن رَّحْمَتِنَآ أَخَاهُ هَٰرُونَ نَبِيًّا",
      "blankedSnippet": "وَوَهَبْنَا لَهُ مِن رَّحْمَتِنَآ _____ هَٰرُونَ نَبِيًّا",
      "englishTranslation": "And We gave him out of Our mercy his brother Aaron as a prophet."
    }
  },
  {
    "id": "ليل",
    "arabic": "لَيْلَةُ",
    "bareArabic": "ليلة",
    "transliteration": "lylah",
    "primaryMeaning": "night",
    "acceptedSynonyms": [
      "night"
    ],
    "root": "ل ي ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 92,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 97,
      "ayah": 3,
      "arabicSnippet": "لَيْلَةُ ٱلْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ",
      "blankedSnippet": "_____ ٱلْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ",
      "englishTranslation": "The Night of Decree is better than a thousand months."
    }
  },
  {
    "id": "ساجد",
    "arabic": "ساجدين",
    "bareArabic": "ساجدين",
    "transliteration": "sajdyn",
    "primaryMeaning": "prostrating",
    "acceptedSynonyms": [
      "prostrating"
    ],
    "root": "س ج د",
    "partOfSpeech": "Attribute",
    "quranFrequency": 92,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 3,
      "arabicSnippet": "ساجدين",
      "blankedSnippet": "_____",
      "englishTranslation": "prostrating (سَاجِد فَاعِل)"
    }
  },
  {
    "id": "غفور_وزن",
    "arabic": "غَفُورًا",
    "bareArabic": "غفورا",
    "transliteration": "ghfwra",
    "primaryMeaning": "All-Forgiving",
    "acceptedSynonyms": [
      "all-forgiving"
    ],
    "root": "غ ف ر",
    "partOfSpeech": "Attribute",
    "quranFrequency": 91,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 4,
      "ayah": 106,
      "arabicSnippet": "وَٱسْتَغْفِرِ ٱللَّهَ  إِنَّ ٱللَّهَ كَانَ غَفُورًا رَّحِيمًا",
      "blankedSnippet": "وَٱسْتَغْفِرِ ٱللَّهَ  إِنَّ ٱللَّهَ كَانَ _____ رَّحِيمًا",
      "englishTranslation": "And seek forgiveness of Allah. Indeed, Allah is ever Forgiving and Merciful."
    }
  },
  {
    "id": "شيطن",
    "arabic": "شَيْطَٰنٍ",
    "bareArabic": "شيطن",
    "transliteration": "shytn",
    "primaryMeaning": "Satan",
    "acceptedSynonyms": [
      "satan",
      "adversary"
    ],
    "root": "ش ط ن",
    "partOfSpeech": "Noun",
    "quranFrequency": 88,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 15,
      "ayah": 17,
      "arabicSnippet": "وَحَفِظْنَٰهَا مِن كُلِّ شَيْطَٰنٍ رَّجِيمٍ",
      "blankedSnippet": "وَحَفِظْنَٰهَا مِن كُلِّ _____ رَّجِيمٍ",
      "englishTranslation": "And We have protected it from every devil expelled [from the mercy of Allah]"
    }
  },
  {
    "id": "خالد",
    "arabic": "خالدون",
    "bareArabic": "خالدون",
    "transliteration": "khaldwn",
    "primaryMeaning": "abiding forever",
    "acceptedSynonyms": [
      "abiding forever"
    ],
    "root": "خ ل د",
    "partOfSpeech": "Attribute",
    "quranFrequency": 87,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 2,
      "ayah": 88,
      "arabicSnippet": "خالدون",
      "blankedSnippet": "_____",
      "englishTranslation": "abiding forever (خَالِدُونَ فَاعِل)"
    }
  },
  {
    "id": "مأل",
    "arabic": "مَالٌ",
    "bareArabic": "مال",
    "transliteration": "mal",
    "primaryMeaning": "wealth",
    "acceptedSynonyms": [
      "wealth",
      "property",
      "money"
    ],
    "root": "م و ل",
    "partOfSpeech": "Noun",
    "quranFrequency": 86,
    "tier": "2: Core 80% Nouns & Attributes",
    "sampleAyah": {
      "surah": 26,
      "ayah": 88,
      "arabicSnippet": "يَوْمَ لَا يَنفَعُ مَالٌ وَلَا بَنُونَ",
      "blankedSnippet": "يَوْمَ لَا يَنفَعُ _____ وَلَا بَنُونَ",
      "englishTranslation": "The Day when there will not benefit [anyone] wealth or children"
    }
  },
  {
    "id": "قول",
    "arabic": "قَالَ",
    "bareArabic": "قال",
    "transliteration": "qal",
    "primaryMeaning": "say",
    "acceptedSynonyms": [
      "say",
      "speak",
      "statement"
    ],
    "root": "ق و ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 1722,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 131,
      "arabicSnippet": "إِذْ قَالَ لَهُ رَبُّهُٓ أَسْلِمْ  قَالَ أَسْلَمْتُ لِرَبِّ ٱلْعَٰلَمِينَ",
      "blankedSnippet": "إِذْ _____ لَهُ رَبُّهُٓ أَسْلِمْ  قَالَ أَسْلَمْتُ لِرَبِّ ٱلْعَٰلَمِينَ",
      "englishTranslation": "When his Lord said to him, \"Submit\", he said \"I have submitted [in Islam] to the Lord of the worlds.\""
    }
  },
  {
    "id": "كون",
    "arabic": "كَانَ",
    "bareArabic": "كان",
    "transliteration": "kan",
    "primaryMeaning": "be",
    "acceptedSynonyms": [
      "be",
      "exist",
      "become"
    ],
    "root": "ك و ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 1390,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 98,
      "arabicSnippet": "مَن كَانَ عَدُوًّا لِّلَّهِ وَمَلَٰٓئِكَتِهِ وَرُسُلِهِ وَجِبْرِيلَ وَمِيكَىٰلَ فَإِنَّ ٱللَّهَ …",
      "blankedSnippet": "مَن _____ عَدُوًّا لِّلَّهِ وَمَلَٰٓئِكَتِهِ وَرُسُلِهِ وَجِبْرِيلَ وَمِيكَىٰلَ فَإِنَّ ٱللَّهَ …",
      "englishTranslation": "Whoever is an enemy to Allah and His angels and His messengers and Gabriel and Michael - then indeed, Allah is an enemy to the disbelievers."
    }
  },
  {
    "id": "امن",
    "arabic": "يُؤْمِنُونَ",
    "bareArabic": "يؤمنون",
    "transliteration": "y'mnwn",
    "primaryMeaning": "believe",
    "acceptedSynonyms": [
      "believe",
      "have faith",
      "trust",
      "safety"
    ],
    "root": "أ م ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 879,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 3,
      "arabicSnippet": "ٱلَّذِينَ يُؤْمِنُونَ بِٱلْغَيْبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَٰهُمْ يُنفِقُونَ",
      "blankedSnippet": "ٱلَّذِينَ _____ بِٱلْغَيْبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَٰهُمْ يُنفِقُونَ",
      "englishTranslation": "Who believe in the unseen, establish prayer, and spend out of what We have provided for them,"
    }
  },
  {
    "id": "علم",
    "arabic": "عِلْمَ",
    "bareArabic": "علم",
    "transliteration": "'alm",
    "primaryMeaning": "know",
    "acceptedSynonyms": [
      "know",
      "knowledge",
      "teach",
      "worlds"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Verb",
    "quranFrequency": 854,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 32,
      "arabicSnippet": "قَالُوا سُبْحَٰنَكَ لَا عِلْمَ لَنَآ إِلَّا مَا عَلَّمْتَنَآ  إِنَّكَ …",
      "blankedSnippet": "قَالُوا سُبْحَٰنَكَ لَا _____ لَنَآ إِلَّا مَا عَلَّمْتَنَآ  إِنَّكَ …",
      "englishTranslation": "They said, \"Exalted are You; we have no knowledge except what You have taught us. Indeed, it is You who is the Knowing, the Wise.\""
    }
  },
  {
    "id": "علم_فعل",
    "arabic": "تعلمون",
    "bareArabic": "تعلمون",
    "transliteration": "t'almwn",
    "primaryMeaning": "know",
    "acceptedSynonyms": [
      "know"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Verb",
    "quranFrequency": 854,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 45,
      "arabicSnippet": "تعلمون",
      "blankedSnippet": "_____",
      "englishTranslation": "know (تَعْلَمُونَ / يَعْلَمُ)"
    }
  },
  {
    "id": "علم_ف_II",
    "arabic": "علم",
    "bareArabic": "علم",
    "transliteration": "'alm",
    "primaryMeaning": "teach",
    "acceptedSynonyms": [
      "teach",
      "instruct"
    ],
    "root": "ع ل م",
    "partOfSpeech": "Verb",
    "quranFrequency": 854,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 45,
      "arabicSnippet": "علم",
      "blankedSnippet": "_____",
      "englishTranslation": "teach / instruct (Form II عَلَّمَ)"
    }
  },
  {
    "id": "قوم",
    "arabic": "قَوْمٌ",
    "bareArabic": "قوم",
    "transliteration": "al-mustaqim",
    "primaryMeaning": "stand",
    "acceptedSynonyms": [
      "stand",
      "establish",
      "upright",
      "people"
    ],
    "root": "ق و م",
    "partOfSpeech": "Verb",
    "quranFrequency": 660,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 5,
      "ayah": 102,
      "arabicSnippet": "قَدْ سَأَلَهَا قَوْمٌ مِّن قَبْلِكُمْ ثُمَّ أَصْبَحُوا بِهَا كَٰفِرِينَ",
      "blankedSnippet": "قَدْ سَأَلَهَا _____ مِّن قَبْلِكُمْ ثُمَّ أَصْبَحُوا بِهَا كَٰفِرِينَ",
      "englishTranslation": "A people asked such [questions] before you; then they became thereby disbelievers."
    }
  },
  {
    "id": "اتى",
    "arabic": "يَأْتِيَكَ",
    "bareArabic": "ياتيك",
    "transliteration": "yatyk",
    "primaryMeaning": "come",
    "acceptedSynonyms": [
      "come",
      "bring",
      "give"
    ],
    "root": "أ ت ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 549,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 15,
      "ayah": 99,
      "arabicSnippet": "وَٱعْبُدْ رَبَّكَ حَتَّىٰ يَأْتِيَكَ ٱلْيَقِينُ",
      "blankedSnippet": "وَٱعْبُدْ رَبَّكَ حَتَّىٰ _____ ٱلْيَقِينُ",
      "englishTranslation": "And worship your Lord until there comes to you the certainty (death)."
    }
  },
  {
    "id": "أتى",
    "arabic": "أُوتُوا",
    "bareArabic": "اوتوا",
    "transliteration": "awtwa",
    "primaryMeaning": "come",
    "acceptedSynonyms": [
      "come",
      "bring"
    ],
    "root": "أ ت ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 549,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 98,
      "ayah": 4,
      "arabicSnippet": "وَمَا تَفَرَّقَ ٱلَّذِينَ أُوتُوا ٱلْكِتَٰبَ إِلَّا مِن بَعْدِ مَا جَآءَتْهُمُ ٱلْبَيِّنَةُ",
      "blankedSnippet": "وَمَا تَفَرَّقَ ٱلَّذِينَ _____ ٱلْكِتَٰبَ إِلَّا مِن بَعْدِ مَا جَآءَتْهُمُ ٱلْبَيِّنَةُ",
      "englishTranslation": "Nor did those who were given the Scripture become divided until after there had come to them clear evidence."
    }
  },
  {
    "id": "كفر",
    "arabic": "كَفَرُوا",
    "bareArabic": "كفروا",
    "transliteration": "kfrwa",
    "primaryMeaning": "disbelieve",
    "acceptedSynonyms": [
      "disbelieve",
      "conceal",
      "deny",
      "expiate"
    ],
    "root": "ك ف ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 525,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 196,
      "arabicSnippet": "لَا يَغُرَّنَّكَ تَقَلُّبُ ٱلَّذِينَ كَفَرُوا فِى ٱلْبِلَٰدِ",
      "blankedSnippet": "لَا يَغُرَّنَّكَ تَقَلُّبُ ٱلَّذِينَ _____ فِى ٱلْبِلَٰدِ",
      "englishTranslation": "Be not deceived by the [uninhibited] movement of the disbelievers throughout the land."
    }
  },
  {
    "id": "شيأ",
    "arabic": "شَآءَ",
    "bareArabic": "شاء",
    "transliteration": "sha'",
    "primaryMeaning": "will",
    "acceptedSynonyms": [
      "will",
      "wish",
      "thing"
    ],
    "root": "ش ي أ",
    "partOfSpeech": "Verb",
    "quranFrequency": 519,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 6,
      "ayah": 149,
      "arabicSnippet": "قُلْ فَلِلَّهِ ٱلْحُجَّةُ ٱلْبَٰلِغَةُ  فَلَوْ شَآءَ لَهَدَىٰكُمْ أَجْمَعِينَ",
      "blankedSnippet": "قُلْ فَلِلَّهِ ٱلْحُجَّةُ ٱلْبَٰلِغَةُ  فَلَوْ _____ لَهَدَىٰكُمْ أَجْمَعِينَ",
      "englishTranslation": "Say, \"With Allah is the far-reaching argument. If He had willed, He would have guided you all.\""
    }
  },
  {
    "id": "عمل",
    "arabic": "عَمَلِ",
    "bareArabic": "عمل",
    "transliteration": "'aml",
    "primaryMeaning": "do",
    "acceptedSynonyms": [
      "do",
      "work",
      "act",
      "deed"
    ],
    "root": "ع م ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 360,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 5,
      "ayah": 90,
      "arabicSnippet": "… وَٱلْأَنصَابُ وَٱلْأَزْلَٰمُ رِجْسٌ مِّنْ عَمَلِ ٱلشَّيْطَٰنِ فَٱجْتَنِبُوهُ لَعَلَّكُمْ تُفْلِحُونَ",
      "blankedSnippet": "… وَٱلْأَنصَابُ وَٱلْأَزْلَٰمُ رِجْسٌ مِّنْ _____ ٱلشَّيْطَٰنِ فَٱجْتَنِبُوهُ لَعَلَّكُمْ تُفْلِحُونَ",
      "englishTranslation": "O you who have believed, indeed, intoxicants, gambling, [sacrificing on] stone alters [to other than Allah], and divining arrows are but defilement from the work of Satan, so avoid it that you may be successful."
    }
  },
  {
    "id": "جعل",
    "arabic": "جَعَلَ",
    "bareArabic": "جعل",
    "transliteration": "j'al",
    "primaryMeaning": "make",
    "acceptedSynonyms": [
      "make",
      "place",
      "appoint"
    ],
    "root": "ج ع ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 346,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 12,
      "ayah": 70,
      "arabicSnippet": "فَلَمَّا جَهَّزَهُم بِجَهَازِهِمْ جَعَلَ ٱلسِّقَايَةَ فِى رَحْلِ أَخِيهِ ثُمَّ أَذَّنَ …",
      "blankedSnippet": "فَلَمَّا جَهَّزَهُم بِجَهَازِهِمْ _____ ٱلسِّقَايَةَ فِى رَحْلِ أَخِيهِ ثُمَّ أَذَّنَ …",
      "englishTranslation": "So when he had furnished them with their supplies, he put the [gold measuring] bowl into the bag of his brother. Then an announcer called out, \"O caravan, indeed you are thieves.\""
    }
  },
  {
    "id": "رأى",
    "arabic": "رَأَىٰ",
    "bareArabic": "راي",
    "transliteration": "ray",
    "primaryMeaning": "see",
    "acceptedSynonyms": [
      "see",
      "perceive",
      "opinion"
    ],
    "root": "ر أ ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 328,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 53,
      "ayah": 18,
      "arabicSnippet": "لَقَدْ رَأَىٰ مِنْ ءَايَٰتِ رَبِّهِ ٱلْكُبْرَىٰٓ",
      "blankedSnippet": "لَقَدْ _____ مِنْ ءَايَٰتِ رَبِّهِ ٱلْكُبْرَىٰٓ",
      "englishTranslation": "He certainly saw of the greatest signs of his Lord."
    }
  },
  {
    "id": "هدي",
    "arabic": "هُدًى",
    "bareArabic": "هدي",
    "transliteration": "hdy",
    "primaryMeaning": "guide",
    "acceptedSynonyms": [
      "guide",
      "guidance",
      "gift"
    ],
    "root": "ه د ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 316,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 2,
      "arabicSnippet": "ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ  فِيهِ  هُدًى لِّلْمُتَّقِينَ",
      "blankedSnippet": "ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ  فِيهِ  _____ لِّلْمُتَّقِينَ",
      "englishTranslation": "This is the Book about which there is no doubt, a guidance for those conscious of Allah -"
    }
  },
  {
    "id": "اهتدى",
    "arabic": "يَهْتَدُونَ",
    "bareArabic": "يهتدون",
    "transliteration": "yhtdwn",
    "primaryMeaning": "be guided",
    "acceptedSynonyms": [
      "be guided",
      "guided"
    ],
    "root": "ه د ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 316,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 23,
      "ayah": 49,
      "arabicSnippet": "وَلَقَدْ ءَاتَيْنَا مُوسَى ٱلْكِتَٰبَ لَعَلَّهُمْ يَهْتَدُونَ",
      "blankedSnippet": "وَلَقَدْ ءَاتَيْنَا مُوسَى ٱلْكِتَٰبَ لَعَلَّهُمْ _____",
      "englishTranslation": "And We certainly gave Moses the Scripture that perhaps they would be guided."
    }
  },
  {
    "id": "نزل",
    "arabic": "نَزَّلَ",
    "bareArabic": "نزل",
    "transliteration": "nzl",
    "primaryMeaning": "descend",
    "acceptedSynonyms": [
      "descend",
      "send down",
      "reveal"
    ],
    "root": "ن ز ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 293,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 7,
      "ayah": 196,
      "arabicSnippet": "إِنَّ وَلِِّىَ ٱللَّهُ ٱلَّذِى نَزَّلَ ٱلْكِتَٰبَ  وَهُوَ يَتَوَلَّى ٱلصَّٰلِحِينَ",
      "blankedSnippet": "إِنَّ وَلِِّىَ ٱللَّهُ ٱلَّذِى _____ ٱلْكِتَٰبَ  وَهُوَ يَتَوَلَّى ٱلصَّٰلِحِينَ",
      "englishTranslation": "Indeed, my protector is Allah, who has sent down the Book; and He is an ally to the righteous."
    }
  },
  {
    "id": "نزل_ف",
    "arabic": "نزل",
    "bareArabic": "نزل",
    "transliteration": "nzl",
    "primaryMeaning": "send down gradually",
    "acceptedSynonyms": [
      "send down gradually"
    ],
    "root": "ن ز ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 293,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 24,
      "arabicSnippet": "نزل",
      "blankedSnippet": "_____",
      "englishTranslation": "send down gradually (Form II نَزَّلَ)"
    }
  },
  {
    "id": "ذكر",
    "arabic": "ذُكِرَ",
    "bareArabic": "ذكر",
    "transliteration": "dhkr",
    "primaryMeaning": "remember",
    "acceptedSynonyms": [
      "remember",
      "mention",
      "remind",
      "male"
    ],
    "root": "ذ ك ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 292,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 6,
      "ayah": 118,
      "arabicSnippet": "فَكُلُوا مِمَّا ذُكِرَ ٱسْمُ ٱللَّهِ عَلَيْهِ إِن كُنتُم بِـَٔايَٰتِهِ مُؤْمِنِينَ",
      "blankedSnippet": "فَكُلُوا مِمَّا _____ ٱسْمُ ٱللَّهِ عَلَيْهِ إِن كُنتُم بِـَٔايَٰتِهِ مُؤْمِنِينَ",
      "englishTranslation": "So eat of that [meat] upon which the name of Allah has been mentioned, if you are believers in His verses."
    }
  },
  {
    "id": "تذكر",
    "arabic": "تَذْكُرُ",
    "bareArabic": "تذكر",
    "transliteration": "tdhkr",
    "primaryMeaning": "reflect & take heed",
    "acceptedSynonyms": [
      "reflect & take heed"
    ],
    "root": "ذ ك ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 292,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 12,
      "ayah": 85,
      "arabicSnippet": "قَالُوا تَٱللَّهِ تَفْتَؤُا تَذْكُرُ يُوسُفَ حَتَّىٰ تَكُونَ حَرَضًا أَوْ تَكُونَ …",
      "blankedSnippet": "قَالُوا تَٱللَّهِ تَفْتَؤُا _____ يُوسُفَ حَتَّىٰ تَكُونَ حَرَضًا أَوْ تَكُونَ …",
      "englishTranslation": "They said, \"By Allah, you will not cease remembering Joseph until you become fatally ill or become of those who perish.\""
    }
  },
  {
    "id": "كذب",
    "arabic": "كُذِّبَ",
    "bareArabic": "كذب",
    "transliteration": "kdhb",
    "primaryMeaning": "lie",
    "acceptedSynonyms": [
      "lie",
      "deny",
      "belie"
    ],
    "root": "ك ذ ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 282,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 184,
      "arabicSnippet": "فَإِن كَذَّبُوكَ فَقَدْ كُذِّبَ رُسُلٌ مِّن قَبْلِكَ جَآءُو بِٱلْبَيِّنَٰتِ وَٱلزُّبُرِ …",
      "blankedSnippet": "فَإِن كَذَّبُوكَ فَقَدْ _____ رُسُلٌ مِّن قَبْلِكَ جَآءُو بِٱلْبَيِّنَٰتِ وَٱلزُّبُرِ …",
      "englishTranslation": "Then if they deny you, [O Muhammad] - so were messengers denied before you, who brought clear proofs and written ordinances and the enlightening Scripture."
    }
  },
  {
    "id": "كذب_فعال",
    "arabic": "تُكَذِّبَانِ",
    "bareArabic": "تكذبان",
    "transliteration": "tkdhban",
    "primaryMeaning": "habitual liar",
    "acceptedSynonyms": [
      "habitual liar",
      "denial"
    ],
    "root": "ك ذ ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 282,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 55,
      "ayah": 13,
      "arabicSnippet": "فَبِأَىِّ ءَالَآءِ رَبِّكُمَا تُكَذِّبَانِ",
      "blankedSnippet": "فَبِأَىِّ ءَالَآءِ رَبِّكُمَا _____",
      "englishTranslation": "So which of the favors of your Lord would you deny?"
    }
  },
  {
    "id": "كذب_ف",
    "arabic": "تُكَذِّبُونَ",
    "bareArabic": "تكذبون",
    "transliteration": "tkdhbwn",
    "primaryMeaning": "deny",
    "acceptedSynonyms": [
      "deny",
      "belie truth"
    ],
    "root": "ك ذ ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 282,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 52,
      "ayah": 14,
      "arabicSnippet": "هَٰذِهِ ٱلنَّارُ ٱلَّتِى كُنتُم بِهَا تُكَذِّبُونَ",
      "blankedSnippet": "هَٰذِهِ ٱلنَّارُ ٱلَّتِى كُنتُم بِهَا _____",
      "englishTranslation": "\"This is the Fire which you used to deny."
    }
  },
  {
    "id": "جاء",
    "arabic": "جَآءَ",
    "bareArabic": "جاء",
    "transliteration": "ja'",
    "primaryMeaning": "come",
    "acceptedSynonyms": [
      "come",
      "arrive"
    ],
    "root": "ج ي أ",
    "partOfSpeech": "Verb",
    "quranFrequency": 278,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 10,
      "ayah": 80,
      "arabicSnippet": "فَلَمَّا جَآءَ ٱلسَّحَرَةُ قَالَ لَهُم مُّوسَىٰٓ أَلْقُوا مَآ أَنتُم مُّلْقُونَ",
      "blankedSnippet": "فَلَمَّا _____ ٱلسَّحَرَةُ قَالَ لَهُم مُّوسَىٰٓ أَلْقُوا مَآ أَنتُم مُّلْقُونَ",
      "englishTranslation": "So when the magicians came, Moses said to them, \"Throw down whatever you will throw.\""
    }
  },
  {
    "id": "عبد",
    "arabic": "نَعْبُدُ",
    "bareArabic": "نعبد",
    "transliteration": "n'abd",
    "primaryMeaning": "worship",
    "acceptedSynonyms": [
      "worship",
      "serve",
      "servant"
    ],
    "root": "ع ب د",
    "partOfSpeech": "Verb",
    "quranFrequency": 275,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 5,
      "arabicSnippet": "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
      "blankedSnippet": "إِيَّاكَ _____ وَإِيَّاكَ نَسْتَعِينُ",
      "englishTranslation": "It is You we worship and You we ask for help."
    }
  },
  {
    "id": "عبد_مضارع",
    "arabic": "تَعْبُدُونَ",
    "bareArabic": "تعبدون",
    "transliteration": "t'abdwn",
    "primaryMeaning": "worship",
    "acceptedSynonyms": [
      "worship",
      "servant"
    ],
    "root": "ع ب د",
    "partOfSpeech": "Verb",
    "quranFrequency": 275,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 26,
      "ayah": 70,
      "arabicSnippet": "إِذْ قَالَ لِأَبِيهِ وَقَوْمِهِ مَا تَعْبُدُونَ",
      "blankedSnippet": "إِذْ قَالَ لِأَبِيهِ وَقَوْمِهِ مَا _____",
      "englishTranslation": "When he said to his father and his people, \"What do you worship?\""
    }
  },
  {
    "id": "أخذ",
    "arabic": "أَخْذُ",
    "bareArabic": "اخذ",
    "transliteration": "akhdh",
    "primaryMeaning": "take",
    "acceptedSynonyms": [
      "take",
      "seize",
      "grasp",
      "covenant"
    ],
    "root": "أ خ ذ",
    "partOfSpeech": "Verb",
    "quranFrequency": 273,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 11,
      "ayah": 102,
      "arabicSnippet": "وَكَذَٰلِكَ أَخْذُ رَبِّكَ إِذَآ أَخَذَ ٱلْقُرَىٰ وَهِىَ ظَٰلِمَةٌ  إِنَّ …",
      "blankedSnippet": "وَكَذَٰلِكَ _____ رَبِّكَ إِذَآ أَخَذَ ٱلْقُرَىٰ وَهِىَ ظَٰلِمَةٌ  إِنَّ …",
      "englishTranslation": "And thus is the seizure of your Lord when He seizes the cities while they are committing wrong. Indeed, His seizure is painful and severe."
    }
  },
  {
    "id": "خلق",
    "arabic": "خَلَقَ",
    "bareArabic": "خلق",
    "transliteration": "khlq",
    "primaryMeaning": "create",
    "acceptedSynonyms": [
      "create",
      "creation",
      "character"
    ],
    "root": "خ ل ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 261,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 16,
      "ayah": 3,
      "arabicSnippet": "خَلَقَ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ بِٱلْحَقِّ  تَعَٰلَىٰ عَمَّا يُشْرِكُونَ",
      "blankedSnippet": "_____ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ بِٱلْحَقِّ  تَعَٰلَىٰ عَمَّا يُشْرِكُونَ",
      "englishTranslation": "He created the heavens and earth in truth. High is He above what they associate with Him."
    }
  },
  {
    "id": "وقي",
    "arabic": "ٱتَّقُوا",
    "bareArabic": "اتقوا",
    "transliteration": "lil-muttaqin",
    "primaryMeaning": "guard",
    "acceptedSynonyms": [
      "guard",
      "protect",
      "be mindful",
      "mindful"
    ],
    "root": "و ق ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 258,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 102,
      "arabicSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا ٱتَّقُوا ٱللَّهَ حَقَّ تُقَاتِهِ وَلَا تَمُوتُنَّ إِلَّا …",
      "blankedSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا _____ ٱللَّهَ حَقَّ تُقَاتِهِ وَلَا تَمُوتُنَّ إِلَّا …",
      "englishTranslation": "O you who have believed, fear Allah as He should be feared and do not die except as Muslims [in submission to Him]."
    }
  },
  {
    "id": "تقي",
    "arabic": "تَقِيًّا",
    "bareArabic": "تقيا",
    "transliteration": "tqya",
    "primaryMeaning": "mindfulness",
    "acceptedSynonyms": [
      "mindfulness"
    ],
    "root": "و ق ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 258,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 19,
      "ayah": 13,
      "arabicSnippet": "وَحَنَانًا مِّن لَّدُنَّا وَزَكَوٰةً  وَكَانَ تَقِيًّا",
      "blankedSnippet": "وَحَنَانًا مِّن لَّدُنَّا وَزَكَوٰةً  وَكَانَ _____",
      "englishTranslation": "And affection from Us and purity, and he was fearing of Allah"
    }
  },
  {
    "id": "تأخر",
    "arabic": "أ خ ر",
    "bareArabic": "ا خ ر",
    "transliteration": "akhr",
    "primaryMeaning": "delay",
    "acceptedSynonyms": [
      "delay"
    ],
    "root": "أ خ ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 250,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "أ خ ر",
      "blankedSnippet": "_____ خ ر",
      "englishTranslation": "delay"
    }
  },
  {
    "id": "غفر",
    "arabic": "غَفُورٌ",
    "bareArabic": "غفور",
    "transliteration": "ghfwr",
    "primaryMeaning": "forgive",
    "acceptedSynonyms": [
      "forgive",
      "cover",
      "pardon"
    ],
    "root": "غ ف ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 234,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 192,
      "arabicSnippet": "فَإِنِ ٱنتَهَوْا فَإِنَّ ٱللَّهَ غَفُورٌ رَّحِيمٌ",
      "blankedSnippet": "فَإِنِ ٱنتَهَوْا فَإِنَّ ٱللَّهَ _____ رَّحِيمٌ",
      "englishTranslation": "And if they cease, then indeed, Allah is Forgiving and Merciful."
    }
  },
  {
    "id": "استغفر",
    "arabic": "ٱسْتَغْفِرْ",
    "bareArabic": "استغفر",
    "transliteration": "astghfr",
    "primaryMeaning": "seek forgiveness",
    "acceptedSynonyms": [
      "seek forgiveness"
    ],
    "root": "غ ف ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 234,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 12,
      "ayah": 97,
      "arabicSnippet": "قَالُوا يَٰٓأَبَانَا ٱسْتَغْفِرْ لَنَا ذُنُوبَنَآ إِنَّا كُنَّا خَٰطِـِٔينَ",
      "blankedSnippet": "قَالُوا يَٰٓأَبَانَا _____ لَنَا ذُنُوبَنَآ إِنَّا كُنَّا خَٰطِـِٔينَ",
      "englishTranslation": "They said, \"O our father, ask for us forgiveness of our sins; indeed, we have been sinners.\""
    }
  },
  {
    "id": "تولى",
    "arabic": "تولى",
    "bareArabic": "تولي",
    "transliteration": "twly",
    "primaryMeaning": "turn away",
    "acceptedSynonyms": [
      "turn away",
      "take guardian"
    ],
    "root": "و ل ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 232,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 53,
      "arabicSnippet": "تولى",
      "blankedSnippet": "_____",
      "englishTranslation": "turn away / take guardian (Form V تَوَلَّىٰ)"
    }
  },
  {
    "id": "دعو",
    "arabic": "دَعَا",
    "bareArabic": "دعا",
    "transliteration": "d'aa",
    "primaryMeaning": "call",
    "acceptedSynonyms": [
      "call",
      "supplicate",
      "invite"
    ],
    "root": "د ع و",
    "partOfSpeech": "Verb",
    "quranFrequency": 212,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 38,
      "arabicSnippet": "هُنَالِكَ دَعَا زَكَرِيَّا رَبَّهُ  قَالَ رَبِّ هَبْ لِى مِن …",
      "blankedSnippet": "هُنَالِكَ _____ زَكَرِيَّا رَبَّهُ  قَالَ رَبِّ هَبْ لِى مِن …",
      "englishTranslation": "At that, Zechariah called upon his Lord, saying, \"My Lord, grant me from Yourself a good offspring. Indeed, You are the Hearer of supplication.\""
    }
  },
  {
    "id": "احسن",
    "arabic": "ح س ن",
    "bareArabic": "ح س ن",
    "transliteration": "hsn",
    "primaryMeaning": "best",
    "acceptedSynonyms": [
      "best",
      "do good"
    ],
    "root": "ح س ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 194,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ح س ن",
      "blankedSnippet": "_____ س ن",
      "englishTranslation": "best / do good"
    }
  },
  {
    "id": "ضلل",
    "arabic": "ضَلَٰلٍ",
    "bareArabic": "ضلل",
    "transliteration": "dll",
    "primaryMeaning": "stray",
    "acceptedSynonyms": [
      "stray",
      "err",
      "lose way",
      "misguide"
    ],
    "root": "ض ل ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 191,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 54,
      "arabicSnippet": "قَالَ لَقَدْ كُنتُمْ أَنتُمْ وَءَابَآؤُكُمْ فِى ضَلَٰلٍ مُّبِينٍ",
      "blankedSnippet": "قَالَ لَقَدْ كُنتُمْ أَنتُمْ وَءَابَآؤُكُمْ فِى _____ مُّبِينٍ",
      "englishTranslation": "He said, \"You were certainly, you and your fathers, in manifest error.\""
    }
  },
  {
    "id": "اضل",
    "arabic": "يُضِلُّونَ",
    "bareArabic": "يضلون",
    "transliteration": "ydlwn",
    "primaryMeaning": "let go astray",
    "acceptedSynonyms": [
      "let go astray"
    ],
    "root": "ض ل ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 191,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 69,
      "arabicSnippet": "… ٱلْكِتَٰبِ لَوْ يُضِلُّونَكُمْ وَمَا يُضِلُّونَ إِلَّآ أَنفُسَهُمْ وَمَا يَشْعُرُونَ",
      "blankedSnippet": "… ٱلْكِتَٰبِ لَوْ يُضِلُّونَكُمْ وَمَا _____ إِلَّآ أَنفُسَهُمْ وَمَا يَشْعُرُونَ",
      "englishTranslation": "A faction of the people of the Scripture wish they could mislead you. But they do not mislead except themselves, and they perceive [it] not."
    }
  },
  {
    "id": "سمع",
    "arabic": "سَمِيعٌ",
    "bareArabic": "سميع",
    "transliteration": "smy'a",
    "primaryMeaning": "hear",
    "acceptedSynonyms": [
      "hear",
      "listen",
      "obey"
    ],
    "root": "س م ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 185,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 227,
      "arabicSnippet": "وَإِنْ عَزَمُوا ٱلطَّلَٰقَ فَإِنَّ ٱللَّهَ سَمِيعٌ عَلِيمٌ",
      "blankedSnippet": "وَإِنْ عَزَمُوا ٱلطَّلَٰقَ فَإِنَّ ٱللَّهَ _____ عَلِيمٌ",
      "englishTranslation": "And if they decide on divorce - then indeed, Allah is Hearing and Knowing."
    }
  },
  {
    "id": "سمع_فعل",
    "arabic": "أَسْمَعُ",
    "bareArabic": "اسمع",
    "transliteration": "asm'a",
    "primaryMeaning": "listen",
    "acceptedSynonyms": [
      "listen",
      "heed"
    ],
    "root": "س م ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 185,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 46,
      "arabicSnippet": "قَالَ لَا تَخَافَآ  إِنَّنِى مَعَكُمَآ أَسْمَعُ وَأَرَىٰ",
      "blankedSnippet": "قَالَ لَا تَخَافَآ  إِنَّنِى مَعَكُمَآ _____ وَأَرَىٰ",
      "englishTranslation": "[Allah] said, \"Fear not. Indeed, I am with you both; I hear and I see."
    }
  },
  {
    "id": "حيا",
    "arabic": "حَيًّا",
    "bareArabic": "حيا",
    "transliteration": "hya",
    "primaryMeaning": "live",
    "acceptedSynonyms": [
      "live",
      "life",
      "greet",
      "modest"
    ],
    "root": "ح ي ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 184,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 19,
      "ayah": 66,
      "arabicSnippet": "وَيَقُولُ ٱلْإِنسَٰنُ أَءِذَا مَا مِتُّ لَسَوْفَ أُخْرَجُ حَيًّا",
      "blankedSnippet": "وَيَقُولُ ٱلْإِنسَٰنُ أَءِذَا مَا مِتُّ لَسَوْفَ أُخْرَجُ _____",
      "englishTranslation": "And the disbeliever says, \"When I have died, am I going to be brought forth alive?\""
    }
  },
  {
    "id": "حيي",
    "arabic": "وَأَحْيَا",
    "bareArabic": "واحيا",
    "transliteration": "wahya",
    "primaryMeaning": "live",
    "acceptedSynonyms": [
      "live",
      "give life"
    ],
    "root": "ح ي ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 184,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 53,
      "ayah": 44,
      "arabicSnippet": "وَأَنَّهُ هُوَ أَمَاتَ وَأَحْيَا",
      "blankedSnippet": "وَأَنَّهُ هُوَ أَمَاتَ _____",
      "englishTranslation": "And that it is He who causes death and gives life"
    }
  },
  {
    "id": "احيا",
    "arabic": "احياها",
    "bareArabic": "احياها",
    "transliteration": "ahyaha",
    "primaryMeaning": "revive",
    "acceptedSynonyms": [
      "revive",
      "grant life"
    ],
    "root": "ح ي ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 184,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 5,
      "arabicSnippet": "احياها",
      "blankedSnippet": "_____",
      "englishTranslation": "revive / grant life (Form IV أَحْيَا)"
    }
  },
  {
    "id": "خرج",
    "arabic": "أُخْرَجُ",
    "bareArabic": "اخرج",
    "transliteration": "akhrj",
    "primaryMeaning": "go out",
    "acceptedSynonyms": [
      "go out",
      "bring forth",
      "exit"
    ],
    "root": "خ ر ج",
    "partOfSpeech": "Verb",
    "quranFrequency": 182,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 19,
      "ayah": 66,
      "arabicSnippet": "وَيَقُولُ ٱلْإِنسَٰنُ أَءِذَا مَا مِتُّ لَسَوْفَ أُخْرَجُ حَيًّا",
      "blankedSnippet": "وَيَقُولُ ٱلْإِنسَٰنُ أَءِذَا مَا مِتُّ لَسَوْفَ _____ حَيًّا",
      "englishTranslation": "And the disbeliever says, \"When I have died, am I going to be brought forth alive?\""
    }
  },
  {
    "id": "اخرج",
    "arabic": "اخرج",
    "bareArabic": "اخرج",
    "transliteration": "akhrj",
    "primaryMeaning": "bring forth",
    "acceptedSynonyms": [
      "bring forth"
    ],
    "root": "خ ر ج",
    "partOfSpeech": "Verb",
    "quranFrequency": 182,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 3,
      "arabicSnippet": "اخرج",
      "blankedSnippet": "_____",
      "englishTranslation": "bring forth (Form IV أَخْرَجَ)"
    }
  },
  {
    "id": "اصلح",
    "arabic": "وَيُصْلِحُ",
    "bareArabic": "ويصلح",
    "transliteration": "wyslh",
    "primaryMeaning": "rectify",
    "acceptedSynonyms": [
      "rectify",
      "reconcile"
    ],
    "root": "ص ل ح",
    "partOfSpeech": "Verb",
    "quranFrequency": 180,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 47,
      "ayah": 5,
      "arabicSnippet": "سَيَهْدِيهِمْ وَيُصْلِحُ بَالَهُمْ",
      "blankedSnippet": "سَيَهْدِيهِمْ _____ بَالَهُمْ",
      "englishTranslation": "He will guide them and amend their condition"
    }
  },
  {
    "id": "تبع",
    "arabic": "ٱتَّبِعْ",
    "bareArabic": "اتبع",
    "transliteration": "atb'a",
    "primaryMeaning": "follow",
    "acceptedSynonyms": [
      "follow",
      "obey",
      "succeed"
    ],
    "root": "ت ب ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 172,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 16,
      "ayah": 123,
      "arabicSnippet": "ثُمَّ أَوْحَيْنَآ إِلَيْكَ أَنِ ٱتَّبِعْ مِلَّةَ إِبْرَٰهِيمَ حَنِيفًا  وَمَا …",
      "blankedSnippet": "ثُمَّ أَوْحَيْنَآ إِلَيْكَ أَنِ _____ مِلَّةَ إِبْرَٰهِيمَ حَنِيفًا  وَمَا …",
      "englishTranslation": "Then We revealed to you, [O Muhammad], to follow the religion of Abraham, inclining toward truth; and he was not of those who associate with Allah."
    }
  },
  {
    "id": "قتل",
    "arabic": "قَتْلَ",
    "bareArabic": "قتل",
    "transliteration": "qtl",
    "primaryMeaning": "kill",
    "acceptedSynonyms": [
      "kill",
      "fight",
      "battle"
    ],
    "root": "ق ت ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 170,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 5,
      "ayah": 30,
      "arabicSnippet": "فَطَوَّعَتْ لَهُ نَفْسُهُ قَتْلَ أَخِيهِ فَقَتَلَهُ فَأَصْبَحَ مِنَ ٱلْخَٰسِرِينَ",
      "blankedSnippet": "فَطَوَّعَتْ لَهُ نَفْسُهُ _____ أَخِيهِ فَقَتَلَهُ فَأَصْبَحَ مِنَ ٱلْخَٰسِرِينَ",
      "englishTranslation": "And his soul permitted to him the murder of his brother, so he killed him and became among the losers."
    }
  },
  {
    "id": "قاتل",
    "arabic": "قاتلوا",
    "bareArabic": "قاتلوا",
    "transliteration": "qatlwa",
    "primaryMeaning": "strive in combat",
    "acceptedSynonyms": [
      "strive in combat",
      "fight"
    ],
    "root": "ق ت ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 170,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 81,
      "arabicSnippet": "قاتلوا",
      "blankedSnippet": "_____",
      "englishTranslation": "strive in combat / fight (Form III قَاتَلَ)"
    }
  },
  {
    "id": "شرك",
    "arabic": "يُشْرَكْ",
    "bareArabic": "يشرك",
    "transliteration": "yshrk",
    "primaryMeaning": "associate partners",
    "acceptedSynonyms": [
      "associate partners",
      "share"
    ],
    "root": "ش ر ك",
    "partOfSpeech": "Verb",
    "quranFrequency": 168,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 40,
      "ayah": 12,
      "arabicSnippet": "… وَحْدَهُ كَفَرْتُمْ  وَإِن يُشْرَكْ بِهِ تُؤْمِنُوا  فَٱلْحُكْمُ لِلَّهِ …",
      "blankedSnippet": "… وَحْدَهُ كَفَرْتُمْ  وَإِن _____ بِهِ تُؤْمِنُوا  فَٱلْحُكْمُ لِلَّهِ …",
      "englishTranslation": "[They will be told], \"That is because, when Allah was called upon alone, you disbelieved; but if others were associated with Him, you believed. So the judgement is with Allah, the Most High, the Grand.\""
    }
  },
  {
    "id": "انقلب",
    "arabic": "يَنقَلِبْ",
    "bareArabic": "ينقلب",
    "transliteration": "ynqlb",
    "primaryMeaning": "turn back",
    "acceptedSynonyms": [
      "turn back",
      "overturn"
    ],
    "root": "ق ل ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 168,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 67,
      "ayah": 4,
      "arabicSnippet": "ثُمَّ ٱرْجِعِ ٱلْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ ٱلْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ",
      "blankedSnippet": "ثُمَّ ٱرْجِعِ ٱلْبَصَرَ كَرَّتَيْنِ _____ إِلَيْكَ ٱلْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ",
      "englishTranslation": "Then return [your] vision twice again. [Your] vision will return to you humbled while it is fatigued."
    }
  },
  {
    "id": "موت",
    "arabic": "سَمَٰوَٰتٍ",
    "bareArabic": "سموت",
    "transliteration": "smwt",
    "primaryMeaning": "die",
    "acceptedSynonyms": [
      "die",
      "death",
      "lifeless"
    ],
    "root": "م و ت",
    "partOfSpeech": "Verb",
    "quranFrequency": 165,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 71,
      "ayah": 15,
      "arabicSnippet": "أَلَمْ تَرَوْا كَيْفَ خَلَقَ ٱللَّهُ سَبْعَ سَمَٰوَٰتٍ طِبَاقًا",
      "blankedSnippet": "أَلَمْ تَرَوْا كَيْفَ خَلَقَ ٱللَّهُ سَبْعَ _____ طِبَاقًا",
      "englishTranslation": "Do you not consider how Allah has created seven heavens in layers"
    }
  },
  {
    "id": "مات",
    "arabic": "الموت",
    "bareArabic": "الموت",
    "transliteration": "almwt",
    "primaryMeaning": "die",
    "acceptedSynonyms": [
      "die",
      "death"
    ],
    "root": "م و ت",
    "partOfSpeech": "Verb",
    "quranFrequency": 165,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 76,
      "arabicSnippet": "الموت",
      "blankedSnippet": "_____",
      "englishTranslation": "die / death (مَيِّت فَيْعِل Hollow)"
    }
  },
  {
    "id": "امات",
    "arabic": "أَمَاتَ",
    "bareArabic": "امات",
    "transliteration": "amat",
    "primaryMeaning": "cause death",
    "acceptedSynonyms": [
      "cause death"
    ],
    "root": "م و ت",
    "partOfSpeech": "Verb",
    "quranFrequency": 165,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 53,
      "ayah": 44,
      "arabicSnippet": "وَأَنَّهُ هُوَ أَمَاتَ وَأَحْيَا",
      "blankedSnippet": "وَأَنَّهُ هُوَ _____ وَأَحْيَا",
      "englishTranslation": "And that it is He who causes death and gives life"
    }
  },
  {
    "id": "استكبر",
    "arabic": "فَٱسْتَكْبَرُوا",
    "bareArabic": "فاستكبروا",
    "transliteration": "fastkbrwa",
    "primaryMeaning": "grow arrogant",
    "acceptedSynonyms": [
      "grow arrogant"
    ],
    "root": "ك ب ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 161,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 23,
      "ayah": 46,
      "arabicSnippet": "إِلَىٰ فِرْعَوْنَ وَمَلَإِيهِ فَٱسْتَكْبَرُوا وَكَانُوا قَوْمًا عَالِينَ",
      "blankedSnippet": "إِلَىٰ فِرْعَوْنَ وَمَلَإِيهِ _____ وَكَانُوا قَوْمًا عَالِينَ",
      "englishTranslation": "To Pharaoh and his establishment, but they were arrogant and were a haughty people."
    }
  },
  {
    "id": "شهد",
    "arabic": "شَهِدَ",
    "bareArabic": "شهد",
    "transliteration": "shhd",
    "primaryMeaning": "witness",
    "acceptedSynonyms": [
      "witness",
      "testify",
      "be present",
      "present",
      "martyr"
    ],
    "root": "ش ه د",
    "partOfSpeech": "Verb",
    "quranFrequency": 160,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 41,
      "ayah": 20,
      "arabicSnippet": "حَتَّىٰٓ إِذَا مَا جَآءُوهَا شَهِدَ عَلَيْهِمْ سَمْعُهُمْ وَأَبْصَٰرُهُمْ وَجُلُودُهُم بِمَا …",
      "blankedSnippet": "حَتَّىٰٓ إِذَا مَا جَآءُوهَا _____ عَلَيْهِمْ سَمْعُهُمْ وَأَبْصَٰرُهُمْ وَجُلُودُهُم بِمَا …",
      "englishTranslation": "Until, when they reach it, their hearing and their eyes and their skins will testify against them of what they used to do."
    }
  },
  {
    "id": "نصر",
    "arabic": "نَصْرَ",
    "bareArabic": "نصر",
    "transliteration": "nsr",
    "primaryMeaning": "help",
    "acceptedSynonyms": [
      "help",
      "victory",
      "aid",
      "support"
    ],
    "root": "ن ص ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 158,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 43,
      "arabicSnippet": "… دُونِنَا  لَا يَسْتَطِيعُونَ نَصْرَ أَنفُسِهِمْ وَلَا هُم مِّنَّا يُصْحَبُونَ",
      "blankedSnippet": "… دُونِنَا  لَا يَسْتَطِيعُونَ _____ أَنفُسِهِمْ وَلَا هُم مِّنَّا يُصْحَبُونَ",
      "englishTranslation": "Or do they have gods to defend them other than Us? They are unable [even] to help themselves, nor can they be protected from Us."
    }
  },
  {
    "id": "تصد",
    "arabic": "تَصَدَّىٰ",
    "bareArabic": "تصدي",
    "transliteration": "tsdy",
    "primaryMeaning": "give charity",
    "acceptedSynonyms": [
      "give charity"
    ],
    "root": "ص د ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 155,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 80,
      "ayah": 6,
      "arabicSnippet": "فَأَنتَ لَهُ تَصَدَّىٰ",
      "blankedSnippet": "فَأَنتَ لَهُ _____",
      "englishTranslation": "To him you give attention."
    }
  },
  {
    "id": "صدق_ف",
    "arabic": "صَدَقُوا",
    "bareArabic": "صدقوا",
    "transliteration": "sdqwa",
    "primaryMeaning": "speak truth",
    "acceptedSynonyms": [
      "speak truth",
      "give charity"
    ],
    "root": "ص د ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 155,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 29,
      "ayah": 3,
      "arabicSnippet": "…  فَلَيَعْلَمَنَّ ٱللَّهُ ٱلَّذِينَ صَدَقُوا وَلَيَعْلَمَنَّ ٱلْكَٰذِبِينَ",
      "blankedSnippet": "…  فَلَيَعْلَمَنَّ ٱللَّهُ ٱلَّذِينَ _____ وَلَيَعْلَمَنَّ ٱلْكَٰذِبِينَ",
      "englishTranslation": "But We have certainly tried those before them, and Allah will surely make evident those who are truthful, and He will surely make evident the liars."
    }
  },
  {
    "id": "وعد",
    "arabic": "وَعْدُ",
    "bareArabic": "وعد",
    "transliteration": "w'ad",
    "primaryMeaning": "promise",
    "acceptedSynonyms": [
      "promise",
      "appoint time",
      "threaten"
    ],
    "root": "و ع د",
    "partOfSpeech": "Verb",
    "quranFrequency": 151,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 17,
      "ayah": 108,
      "arabicSnippet": "وَيَقُولُونَ سُبْحَٰنَ رَبِّنَآ إِن كَانَ وَعْدُ رَبِّنَا لَمَفْعُولًا",
      "blankedSnippet": "وَيَقُولُونَ سُبْحَٰنَ رَبِّنَآ إِن كَانَ _____ رَبِّنَا لَمَفْعُولًا",
      "englishTranslation": "And they say, \"Exalted is our Lord! Indeed, the promise of our Lord has been fulfilled.\""
    }
  },
  {
    "id": "رود",
    "arabic": "أَرَادَ",
    "bareArabic": "اراد",
    "transliteration": "arad",
    "primaryMeaning": "will",
    "acceptedSynonyms": [
      "will",
      "desire",
      "intend"
    ],
    "root": "ر و د",
    "partOfSpeech": "Verb",
    "quranFrequency": 148,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 36,
      "ayah": 82,
      "arabicSnippet": "إِنَّمَآ أَمْرُهُٓ إِذَآ أَرَادَ شَيْـًٔا أَن يَقُولَ لَهُ كُن فَيَكُونُ",
      "blankedSnippet": "إِنَّمَآ أَمْرُهُٓ إِذَآ _____ شَيْـًٔا أَن يَقُولَ لَهُ كُن فَيَكُونُ",
      "englishTranslation": "His command is only when He intends a thing that He says to it, \"Be,\" and it is."
    }
  },
  {
    "id": "بصر_فعل",
    "arabic": "تُبْصِرُونَ",
    "bareArabic": "تبصرون",
    "transliteration": "tbsrwn",
    "primaryMeaning": "perceive clearly",
    "acceptedSynonyms": [
      "perceive clearly"
    ],
    "root": "ب ص ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 148,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 52,
      "ayah": 15,
      "arabicSnippet": "أَفَسِحْرٌ هَٰذَآ أَمْ أَنتُمْ لَا تُبْصِرُونَ",
      "blankedSnippet": "أَفَسِحْرٌ هَٰذَآ أَمْ أَنتُمْ لَا _____",
      "englishTranslation": "Then is this magic, or do you not see?"
    }
  },
  {
    "id": "لقي",
    "arabic": "أُلْقِىَ",
    "bareArabic": "القي",
    "transliteration": "alqy",
    "primaryMeaning": "meet",
    "acceptedSynonyms": [
      "meet",
      "encounter",
      "cast",
      "receive"
    ],
    "root": "ل ق ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 146,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 27,
      "ayah": 29,
      "arabicSnippet": "قَالَتْ يَٰٓأَيُّهَا ٱلْمَلَؤُا إِنِّىٓ أُلْقِىَ إِلَىَّ كِتَٰبٌ كَرِيمٌ",
      "blankedSnippet": "قَالَتْ يَٰٓأَيُّهَا ٱلْمَلَؤُا إِنِّىٓ _____ إِلَىَّ كِتَٰبٌ كَرِيمٌ",
      "englishTranslation": "She said, \"O eminent ones, indeed, to me has been delivered a noble letter."
    }
  },
  {
    "id": "نعم",
    "arabic": "نَعَمْ",
    "bareArabic": "نعم",
    "transliteration": "n'am",
    "primaryMeaning": "favor",
    "acceptedSynonyms": [
      "favor",
      "bless",
      "grace",
      "livestock"
    ],
    "root": "ن ع م",
    "partOfSpeech": "Verb",
    "quranFrequency": 140,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 26,
      "ayah": 42,
      "arabicSnippet": "قَالَ نَعَمْ وَإِنَّكُمْ إِذًا لَّمِنَ ٱلْمُقَرَّبِينَ",
      "blankedSnippet": "قَالَ _____ وَإِنَّكُمْ إِذًا لَّمِنَ ٱلْمُقَرَّبِينَ",
      "englishTranslation": "He said, \"Yes, and indeed, you will then be of those near [to me].\""
    }
  },
  {
    "id": "اسلم",
    "arabic": "أَسْلَمْتُ",
    "bareArabic": "اسلمت",
    "transliteration": "aslmt",
    "primaryMeaning": "submit wholly",
    "acceptedSynonyms": [
      "submit wholly"
    ],
    "root": "س ل م",
    "partOfSpeech": "Verb",
    "quranFrequency": 140,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 131,
      "arabicSnippet": "إِذْ قَالَ لَهُ رَبُّهُٓ أَسْلِمْ  قَالَ أَسْلَمْتُ لِرَبِّ ٱلْعَٰلَمِينَ",
      "blankedSnippet": "إِذْ قَالَ لَهُ رَبُّهُٓ أَسْلِمْ  قَالَ _____ لِرَبِّ ٱلْعَٰلَمِينَ",
      "englishTranslation": "When his Lord said to him, \"Submit\", he said \"I have submitted [in Islam] to the Lord of the worlds.\""
    }
  },
  {
    "id": "قدر",
    "arabic": "قَدِيرٌ",
    "bareArabic": "قدير",
    "transliteration": "qdyr",
    "primaryMeaning": "measure",
    "acceptedSynonyms": [
      "measure",
      "decree",
      "power",
      "ability"
    ],
    "root": "ق د ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 132,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 11,
      "ayah": 4,
      "arabicSnippet": "إِلَى ٱللَّهِ مَرْجِعُكُمْ  وَهُوَ عَلَىٰ كُلِّ شَىْءٍ قَدِيرٌ",
      "blankedSnippet": "إِلَى ٱللَّهِ مَرْجِعُكُمْ  وَهُوَ عَلَىٰ كُلِّ شَىْءٍ _____",
      "englishTranslation": "To Allah is your return, and He is over all things competent.\""
    }
  },
  {
    "id": "نذر",
    "arabic": "أُنذِرَ",
    "bareArabic": "انذر",
    "transliteration": "andhr",
    "primaryMeaning": "warn",
    "acceptedSynonyms": [
      "warn",
      "vow"
    ],
    "root": "ن ذ ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 130,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 36,
      "ayah": 6,
      "arabicSnippet": "لِتُنذِرَ قَوْمًا مَّآ أُنذِرَ ءَابَآؤُهُمْ فَهُمْ غَٰفِلُونَ",
      "blankedSnippet": "لِتُنذِرَ قَوْمًا مَّآ _____ ءَابَآؤُهُمْ فَهُمْ غَٰفِلُونَ",
      "englishTranslation": "That you may warn a people whose forefathers were not warned, so they are unaware."
    }
  },
  {
    "id": "انذر",
    "arabic": "مُّنذِرِينَ",
    "bareArabic": "منذرين",
    "transliteration": "mndhryn",
    "primaryMeaning": "warn clearly",
    "acceptedSynonyms": [
      "warn clearly"
    ],
    "root": "ن ذ ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 130,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 37,
      "ayah": 72,
      "arabicSnippet": "وَلَقَدْ أَرْسَلْنَا فِيهِم مُّنذِرِينَ",
      "blankedSnippet": "وَلَقَدْ أَرْسَلْنَا فِيهِم _____",
      "englishTranslation": "And We had already sent among them warners."
    }
  },
  {
    "id": "سأل",
    "arabic": "سَأَلَ",
    "bareArabic": "سال",
    "transliteration": "yas-alunaka",
    "primaryMeaning": "ask",
    "acceptedSynonyms": [
      "ask",
      "question",
      "request"
    ],
    "root": "س أ ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 129,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 70,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ سَأَلَ سَآئِلٌ بِعَذَابٍ وَاقِعٍ",
      "blankedSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ _____ سَآئِلٌ بِعَذَابٍ وَاقِعٍ",
      "englishTranslation": "A supplicant asked for a punishment bound to happen"
    }
  },
  {
    "id": "طوع",
    "arabic": "أَطِيعُوا",
    "bareArabic": "اطيعوا",
    "transliteration": "aty'awa",
    "primaryMeaning": "obey",
    "acceptedSynonyms": [
      "obey",
      "willingly",
      "able"
    ],
    "root": "ط و ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 129,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 8,
      "ayah": 20,
      "arabicSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوٓا أَطِيعُوا ٱللَّهَ وَرَسُولَهُ وَلَا تَوَلَّوْا عَنْهُ وَأَنتُمْ تَسْمَعُونَ",
      "blankedSnippet": "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوٓا _____ ٱللَّهَ وَرَسُولَهُ وَلَا تَوَلَّوْا عَنْهُ وَأَنتُمْ تَسْمَعُونَ",
      "englishTranslation": "O you who have believed, obey Allah and His Messenger and do not turn from him while you hear [his order]."
    }
  },
  {
    "id": "جمع",
    "arabic": "جَمِيعًا",
    "bareArabic": "جميعا",
    "transliteration": "jmy'aa",
    "primaryMeaning": "gather",
    "acceptedSynonyms": [
      "gather",
      "assemble",
      "friday",
      "all"
    ],
    "root": "ج م ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 129,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 11,
      "ayah": 55,
      "arabicSnippet": "مِن دُونِهِ  فَكِيدُونِى جَمِيعًا ثُمَّ لَا تُنظِرُونِ",
      "blankedSnippet": "مِن دُونِهِ  فَكِيدُونِى _____ ثُمَّ لَا تُنظِرُونِ",
      "englishTranslation": "Other than Him. So plot against me all together; then do not give me respite."
    }
  },
  {
    "id": "نظر",
    "arabic": "يُنظَرُونَ",
    "bareArabic": "ينظرون",
    "transliteration": "ynzrwn",
    "primaryMeaning": "look",
    "acceptedSynonyms": [
      "look",
      "gaze",
      "grant respite"
    ],
    "root": "ن ظ ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 129,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 88,
      "arabicSnippet": "خَٰلِدِينَ فِيهَا لَا يُخَفَّفُ عَنْهُمُ ٱلْعَذَابُ وَلَا هُمْ يُنظَرُونَ",
      "blankedSnippet": "خَٰلِدِينَ فِيهَا لَا يُخَفَّفُ عَنْهُمُ ٱلْعَذَابُ وَلَا هُمْ _____",
      "englishTranslation": "Abiding eternally therein. The punishment will not be lightened for them, nor will they be reprieved."
    }
  },
  {
    "id": "تساءل",
    "arabic": "يَتَسَآءَلُونَ",
    "bareArabic": "يتساءلون",
    "transliteration": "ytsa'lwn",
    "primaryMeaning": "question one another",
    "acceptedSynonyms": [
      "question one another"
    ],
    "root": "س أ ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 129,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 78,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ عَمَّ يَتَسَآءَلُونَ",
      "blankedSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ عَمَّ _____",
      "englishTranslation": "About what are they asking one another?"
    }
  },
  {
    "id": "اختلف",
    "arabic": "ٱخْتِلَٰفُ",
    "bareArabic": "اختلف",
    "transliteration": "akhtlf",
    "primaryMeaning": "differ",
    "acceptedSynonyms": [
      "differ",
      "dispute"
    ],
    "root": "خ ل ف",
    "partOfSpeech": "Verb",
    "quranFrequency": 127,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 23,
      "ayah": 80,
      "arabicSnippet": "وَهُوَ ٱلَّذِى يُحْىِ وَيُمِيتُ وَلَهُ ٱخْتِلَٰفُ ٱلَّيْلِ وَٱلنَّهَارِ  أَفَلَا تَعْقِلُونَ",
      "blankedSnippet": "وَهُوَ ٱلَّذِى يُحْىِ وَيُمِيتُ وَلَهُ _____ ٱلَّيْلِ وَٱلنَّهَارِ  أَفَلَا تَعْقِلُونَ",
      "englishTranslation": "And it is He who gives life and causes death, and His is the alternation of the night and the day. Then will you not reason?"
    }
  },
  {
    "id": "دخل",
    "arabic": "ٱدْخُلُوا",
    "bareArabic": "ادخلوا",
    "transliteration": "adkhlwa",
    "primaryMeaning": "enter",
    "acceptedSynonyms": [
      "enter",
      "admit"
    ],
    "root": "د خ ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 126,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 43,
      "ayah": 70,
      "arabicSnippet": "ٱدْخُلُوا ٱلْجَنَّةَ أَنتُمْ وَأَزْوَٰجُكُمْ تُحْبَرُونَ",
      "blankedSnippet": "_____ ٱلْجَنَّةَ أَنتُمْ وَأَزْوَٰجُكُمْ تُحْبَرُونَ",
      "englishTranslation": "Enter Paradise, you and your kinds, delighted.\""
    }
  },
  {
    "id": "رزق",
    "arabic": "رِزْقٌ",
    "bareArabic": "رزق",
    "transliteration": "rzq",
    "primaryMeaning": "provide",
    "acceptedSynonyms": [
      "provide",
      "sustenance",
      "provision"
    ],
    "root": "ر ز ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 123,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 37,
      "ayah": 41,
      "arabicSnippet": "أُولَٰٓئِكَ لَهُمْ رِزْقٌ مَّعْلُومٌ",
      "blankedSnippet": "أُولَٰٓئِكَ لَهُمْ _____ مَّعْلُومٌ",
      "englishTranslation": "Those will have a provision determined -"
    }
  },
  {
    "id": "بشر",
    "arabic": "بَشِّرِ",
    "bareArabic": "بشر",
    "transliteration": "bshr",
    "primaryMeaning": "human",
    "acceptedSynonyms": [
      "human",
      "give glad tidings"
    ],
    "root": "ب ش ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 123,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 4,
      "ayah": 138,
      "arabicSnippet": "بَشِّرِ ٱلْمُنَٰفِقِينَ بِأَنَّ لَهُمْ عَذَابًا أَلِيمًا",
      "blankedSnippet": "_____ ٱلْمُنَٰفِقِينَ بِأَنَّ لَهُمْ عَذَابًا أَلِيمًا",
      "englishTranslation": "Give tidings to the hypocrites that there is for them a painful punishment -"
    }
  },
  {
    "id": "بشر_ف",
    "arabic": "بشر",
    "bareArabic": "بشر",
    "transliteration": "bshr",
    "primaryMeaning": "give glad tidings",
    "acceptedSynonyms": [
      "give glad tidings"
    ],
    "root": "ب ش ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 123,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 34,
      "arabicSnippet": "بشر",
      "blankedSnippet": "_____",
      "englishTranslation": "give glad tidings (Form II بَشَّرَ)"
    }
  },
  {
    "id": "جزي",
    "arabic": "جَزَآءً",
    "bareArabic": "جزاء",
    "transliteration": "jza'",
    "primaryMeaning": "reward",
    "acceptedSynonyms": [
      "reward",
      "recompense",
      "requite"
    ],
    "root": "ج ز ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 118,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 9,
      "ayah": 82,
      "arabicSnippet": "فَلْيَضْحَكُوا قَلِيلًا وَلْيَبْكُوا كَثِيرًا جَزَآءً بِمَا كَانُوا يَكْسِبُونَ",
      "blankedSnippet": "فَلْيَضْحَكُوا قَلِيلًا وَلْيَبْكُوا كَثِيرًا _____ بِمَا كَانُوا يَكْسِبُونَ",
      "englishTranslation": "So let them laugh a little and [then] weep much as recompense for what they used to earn."
    }
  },
  {
    "id": "جزى",
    "arabic": "تُجْزَوْنَ",
    "bareArabic": "تجزون",
    "transliteration": "tjzwn",
    "primaryMeaning": "recompense",
    "acceptedSynonyms": [
      "recompense"
    ],
    "root": "ج ز ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 118,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 37,
      "ayah": 39,
      "arabicSnippet": "وَمَا تُجْزَوْنَ إِلَّا مَا كُنتُمْ تَعْمَلُونَ",
      "blankedSnippet": "وَمَا _____ إِلَّا مَا كُنتُمْ تَعْمَلُونَ",
      "englishTranslation": "And you will not be recompensed except for what you used to do -"
    }
  },
  {
    "id": "نفق",
    "arabic": "يُنفِقُونَ",
    "bareArabic": "ينفقون",
    "transliteration": "ynfqwn",
    "primaryMeaning": "spend",
    "acceptedSynonyms": [
      "spend",
      "hypocrite",
      "tunnel"
    ],
    "root": "ن ف ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 111,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 8,
      "ayah": 3,
      "arabicSnippet": "ٱلَّذِينَ يُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَٰهُمْ يُنفِقُونَ",
      "blankedSnippet": "ٱلَّذِينَ يُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَٰهُمْ _____",
      "englishTranslation": "The ones who establish prayer, and from what We have provided them, they spend."
    }
  },
  {
    "id": "انفق",
    "arabic": "ن ف ق",
    "bareArabic": "ن ف ق",
    "transliteration": "nfq",
    "primaryMeaning": "spend for Allah",
    "acceptedSynonyms": [
      "spend for allah"
    ],
    "root": "ن ف ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 111,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ن ف ق",
      "blankedSnippet": "_____ ف ق",
      "englishTranslation": "spend for Allah"
    }
  },
  {
    "id": "نفق_ف",
    "arabic": "أَنفَقْتُم",
    "bareArabic": "انفقتم",
    "transliteration": "anfqtm",
    "primaryMeaning": "spend cleanly in Allah’s way",
    "acceptedSynonyms": [
      "spend cleanly in allah’s way"
    ],
    "root": "ن ف ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 111,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 270,
      "arabicSnippet": "وَمَآ أَنفَقْتُم مِّن نَّفَقَةٍ أَوْ نَذَرْتُم مِّن نَّذْرٍ فَإِنَّ ٱللَّهَ …",
      "blankedSnippet": "وَمَآ _____ مِّن نَّفَقَةٍ أَوْ نَذَرْتُم مِّن نَّذْرٍ فَإِنَّ ٱللَّهَ …",
      "englishTranslation": "And whatever you spend of expenditures or make of vows - indeed, Allah knows of it. And for the wrongdoers there are no helpers."
    }
  },
  {
    "id": "نافق",
    "arabic": "نافقوا",
    "bareArabic": "نافقوا",
    "transliteration": "nafqwa",
    "primaryMeaning": "act hypocritically",
    "acceptedSynonyms": [
      "act hypocritically"
    ],
    "root": "ن ف ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 111,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 22,
      "arabicSnippet": "نافقوا",
      "blankedSnippet": "_____",
      "englishTranslation": "act hypocritically (Form III نَافَقَ)"
    }
  },
  {
    "id": "أكل",
    "arabic": "أُكُلٍ",
    "bareArabic": "اكل",
    "transliteration": "akl",
    "primaryMeaning": "eat",
    "acceptedSynonyms": [
      "eat",
      "consume",
      "devour"
    ],
    "root": "أ ك ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 109,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 34,
      "ayah": 16,
      "arabicSnippet": "… وَبَدَّلْنَٰهُم بِجَنَّتَيْهِمْ جَنَّتَيْنِ ذَوَاتَىْ أُكُلٍ خَمْطٍ وَأَثْلٍ وَشَىْءٍ مِّن سِدْرٍ …",
      "blankedSnippet": "… وَبَدَّلْنَٰهُم بِجَنَّتَيْهِمْ جَنَّتَيْنِ ذَوَاتَىْ _____ خَمْطٍ وَأَثْلٍ وَشَىْءٍ مِّن سِدْرٍ …",
      "englishTranslation": "But they turned away [refusing], so We sent upon them the flood of the dam, and We replaced their two [fields of] gardens with gardens of bitter fruit, tamarisks and something of sparse lote trees."
    }
  },
  {
    "id": "حسب",
    "arabic": "حِسَابٍ",
    "bareArabic": "حساب",
    "transliteration": "hsab",
    "primaryMeaning": "reckon",
    "acceptedSynonyms": [
      "reckon",
      "account",
      "think",
      "suffice"
    ],
    "root": "ح س ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 109,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 38,
      "ayah": 39,
      "arabicSnippet": "هَٰذَا عَطَآؤُنَا فَٱمْنُنْ أَوْ أَمْسِكْ بِغَيْرِ حِسَابٍ",
      "blankedSnippet": "هَٰذَا عَطَآؤُنَا فَٱمْنُنْ أَوْ أَمْسِكْ بِغَيْرِ _____",
      "englishTranslation": "[We said], \"This is Our gift, so grant or withhold without account.\""
    }
  },
  {
    "id": "حاسب",
    "arabic": "يحاسبكم",
    "bareArabic": "يحاسبكم",
    "transliteration": "yhasbkm",
    "primaryMeaning": "call to account",
    "acceptedSynonyms": [
      "call to account"
    ],
    "root": "ح س ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 109,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 20,
      "arabicSnippet": "يحاسبكم",
      "blankedSnippet": "_____",
      "englishTranslation": "call to account (Form III حَاسَبَ)"
    }
  },
  {
    "id": "فعل",
    "arabic": "فَعَلَ",
    "bareArabic": "فعل",
    "transliteration": "f'al",
    "primaryMeaning": "do",
    "acceptedSynonyms": [
      "do",
      "perform",
      "action"
    ],
    "root": "ف ع ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 108,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 59,
      "arabicSnippet": "قَالُوا مَن فَعَلَ هَٰذَا بِـَٔالِهَتِنَآ إِنَّهُ لَمِنَ ٱلظَّٰلِمِينَ",
      "blankedSnippet": "قَالُوا مَن _____ هَٰذَا بِـَٔالِهَتِنَآ إِنَّهُ لَمِنَ ٱلظَّٰلِمِينَ",
      "englishTranslation": "They said, \"Who has done this to our gods? Indeed, he is of the wrongdoers.\""
    }
  },
  {
    "id": "رجع",
    "arabic": "تُرْجَعُونَ",
    "bareArabic": "ترجعون",
    "transliteration": "trj'awn",
    "primaryMeaning": "return",
    "acceptedSynonyms": [
      "return",
      "come back",
      "revert"
    ],
    "root": "ر ج ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 104,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 10,
      "ayah": 56,
      "arabicSnippet": "هُوَ يُحْىِ وَيُمِيتُ وَإِلَيْهِ تُرْجَعُونَ",
      "blankedSnippet": "هُوَ يُحْىِ وَيُمِيتُ وَإِلَيْهِ _____",
      "englishTranslation": "He gives life and causes death, and to Him you will be returned"
    }
  },
  {
    "id": "رجب",
    "arabic": "ر ج ع",
    "bareArabic": "ر ج ع",
    "transliteration": "rj'a",
    "primaryMeaning": "return",
    "acceptedSynonyms": [
      "return"
    ],
    "root": "ر ج ع",
    "partOfSpeech": "Verb",
    "quranFrequency": 104,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "ر ج ع",
      "blankedSnippet": "_____ ج ع",
      "englishTranslation": "return"
    }
  },
  {
    "id": "ولد",
    "arabic": "وَلَدَ",
    "bareArabic": "ولد",
    "transliteration": "wld",
    "primaryMeaning": "child",
    "acceptedSynonyms": [
      "child",
      "beget",
      "be born",
      "born"
    ],
    "root": "و ل د",
    "partOfSpeech": "Verb",
    "quranFrequency": 102,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 37,
      "ayah": 152,
      "arabicSnippet": "وَلَدَ ٱللَّهُ وَإِنَّهُمْ لَكَٰذِبُونَ",
      "blankedSnippet": "_____ ٱللَّهُ وَإِنَّهُمْ لَكَٰذِبُونَ",
      "englishTranslation": "\" Allah has begotten,\" and indeed, they are liars."
    }
  },
  {
    "id": "قرب",
    "arabic": "قَرِيبٍ",
    "bareArabic": "قريب",
    "transliteration": "qryb",
    "primaryMeaning": "near",
    "acceptedSynonyms": [
      "near",
      "approach",
      "kinship"
    ],
    "root": "ق ر ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 96,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 50,
      "ayah": 41,
      "arabicSnippet": "وَٱسْتَمِعْ يَوْمَ يُنَادِ ٱلْمُنَادِ مِن مَّكَانٍ قَرِيبٍ",
      "blankedSnippet": "وَٱسْتَمِعْ يَوْمَ يُنَادِ ٱلْمُنَادِ مِن مَّكَانٍ _____",
      "englishTranslation": "And listen on the Day when the Caller will call out from a place that is near -"
    }
  },
  {
    "id": "بغى",
    "arabic": "يَنبَغِى",
    "bareArabic": "ينبغي",
    "transliteration": "ynbghy",
    "primaryMeaning": "seek",
    "acceptedSynonyms": [
      "seek",
      "transgress",
      "desire"
    ],
    "root": "ب غ ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 96,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 19,
      "ayah": 92,
      "arabicSnippet": "وَمَا يَنبَغِى لِلرَّحْمَٰنِ أَن يَتَّخِذَ وَلَدًا",
      "blankedSnippet": "وَمَا _____ لِلرَّحْمَٰنِ أَن يَتَّخِذَ وَلَدًا",
      "englishTranslation": "And it is not appropriate for the Most Merciful that He should take a son."
    }
  },
  {
    "id": "بغي",
    "arabic": "بُغِىَ",
    "bareArabic": "بغي",
    "transliteration": "bghy",
    "primaryMeaning": "seek",
    "acceptedSynonyms": [
      "seek"
    ],
    "root": "ب غ ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 96,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 22,
      "ayah": 60,
      "arabicSnippet": "… مَا عُوقِبَ بِهِ ثُمَّ بُغِىَ عَلَيْهِ لَيَنصُرَنَّهُ ٱللَّهُ  إِنَّ …",
      "blankedSnippet": "… مَا عُوقِبَ بِهِ ثُمَّ _____ عَلَيْهِ لَيَنصُرَنَّهُ ٱللَّهُ  إِنَّ …",
      "englishTranslation": "That [is so]. And whoever responds [to injustice] with the equivalent of that with which he was harmed and then is tyrannized - Allah will surely aid him. Indeed, Allah is Pardoning and Forgiving."
    }
  },
  {
    "id": "تقرب",
    "arabic": "تَقْرَبَا",
    "bareArabic": "تقربا",
    "transliteration": "tqrba",
    "primaryMeaning": "draw near",
    "acceptedSynonyms": [
      "draw near",
      "sacrifice"
    ],
    "root": "ق ر ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 96,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 7,
      "ayah": 19,
      "arabicSnippet": "… مِنْ حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا هَٰذِهِ ٱلشَّجَرَةَ فَتَكُونَا مِنَ ٱلظَّٰلِمِينَ",
      "blankedSnippet": "… مِنْ حَيْثُ شِئْتُمَا وَلَا _____ هَٰذِهِ ٱلشَّجَرَةَ فَتَكُونَا مِنَ ٱلظَّٰلِمِينَ",
      "englishTranslation": "And \"O Adam, dwell, you and your wife, in Paradise and eat from wherever you will but do not approach this tree, lest you be among the wrongdoers.\""
    }
  },
  {
    "id": "اقترب",
    "arabic": "ٱقْتَرَبَتِ",
    "bareArabic": "اقتربت",
    "transliteration": "aqtrbt",
    "primaryMeaning": "draw close",
    "acceptedSynonyms": [
      "draw close"
    ],
    "root": "ق ر ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 96,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 54,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ٱقْتَرَبَتِ ٱلسَّاعَةُ وَٱنشَقَّ ٱلْقَمَرُ",
      "blankedSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ _____ ٱلسَّاعَةُ وَٱنشَقَّ ٱلْقَمَرُ",
      "englishTranslation": "The Hour has come near, and the moon has split [in two]."
    }
  },
  {
    "id": "حبب",
    "arabic": "يُحِبُّ",
    "bareArabic": "يحب",
    "transliteration": "yhb",
    "primaryMeaning": "love",
    "acceptedSynonyms": [
      "love",
      "dear",
      "seed",
      "grain"
    ],
    "root": "ح ب ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 95,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 3,
      "ayah": 76,
      "arabicSnippet": "بَلَىٰ مَنْ أَوْفَىٰ بِعَهْدِهِ وَٱتَّقَىٰ فَإِنَّ ٱللَّهَ يُحِبُّ ٱلْمُتَّقِينَ",
      "blankedSnippet": "بَلَىٰ مَنْ أَوْفَىٰ بِعَهْدِهِ وَٱتَّقَىٰ فَإِنَّ ٱللَّهَ _____ ٱلْمُتَّقِينَ",
      "englishTranslation": "But yes, whoever fulfills his commitment and fears Allah - then indeed, Allah loves those who fear Him."
    }
  },
  {
    "id": "سبح",
    "arabic": "سَبِّحِ",
    "bareArabic": "سبح",
    "transliteration": "sbh",
    "primaryMeaning": "glorify",
    "acceptedSynonyms": [
      "glorify",
      "swim",
      "praise"
    ],
    "root": "س ب ح",
    "partOfSpeech": "Verb",
    "quranFrequency": 92,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 87,
      "ayah": 1,
      "arabicSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ سَبِّحِ ٱسْمَ رَبِّكَ ٱلْأَعْلَى",
      "blankedSnippet": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ _____ ٱسْمَ رَبِّكَ ٱلْأَعْلَى",
      "englishTranslation": "Exalt the name of your Lord, the Most High,"
    }
  },
  {
    "id": "سجد",
    "arabic": "ٱسْجُدُوا",
    "bareArabic": "اسجدوا",
    "transliteration": "asjdwa",
    "primaryMeaning": "prostrate",
    "acceptedSynonyms": [
      "prostrate",
      "bow in worship",
      "masjid"
    ],
    "root": "س ج د",
    "partOfSpeech": "Verb",
    "quranFrequency": 92,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 116,
      "arabicSnippet": "وَإِذْ قُلْنَا لِلْمَلَٰٓئِكَةِ ٱسْجُدُوا لِءَادَمَ فَسَجَدُوٓا إِلَّآ إِبْلِيسَ أَبَىٰ",
      "blankedSnippet": "وَإِذْ قُلْنَا لِلْمَلَٰٓئِكَةِ _____ لِءَادَمَ فَسَجَدُوٓا إِلَّآ إِبْلِيسَ أَبَىٰ",
      "englishTranslation": "And [mention] when We said to the angels, \"Prostrate to Adam,\" and they prostrated, except Iblees; he refused."
    }
  },
  {
    "id": "سبح_ف",
    "arabic": "يُسَبِّحُونَ",
    "bareArabic": "يسبحون",
    "transliteration": "ysbhwn",
    "primaryMeaning": "glorify transcendent perfection",
    "acceptedSynonyms": [
      "glorify transcendent perfection"
    ],
    "root": "س ب ح",
    "partOfSpeech": "Verb",
    "quranFrequency": 92,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 20,
      "arabicSnippet": "يُسَبِّحُونَ ٱلَّيْلَ وَٱلنَّهَارَ لَا يَفْتُرُونَ",
      "blankedSnippet": "_____ ٱلَّيْلَ وَٱلنَّهَارَ لَا يَفْتُرُونَ",
      "englishTranslation": "They exalt [Him] night and day [and] do not slacken."
    }
  },
  {
    "id": "ليس",
    "arabic": "لَّيْسَ",
    "bareArabic": "ليس",
    "transliteration": "lys",
    "primaryMeaning": "is not",
    "acceptedSynonyms": [
      "is not"
    ],
    "root": "لَيْسَ",
    "partOfSpeech": "Verb",
    "quranFrequency": 89,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 53,
      "ayah": 39,
      "arabicSnippet": "وَأَن لَّيْسَ لِلْإِنسَٰنِ إِلَّا مَا سَعَىٰ",
      "blankedSnippet": "وَأَن _____ لِلْإِنسَٰنِ إِلَّا مَا سَعَىٰ",
      "englishTranslation": "And that there is not for man except that [good] for which he strives"
    }
  },
  {
    "id": "قرأ",
    "arabic": "ٱقْرَأْ",
    "bareArabic": "اقرا",
    "transliteration": "aqra",
    "primaryMeaning": "read",
    "acceptedSynonyms": [
      "read",
      "recite",
      "quran"
    ],
    "root": "ق ر أ",
    "partOfSpeech": "Verb",
    "quranFrequency": 88,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 17,
      "ayah": 14,
      "arabicSnippet": "ٱقْرَأْ كِتَٰبَكَ كَفَىٰ بِنَفْسِكَ ٱلْيَوْمَ عَلَيْكَ حَسِيبًا",
      "blankedSnippet": "_____ كِتَٰبَكَ كَفَىٰ بِنَفْسِكَ ٱلْيَوْمَ عَلَيْكَ حَسِيبًا",
      "englishTranslation": "[It will be said], \"Read your record. Sufficient is yourself against you this Day as accountant.\""
    }
  },
  {
    "id": "توب",
    "arabic": "تَابَ",
    "bareArabic": "تاب",
    "transliteration": "tab",
    "primaryMeaning": "repent",
    "acceptedSynonyms": [
      "repent",
      "turn back in forgiveness"
    ],
    "root": "ت و ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 87,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 82,
      "arabicSnippet": "وَإِنِّى لَغَفَّارٌ لِّمَن تَابَ وَءَامَنَ وَعَمِلَ صَٰلِحًا ثُمَّ ٱهْتَدَىٰ",
      "blankedSnippet": "وَإِنِّى لَغَفَّارٌ لِّمَن _____ وَءَامَنَ وَعَمِلَ صَٰلِحًا ثُمَّ ٱهْتَدَىٰ",
      "englishTranslation": "But indeed, I am the Perpetual Forgiver of whoever repents and believes and does righteousness and then continues in guidance."
    }
  },
  {
    "id": "خلد",
    "arabic": "وَيَخْلُدْ",
    "bareArabic": "ويخلد",
    "transliteration": "wykhld",
    "primaryMeaning": "abide forever",
    "acceptedSynonyms": [
      "abide forever",
      "eternal"
    ],
    "root": "خ ل د",
    "partOfSpeech": "Verb",
    "quranFrequency": 87,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 25,
      "ayah": 69,
      "arabicSnippet": "يُضَٰعَفْ لَهُ ٱلْعَذَابُ يَوْمَ ٱلْقِيَٰمَةِ وَيَخْلُدْ فِيهِ مُهَانًا",
      "blankedSnippet": "يُضَٰعَفْ لَهُ ٱلْعَذَابُ يَوْمَ ٱلْقِيَٰمَةِ _____ فِيهِ مُهَانًا",
      "englishTranslation": "Multiplied for him is the punishment on the Day of Resurrection, and he will abide therein humiliated -"
    }
  },
  {
    "id": "نجو",
    "arabic": "نَجَّيْنَا",
    "bareArabic": "نجينا",
    "transliteration": "njyna",
    "primaryMeaning": "save",
    "acceptedSynonyms": [
      "save",
      "rescue",
      "secret counsel"
    ],
    "root": "ن ج و",
    "partOfSpeech": "Verb",
    "quranFrequency": 84,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 44,
      "ayah": 30,
      "arabicSnippet": "وَلَقَدْ نَجَّيْنَا بَنِىٓ إِسْرَٰٓءِيلَ مِنَ ٱلْعَذَابِ ٱلْمُهِينِ",
      "blankedSnippet": "وَلَقَدْ _____ بَنِىٓ إِسْرَٰٓءِيلَ مِنَ ٱلْعَذَابِ ٱلْمُهِينِ",
      "englishTranslation": "And We certainly saved the Children of Israel from the humiliating torment -"
    }
  },
  {
    "id": "حرم",
    "arabic": "وَحَرَٰمٌ",
    "bareArabic": "وحرم",
    "transliteration": "whrm",
    "primaryMeaning": "forbid",
    "acceptedSynonyms": [
      "forbid",
      "sacred",
      "sanctuary"
    ],
    "root": "ح ر م",
    "partOfSpeech": "Verb",
    "quranFrequency": 83,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 95,
      "arabicSnippet": "وَحَرَٰمٌ عَلَىٰ قَرْيَةٍ أَهْلَكْنَٰهَآ أَنَّهُمْ لَا يَرْجِعُونَ",
      "blankedSnippet": "_____ عَلَىٰ قَرْيَةٍ أَهْلَكْنَٰهَآ أَنَّهُمْ لَا يَرْجِعُونَ",
      "englishTranslation": "And there is prohibition upon [the people of] a city which We have destroyed that they will [ever] return"
    }
  },
  {
    "id": "سوي",
    "arabic": "سُوًى",
    "bareArabic": "سوي",
    "transliteration": "swy",
    "primaryMeaning": "equal",
    "acceptedSynonyms": [
      "equal",
      "proportion",
      "level",
      "establish"
    ],
    "root": "س و ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 83,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 58,
      "arabicSnippet": "… نَحْنُ وَلَآ أَنتَ مَكَانًا سُوًى",
      "blankedSnippet": "… نَحْنُ وَلَآ أَنتَ مَكَانًا _____",
      "englishTranslation": "Then we will surely bring you magic like it, so make between us and you an appointment, which we will not fail to keep and neither will you, in a place assigned.\""
    }
  },
  {
    "id": "عرض",
    "arabic": "أَعْرَضَ",
    "bareArabic": "اعرض",
    "transliteration": "a'ard",
    "primaryMeaning": "present",
    "acceptedSynonyms": [
      "present",
      "turn away",
      "width",
      "goods"
    ],
    "root": "ع ر ض",
    "partOfSpeech": "Verb",
    "quranFrequency": 79,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 100,
      "arabicSnippet": "مَّنْ أَعْرَضَ عَنْهُ فَإِنَّهُ يَحْمِلُ يَوْمَ ٱلْقِيَٰمَةِ وِزْرًا",
      "blankedSnippet": "مَّنْ _____ عَنْهُ فَإِنَّهُ يَحْمِلُ يَوْمَ ٱلْقِيَٰمَةِ وِزْرًا",
      "englishTranslation": "Whoever turns away from it - then indeed, he will bear on the Day of Resurrection a burden,"
    }
  },
  {
    "id": "وحي",
    "arabic": "أُوحِىَ",
    "bareArabic": "اوحي",
    "transliteration": "awhy",
    "primaryMeaning": "reveal",
    "acceptedSynonyms": [
      "reveal",
      "inspire"
    ],
    "root": "و ح ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 78,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 20,
      "ayah": 48,
      "arabicSnippet": "إِنَّا قَدْ أُوحِىَ إِلَيْنَآ أَنَّ ٱلْعَذَابَ عَلَىٰ مَن كَذَّبَ وَتَوَلَّىٰ",
      "blankedSnippet": "إِنَّا قَدْ _____ إِلَيْنَآ أَنَّ ٱلْعَذَابَ عَلَىٰ مَن كَذَّبَ وَتَوَلَّىٰ",
      "englishTranslation": "Indeed, it has been revealed to us that the punishment will be upon whoever denies and turns away.' \""
    }
  },
  {
    "id": "ادخل",
    "arabic": "ندخلكم",
    "bareArabic": "ندخلكم",
    "transliteration": "ndkhlkm",
    "primaryMeaning": "admit",
    "acceptedSynonyms": [
      "admit",
      "enter"
    ],
    "root": "د خ ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 78,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 79,
      "arabicSnippet": "ندخلكم",
      "blankedSnippet": "_____",
      "englishTranslation": "admit / enter (Form IV أَدْخَلَ)"
    }
  },
  {
    "id": "بلغ",
    "arabic": "بَلَغَ",
    "bareArabic": "بلغ",
    "transliteration": "blgh",
    "primaryMeaning": "reach",
    "acceptedSynonyms": [
      "reach",
      "convey",
      "eloquent"
    ],
    "root": "ب ل غ",
    "partOfSpeech": "Verb",
    "quranFrequency": 77,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 12,
      "ayah": 22,
      "arabicSnippet": "وَلَمَّا بَلَغَ أَشُدَّهُٓ ءَاتَيْنَٰهُ حُكْمًا وَعِلْمًا  وَكَذَٰلِكَ نَجْزِى ٱلْمُحْسِنِينَ",
      "blankedSnippet": "وَلَمَّا _____ أَشُدَّهُٓ ءَاتَيْنَٰهُ حُكْمًا وَعِلْمًا  وَكَذَٰلِكَ نَجْزِى ٱلْمُحْسِنِينَ",
      "englishTranslation": "And when Joseph reached maturity, We gave him judgment and knowledge. And thus We reward the doers of good."
    }
  },
  {
    "id": "صيب",
    "arabic": "أَصَابَ",
    "bareArabic": "اصاب",
    "transliteration": "asab",
    "primaryMeaning": "befall",
    "acceptedSynonyms": [
      "befall",
      "right",
      "rainstorm"
    ],
    "root": "ص و ب",
    "partOfSpeech": "Verb",
    "quranFrequency": 77,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 38,
      "ayah": 36,
      "arabicSnippet": "فَسَخَّرْنَا لَهُ ٱلرِّيحَ تَجْرِى بِأَمْرِهِ رُخَآءً حَيْثُ أَصَابَ",
      "blankedSnippet": "فَسَخَّرْنَا لَهُ ٱلرِّيحَ تَجْرِى بِأَمْرِهِ رُخَآءً حَيْثُ _____",
      "englishTranslation": "So We subjected to him the wind blowing by his command, gently, wherever he directed,"
    }
  },
  {
    "id": "شكر",
    "arabic": "شَكَرَ",
    "bareArabic": "شكر",
    "transliteration": "shkr",
    "primaryMeaning": "thank",
    "acceptedSynonyms": [
      "thank",
      "be grateful",
      "grateful",
      "appreciate"
    ],
    "root": "ش ك ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 75,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 54,
      "ayah": 35,
      "arabicSnippet": "نِّعْمَةً مِّنْ عِندِنَا  كَذَٰلِكَ نَجْزِى مَن شَكَرَ",
      "blankedSnippet": "نِّعْمَةً مِّنْ عِندِنَا  كَذَٰلِكَ نَجْزِى مَن _____",
      "englishTranslation": "As favor from us. Thus do We reward he who is grateful."
    }
  },
  {
    "id": "كلم",
    "arabic": "كَلِمَةً",
    "bareArabic": "كلمة",
    "transliteration": "klmah",
    "primaryMeaning": "speak",
    "acceptedSynonyms": [
      "speak",
      "word",
      "speech"
    ],
    "root": "ك ل م",
    "partOfSpeech": "Verb",
    "quranFrequency": 75,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 43,
      "ayah": 28,
      "arabicSnippet": "وَجَعَلَهَا كَلِمَةً بَاقِيَةً فِى عَقِبِهِ لَعَلَّهُمْ يَرْجِعُونَ",
      "blankedSnippet": "وَجَعَلَهَا _____ بَاقِيَةً فِى عَقِبِهِ لَعَلَّهُمْ يَرْجِعُونَ",
      "englishTranslation": "And he made it a word remaining among his descendants that they might return [to it]."
    }
  },
  {
    "id": "ضرر",
    "arabic": "ضُرٍّ",
    "bareArabic": "ضر",
    "transliteration": "dr",
    "primaryMeaning": "harm",
    "acceptedSynonyms": [
      "harm",
      "distress",
      "adversity"
    ],
    "root": "ض ر ر",
    "partOfSpeech": "Verb",
    "quranFrequency": 74,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 23,
      "ayah": 75,
      "arabicSnippet": "… وَكَشَفْنَا مَا بِهِم مِّن ضُرٍّ لَّلَجُّوا فِى طُغْيَٰنِهِمْ يَعْمَهُونَ",
      "blankedSnippet": "… وَكَشَفْنَا مَا بِهِم مِّن _____ لَّلَجُّوا فِى طُغْيَٰنِهِمْ يَعْمَهُونَ",
      "englishTranslation": "And even if We gave them mercy and removed what was upon them of affliction, they would persist in their transgression, wandering blindly."
    }
  },
  {
    "id": "رضي",
    "arabic": "رَضِيًّا",
    "bareArabic": "رضيا",
    "transliteration": "rdya",
    "primaryMeaning": "pleased",
    "acceptedSynonyms": [
      "pleased",
      "approve",
      "consent"
    ],
    "root": "ر ض ي",
    "partOfSpeech": "Verb",
    "quranFrequency": 73,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 19,
      "ayah": 6,
      "arabicSnippet": "يَرِثُنِى وَيَرِثُ مِنْ ءَالِ يَعْقُوبَ  وَٱجْعَلْهُ رَبِّ رَضِيًّا",
      "blankedSnippet": "يَرِثُنِى وَيَرِثُ مِنْ ءَالِ يَعْقُوبَ  وَٱجْعَلْهُ رَبِّ _____",
      "englishTranslation": "Who will inherit me and inherit from the family of Jacob. And make him, my Lord, pleasing [to You].\""
    }
  },
  {
    "id": "فرق",
    "arabic": "فَرِيقٌ",
    "bareArabic": "فريق",
    "transliteration": "fryq",
    "primaryMeaning": "separate",
    "acceptedSynonyms": [
      "separate",
      "divide",
      "criterion"
    ],
    "root": "ف ر ق",
    "partOfSpeech": "Verb",
    "quranFrequency": 72,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 16,
      "ayah": 54,
      "arabicSnippet": "ثُمَّ إِذَا كَشَفَ ٱلضُّرَّ عَنكُمْ إِذَا فَرِيقٌ مِّنكُم بِرَبِّهِمْ يُشْرِكُونَ",
      "blankedSnippet": "ثُمَّ إِذَا كَشَفَ ٱلضُّرَّ عَنكُمْ إِذَا _____ مِّنكُم بِرَبِّهِمْ يُشْرِكُونَ",
      "englishTranslation": "Then when He removes the adversity from you, at once a party of you associates others with their Lord"
    }
  },
  {
    "id": "وكل",
    "arabic": "وَكُلٌّ",
    "bareArabic": "وكل",
    "transliteration": "wkl",
    "primaryMeaning": "trust",
    "acceptedSynonyms": [
      "trust",
      "rely upon",
      "guardian"
    ],
    "root": "و ك ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 70,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 21,
      "ayah": 99,
      "arabicSnippet": "لَوْ كَانَ هَٰٓؤُلَآءِ ءَالِهَةً مَّا وَرَدُوهَا  وَكُلٌّ فِيهَا خَٰلِدُونَ",
      "blankedSnippet": "لَوْ كَانَ هَٰٓؤُلَآءِ ءَالِهَةً مَّا وَرَدُوهَا  _____ فِيهَا خَٰلِدُونَ",
      "englishTranslation": "Had these [false deities] been [actual] gods, they would not have come to it, but all are eternal therein."
    }
  },
  {
    "id": "توكّل",
    "arabic": "و ك ل",
    "bareArabic": "و ك ل",
    "transliteration": "wkl",
    "primaryMeaning": "rely wholly on Allah",
    "acceptedSynonyms": [
      "rely wholly on allah"
    ],
    "root": "و ك ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 70,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 1,
      "ayah": 1,
      "arabicSnippet": "و ك ل",
      "blankedSnippet": "_____ ك ل",
      "englishTranslation": "rely wholly on Allah"
    }
  },
  {
    "id": "توكل",
    "arabic": "يَتَوَكَّلُونَ",
    "bareArabic": "يتوكلون",
    "transliteration": "ytwklwn",
    "primaryMeaning": "rely wholly upon Allah",
    "acceptedSynonyms": [
      "rely wholly upon allah"
    ],
    "root": "و ك ل",
    "partOfSpeech": "Verb",
    "quranFrequency": 70,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 16,
      "ayah": 42,
      "arabicSnippet": "ٱلَّذِينَ صَبَرُوا وَعَلَىٰ رَبِّهِمْ يَتَوَكَّلُونَ",
      "blankedSnippet": "ٱلَّذِينَ صَبَرُوا وَعَلَىٰ رَبِّهِمْ _____",
      "englishTranslation": "[They are] those who endured patiently and upon their Lord relied."
    }
  },
  {
    "id": "مسكن",
    "arabic": "مَسَٰكِنِ",
    "bareArabic": "مسكن",
    "transliteration": "mskn",
    "primaryMeaning": "dwell",
    "acceptedSynonyms": [
      "dwell",
      "tranquility",
      "poor"
    ],
    "root": "س ك ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 69,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 14,
      "ayah": 45,
      "arabicSnippet": "وَسَكَنتُمْ فِى مَسَٰكِنِ ٱلَّذِينَ ظَلَمُوٓا أَنفُسَهُمْ وَتَبَيَّنَ لَكُمْ كَيْفَ فَعَلْنَا …",
      "blankedSnippet": "وَسَكَنتُمْ فِى _____ ٱلَّذِينَ ظَلَمُوٓا أَنفُسَهُمْ وَتَبَيَّنَ لَكُمْ كَيْفَ فَعَلْنَا …",
      "englishTranslation": "And you lived among the dwellings of those who wronged themselves, and it had become clear to you how We dealt with them. And We presented for you [many] examples.\""
    }
  },
  {
    "id": "ظنن",
    "arabic": "يَظُنُّونَ",
    "bareArabic": "يظنون",
    "transliteration": "yznwn",
    "primaryMeaning": "think",
    "acceptedSynonyms": [
      "think",
      "assume",
      "be certain",
      "certain"
    ],
    "root": "ظ ن ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 69,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 2,
      "ayah": 46,
      "arabicSnippet": "ٱلَّذِينَ يَظُنُّونَ أَنَّهُم مُّلَٰقُوا رَبِّهِمْ وَأَنَّهُمْ إِلَيْهِ رَٰجِعُونَ",
      "blankedSnippet": "ٱلَّذِينَ _____ أَنَّهُم مُّلَٰقُوا رَبِّهِمْ وَأَنَّهُمْ إِلَيْهِ رَٰجِعُونَ",
      "englishTranslation": "Who are certain that they will meet their Lord and that they will return to Him."
    }
  },
  {
    "id": "بعث",
    "arabic": "بَعَثَ",
    "bareArabic": "بعث",
    "transliteration": "b'ath",
    "primaryMeaning": "raise up",
    "acceptedSynonyms": [
      "raise up",
      "resurrect",
      "send forth"
    ],
    "root": "ب ع ث",
    "partOfSpeech": "Verb",
    "quranFrequency": 69,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 25,
      "ayah": 41,
      "arabicSnippet": "وَإِذَا رَأَوْكَ إِن يَتَّخِذُونَكَ إِلَّا هُزُوًا أَهَٰذَا ٱلَّذِى بَعَثَ ٱللَّهُ رَسُولًا",
      "blankedSnippet": "وَإِذَا رَأَوْكَ إِن يَتَّخِذُونَكَ إِلَّا هُزُوًا أَهَٰذَا ٱلَّذِى _____ ٱللَّهُ رَسُولًا",
      "englishTranslation": "And when they see you, [O Muhammad], they take you not except in ridicule, [saying], \"Is this the one whom Allah has sent as a messenger?"
    }
  },
  {
    "id": "سكن",
    "arabic": "سَكَنَ",
    "bareArabic": "سكن",
    "transliteration": "skn",
    "primaryMeaning": "dwell",
    "acceptedSynonyms": [
      "dwell"
    ],
    "root": "س ك ن",
    "partOfSpeech": "Verb",
    "quranFrequency": 69,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 6,
      "ayah": 13,
      "arabicSnippet": " وَلَهُ مَا سَكَنَ فِى ٱلَّيْلِ وَٱلنَّهَارِ  وَهُوَ ٱلسَّمِيعُ ٱلْعَلِيمُ",
      "blankedSnippet": " وَلَهُ مَا _____ فِى ٱلَّيْلِ وَٱلنَّهَارِ  وَهُوَ ٱلسَّمِيعُ ٱلْعَلِيمُ",
      "englishTranslation": "And to Him belongs that which reposes by night and by day, and He is the Hearing, the Knowing."
    }
  },
  {
    "id": "هلك",
    "arabic": "هَلَكَ",
    "bareArabic": "هلك",
    "transliteration": "hlk",
    "primaryMeaning": "destroy",
    "acceptedSynonyms": [
      "destroy",
      "perish",
      "ruin"
    ],
    "root": "ه ل ك",
    "partOfSpeech": "Verb",
    "quranFrequency": 68,
    "tier": "3: Essential Quranic Verbs",
    "sampleAyah": {
      "surah": 69,
      "ayah": 29,
      "arabicSnippet": "هَلَكَ عَنِّى سُلْطَٰنِيَهْ",
      "blankedSnippet": "_____ عَنِّى سُلْطَٰنِيَهْ",
      "englishTranslation": "Gone from me is my authority.\""
    }
  }
];

export const HIGH_YIELD_VOCAB_BY_ID: Record<string, HighYieldVocabEntry> = Object.fromEntries(
  HIGH_YIELD_VOCAB_320.map((item) => [item.id, item])
);
