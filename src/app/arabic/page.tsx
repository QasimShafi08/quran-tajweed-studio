'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { QuranicComprehensionView } from '@/components/arabic/QuranicComprehensionView';

function ArabicPageContent() {
  const searchParams = useSearchParams();
  const surah = Number(searchParams.get('surah')) || 1;
  const ayah = Number(searchParams.get('ayah')) || 1;

  return <QuranicComprehensionView initialSurah={surah} initialAyah={ayah} />;
}

export default function ArabicPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-12 text-xs text-[var(--ink-muted)]">
          Loading Quranic Arabic Studio...
        </div>
      }
    >
      <ArabicPageContent />
    </Suspense>
  );
}
