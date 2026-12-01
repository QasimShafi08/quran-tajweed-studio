import React from 'react';

export function generateStaticParams() {
  return Array.from({ length: 114 }, (_, idx) => ({ id: String(idx + 1) }));
}

export default function SurahLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
