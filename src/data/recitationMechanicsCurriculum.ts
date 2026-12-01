// ============================================================================
// data/recitationMechanicsCurriculum.ts — 5 Foundational Recitation Mechanics
// Pedagogy: UNDERSTAND -> HEAR QARI -> SPEAK & VERIFY -> TEACH-BACK CHECK
// ============================================================================

export interface RecitationMechanicPillar {
  id: string;
  order: number;
  title: string;
  arabicTitle: string;
  summary: string;
  understand: {
    principle: string;
    commonPitfall: string;
    anatomicalCue: string;
  };
  hearQari: {
    surah: number;
    ayah: number;
    qariSlug: string;
    qariName: string;
    arabicSnippet: string;
    translation: string;
    listeningFocus: string;
  };
  speakAndVerify: {
    prompt: string;
    targetCheck: string;
  };
  teachBackCheck: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export const RECITATION_MECHANICS_PILLARS: RecitationMechanicPillar[] = [
  {
    id: 'tashkeel-itmam',
    order: 1,
    title: 'Tashkeel & Itmam al-Harakat',
    arabicTitle: 'إتمام الحركات',
    summary:
      'Complete every Fathah, Kasrah, and Dammah posture cleanly without slurring vowels or clipping short beats.',
    understand: {
      principle:
        'Each short Harakah lasts 1 crisp beat: Fathah opens vertically, Kasrah lowers the lower jaw slightly, and Dammah rounds both lips forward completely.',
      commonPitfall:
        'Partial lip rounding on Dammah (sounding like an indistinct schwa) or flattening Kasrah toward Fathah.',
      anatomicalCue:
        'Commit to the full lip/jaw posture for each Harakah before transitioning to the next consonant.',
    },
    hearQari: {
      surah: 1,
      ayah: 2,
      qariSlug: 'Husary_128kbps',
      qariName: 'Mahmoud Khalil Al-Husary',
      arabicSnippet: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      translation: 'All praise belongs to Allah, Lord of all the worlds.',
      listeningFocus:
        'Notice the rounded Dammah on الْحَمْدُ and crisp Kasrah on لِلَّهِ رَبِّ without dragging.',
    },
    speakAndVerify: {
      prompt: 'Recite الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ slowly with full lip rounding on دُ and clean Kasrah on بِّ.',
      targetCheck: 'Every short vowel keeps 1-beat clarity with zero extra vowel stretch.',
    },
    teachBackCheck: {
      question: 'Why does incomplete lip rounding harm Dammah (ـُ) recitation?',
      options: [
        'It blurs Dammah toward Fathah or an indistinct mid-vowel instead of pure /u/',
        'It automatically turns the word into Qalqalah',
        'It doubles the beat length to 4 Harakat',
      ],
      correctIndex: 0,
      explanation:
        'Itmam al-Harakat requires full forward lip protrusion for Dammah so /u/ remains distinct from Fathah and Kasrah.',
    },
  },
  {
    id: 'tanween-wasl-waqf',
    order: 2,
    title: 'Tanween (ـً / ـٍ / ـٌ) in Wasl & Waqf',
    arabicTitle: 'التنوين وصلاً ووقفاً',
    summary:
      'Pronounce Tanween as an audible Noon Sakinah when continuing (Wasl), and convert cleanly on Waqf.',
    understand: {
      principle:
        'In Wasl, Tanween behaves identically to Noon Sakinah (Izhar, Idgham, Iqlab, or Ikhfa). In Waqf, ـٍ and ـٌ drop to Sukoon while Fathatayn (ـً) converts to a 2-beat Madd ’Iwad (except on Ta Marbutah ـةً → Ha Sakinah).',
      commonPitfall:
        'Pronouncing the trailing Noon sound when stopping on ـً (e.g., saying ahadan instead of ahada on Waqf) or forgetting Madd ’Iwad.',
      anatomicalCue:
        'Check whether you are stopping or continuing before releasing the final syllable.',
    },
    hearQari: {
      surah: 112,
      ayah: 4,
      qariSlug: 'Husary_128kbps',
      qariName: 'Mahmoud Khalil Al-Husary',
      arabicSnippet: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
      translation: 'Nor is there to Him any equivalent.',
      listeningFocus:
        'Hear how كُفُوًا أَحَدٌ applies clear Izhar on Tanween before Hamzah in Wasl, while stopping on أَحَدٌ drops Tanween into Qalqalah Kubra.',
    },
    speakAndVerify: {
      prompt: 'Recite كُفُوًا أَحَدٌ in one connected breath, then stop cleanly on أَحَدْ.',
      targetCheck: 'Clear Noon on كُفُوًا before أَحَدٌ, and zero Tanween Noon when stopping on أَحَدْ.',
    },
    teachBackCheck: {
      question: 'How do you stop (Waqf) on a word ending in Fathatayn like عَلِيمًا?',
      options: [
        'Drop the Noon sound and hold a 2-beat Alif (Madd ’Iwad: ’alimaa)',
        'Keep the Noon sound and add Qalqalah',
        'Convert it into a 6-beat Madd Lazim',
      ],
      correctIndex: 0,
      explanation:
        'On Waqf, Fathatayn (outside Ta Marbutah) converts into a 2-beat Madd ’Iwad.',
    },
  },
  {
    id: 'sukoon-qalqalah-shaddah',
    order: 3,
    title: 'Sukoon, Qalqalah & Shaddah',
    arabicTitle: 'السكون والقلقلة والشدة',
    summary:
      'Keep non-Qalqalah Sukoon still, echo Qalqalah (ق ط ب ج د) cleanly, and hold Shaddah for two exact consonant beats.',
    understand: {
      principle:
        'A Sukoon on ordinary letters must stop cleanly with zero vowel bounce; only the 5 Qalqalah letters (ق ط ب ج د) rebound acoustically. A Shaddah represents two identical letters: the first silent (held), the second voweled.',
      commonPitfall:
        'Adding an unwanted bounce to letters like لْ or مْ (false Qalqalah), or rushing through a Shaddah as a single letter.',
      anatomicalCue:
        'Freeze the articulator on plain Sukoon; release a crisp rebound on ق ط ب ج د; hold firm contact before releasing Shaddah.',
    },
    hearQari: {
      surah: 112,
      ayah: 1,
      qariSlug: 'Husary_128kbps',
      qariName: 'Mahmoud Khalil Al-Husary',
      arabicSnippet: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
      translation: 'Say: He is Allah, the One.',
      listeningFocus:
        'Compare the totally still Lam Sakinah in قُلْ against the crisp Qalqalah Kubra rebound on أَحَدْ.',
    },
    speakAndVerify: {
      prompt: 'Recite قُلْ هُوَ اللَّهُ أَحَدٌ keeping قُلْ completely steady and أَحَدٌ rebounding cleanly.',
      targetCheck: 'Zero bounce on قُلْ, full Shaddah hold on اللَّهُ, crisp Qalqalah on دْ.',
    },
    teachBackCheck: {
      question: 'Which statement correctly distinguishes Sukoon in قُلْ from Qalqalah in أَحَدْ?',
      options: [
        'قُلْ stops still without rebound; أَحَدْ releases an acoustic Qalqalah bounce',
        'Both قُلْ and أَحَدْ must bounce with Qalqalah',
        'Shaddah skips the silent first letter',
      ],
      correctIndex: 0,
      explanation:
        'Only ق ط ب ج د carry Qalqalah when Sakin; Lam in قُلْ must remain completely steady.',
    },
  },
  {
    id: 'calibrated-madd',
    order: 4,
    title: 'Calibrated Madd (2 / 4 / 6 Harakat)',
    arabicTitle: 'المدود المنضبطة',
    summary:
      'Maintain proportional vowel lengths: 2 beats for Madd Tabi’i, 4–5 for Muttasil/Munfasil, and 6 for Madd Lazim.',
    understand: {
      principle:
        'Madd timings are relative to your recitation tempo (1 Harakah = 1 steady finger-fold). Keep Tabi’i strictly 2 beats so it never bleeds into 4-beat secondary Madds.',
      commonPitfall:
        'Stretching 2-beat Madd Tabi’i to 3–4 beats, or cutting 6-beat Madd Lazim short before a Shaddah.',
      anatomicalCue:
        'Count beats internally with steady breath pressure and zero pitch wobble.',
    },
    hearQari: {
      surah: 1,
      ayah: 7,
      qariSlug: 'Husary_128kbps',
      qariName: 'Mahmoud Khalil Al-Husary',
      arabicSnippet: 'وَلَا الضَّالِّينَ',
      translation: 'And not of those who have gone astray.',
      listeningFocus:
        'Listen to the full 6-beat Madd Lazim Kalimi Muthaqqal on الضَّا before locking into the doubled Lam (لِّ).',
    },
    speakAndVerify: {
      prompt: 'Recite وَلَا الضَّالِّينَ holding الضَّا for 6 steady beats before pressing into لِّينَ.',
      targetCheck: 'Clear 6-beat hold on الضَّا followed by firm Shaddah on لِّ.',
    },
    teachBackCheck: {
      question: 'Why does الضَّالِّينَ require 6 Harakat in Hafs ’an ’Asim?',
      options: [
        'Because an Alif Madd is followed immediately by a Sukoon/Shaddah (Madd Lazim Kalimi Muthaqqal)',
        'Because it is the last word of a Makki surah',
        'Because of Tanween Fathatayn',
      ],
      correctIndex: 0,
      explanation:
        'Any Madd letter followed by a permanent Sukoon (including Shaddah) in the same word requires 6 Harakat.',
    },
  },
  {
    id: 'waqf-ibtida',
    order: 5,
    title: 'Waqf & Ibtida (Stopping & Resuming)',
    arabicTitle: 'الوقف والابتداء',
    summary:
      'Stop cleanly with Sukoon on breath pauses and resume from a grammatically complete phrase.',
    understand: {
      principle:
        'Arabic does not stop on a short vowel (Fathah/Kasrah/Dammah) — convert the final short vowel to Sukoon when stopping. If you run out of breath mid-phrase, step back 1–2 words so the subject/preposition stays intact.',
      commonPitfall:
        'Halting on a preposition like بِسْمِ or فِي and resuming on the next word without rewinding.',
      anatomicalCue:
        'Plan breath checkpoints at Waqf marks (مـ، قلى، ج) before starting long ayahs.',
    },
    hearQari: {
      surah: 1,
      ayah: 7,
      qariSlug: 'Husary_128kbps',
      qariName: 'Mahmoud Khalil Al-Husary',
      arabicSnippet: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
      translation: 'The path of those upon whom You have bestowed favor...',
      listeningFocus:
        'Hear how the Qari completes the full phrase cleanly or resumes at a complete syntactic boundary.',
    },
    speakAndVerify: {
      prompt: 'Recite 1:7 in a calm breath; if pausing after عَلَيْهِمْ, resume cleanly from غَيْرِ الْمَغْضُوبِ.',
      targetCheck: 'Clean Sukoon on final letter when stopping; no broken preposition/construct starts.',
    },
    teachBackCheck: {
      question: 'If you run out of breath right after a preposition like فِي, where should you resume?',
      options: [
        'Step back 1–2 words to include فِي so the phrase remains grammatically complete',
        'Continue from the next noun without rewinding',
        'Pronounce the short Kasrah at the end of the stop',
      ],
      correctIndex: 0,
      explanation:
        'Sound Ibtida preserves grammatical meaning by rewinding before bound particles or construct heads.',
    },
  },
];
