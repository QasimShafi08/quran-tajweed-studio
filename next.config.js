/** @type {import('next').NextConfig} */
const path = require('path');
const isNativeExport = process.env.IS_NATIVE === 'true';

const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development' || isNativeExport,
  publicExcludes: ['!models/**/*', '!ort/**/*'],
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/api\.alquran\.cloud\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'quran-api-cache',
        expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
    {
      urlPattern: /^https:\/\/api\.aladhan\.com\/.*/i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'prayer-api-cache',
        expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
      },
    },
    {
      urlPattern: /^https:\/\/everyayah\.com\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'audio-cache',
        expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 90 },
      },
    },
    {
      urlPattern: /(?:sdk\.quranlab\.ai|cdn\.quranlab\.ai|\.(?:wasm|onnx|bin)(?:\?.*)?$)/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'tajweedformer-wasm-cache',
        expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 * 90 },
      },
    },
  ],
});

const nextConfig = {
  swcMinify: false,
  webpack: (config) => {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'onnxruntime-web$': path.resolve(
        __dirname,
        'node_modules/onnxruntime-web/dist/ort.wasm.min.js'
      ),
      'onnxruntime-web/wasm$': path.resolve(
        __dirname,
        'node_modules/onnxruntime-web/dist/ort.wasm.min.js'
      ),
      sharp$: false,
      'onnxruntime-node$': false,
    };
    if (Array.isArray(config.optimization?.minimizer)) {
      for (const plugin of config.optimization.minimizer) {
        if (plugin && plugin.constructor && plugin.constructor.name === 'TerserPlugin') {
          plugin.options = plugin.options || {};
          plugin.options.exclude = /ort\..*\.mjs$/;
        }
      }
    }
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      {
        module: /node_modules[\\/]onnxruntime-web/,
        message: /Critical dependency: require function is used in a way in which dependencies cannot be statically extracted/,
      },
    ];
    return config;
  },
  ...(isNativeExport ? { output: 'export' } : { output: 'standalone' }),
  images: {
    ...(isNativeExport ? { unoptimized: true } : {}),
    remotePatterns: [
      { protocol: 'https', hostname: 'api.alquran.cloud' },
      { protocol: 'https', hostname: 'everyayah.com' },
    ],
  },
  ...(isNativeExport
    ? {}
    : {
        async rewrites() {
          const backendOrigin = (
            process.env.BACKEND_URL ||
            process.env.API_INTERNAL_URL ||
            process.env.NEXT_PUBLIC_API_BASE_URL ||
            process.env.NEXT_PUBLIC_SERVER_API_URL ||
            'http://127.0.0.1:8000'
          ).replace(/\/+$/, '');
          return [
            {
              source: '/v1/:path*',
              destination: `${backendOrigin}/v1/:path*`,
            },
          ];
        },
        async headers() {
          return [
            {
              source: '/ort/:path*',
              headers: [
                { key: 'Access-Control-Allow-Origin', value: '*' },
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              ],
            },
            {
              source: '/models/:path*',
              headers: [
                { key: 'Access-Control-Allow-Origin', value: '*' },
                { key: 'Accept-Ranges', value: 'bytes' },
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              ],
            },
            {
              source: '/(.*)',
              headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Permissions-Policy', value: 'microphone=(self)' },
                {
                  key: 'Content-Security-Policy',
                  value: [
                    "default-src 'self'",
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://web.quranlab.ai https://web2.quranlab.ai https://web-a.tajweedformer.com https://web-b.tajweedformer.com https://web-g.tajweedformer.com https://sdk.quranlab.ai https://cdn.quranlab.ai",
                    "frame-src 'self' blob: https://web.quranlab.ai https://web2.quranlab.ai https://web-a.tajweedformer.com https://web-b.tajweedformer.com https://web-g.tajweedformer.com",
                    "worker-src 'self' blob:",
                    "style-src 'self' 'unsafe-inline'",
                    "img-src 'self' data: blob:",
                    "font-src 'self' data:",
                    "media-src 'self' data: blob: https://everyayah.com https://audio.qurancdn.com",
                    "connect-src 'self' blob: ws: wss: https://web.quranlab.ai https://web2.quranlab.ai https://web-a.tajweedformer.com https://web-b.tajweedformer.com https://web-g.tajweedformer.com https://sdk.quranlab.ai https://cdn.quranlab.ai https://tilawa.dev https://api.alquran.cloud https://api.aladhan.com https://everyayah.com https://audio.qurancdn.com",
                  ].join('; '),
                },
              ],
            },
          ];
        },
      }),
};

module.exports = withPWA(nextConfig);
