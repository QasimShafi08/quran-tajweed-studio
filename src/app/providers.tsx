'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { useState } from 'react';
import { UiModeProvider } from '@/context/UiModeContext';
import { EngineConfigProvider } from '@/context/EngineConfigContext';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 1000 * 60 * 5, retry: 2, refetchOnWindowFocus: false },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <UiModeProvider>
          <EngineConfigProvider>{children}</EngineConfigProvider>
        </UiModeProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
