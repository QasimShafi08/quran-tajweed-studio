// ============================================================================
// lib/pwa/registerServiceWorker.ts — Progressive Web App Client Registration
// ============================================================================

export interface ServiceWorkerRegistrationStatus {
  isRegistered: boolean;
  registration: ServiceWorkerRegistration | null;
  error?: Error;
}

export function registerServiceWorker(): Promise<ServiceWorkerRegistrationStatus> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve({ isRegistered: false, registration: null });
  }

  return new Promise((resolve) => {
    window.addEventListener('load', async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        // Handle updates
        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === 'installed') {
                if (navigator.serviceWorker.controller) {
                  console.info('New offline scripture version available. Refresh to update.');
                } else {
                  console.info('Sacred scripture assets cached for offline access.');
                }
              }
            };
          }
        };

        resolve({ isRegistered: true, registration });
      } catch (error) {
        console.warn('ServiceWorker registration error:', error);
        resolve({
          isRegistered: false,
          registration: null,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    });
  });
}

export async function prefetchSurahOffline(surahNumber: number): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return false;
  }

  try {
    const cache = await caches.open('quran-sacred-v1.2');
    const urlsToCache = [
      `https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`,
      `https://api.alquran.cloud/v1/surah/${surahNumber}/en.sahih`,
      `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?language=en&words=true&per_page=300`,
    ];

    await Promise.all(
      urlsToCache.map(async (url) => {
        try {
          const res = await fetch(url);
          if (res.ok) {
            await cache.put(url, res.clone());
          }
        } catch {
          // Non-blocking error for individual resources
        }
      })
    );

    return true;
  } catch {
    return false;
  }
}
