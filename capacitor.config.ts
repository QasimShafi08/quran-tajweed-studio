const config = {
  appId: 'org.shafi.tajweedstudio',
  appName: 'Tajweed Studio',
  webDir: 'out',
  bundledWebRuntime: false,
  ios: {
    contentInset: 'always',
    allowsLinkPreview: false,
    limitsNavigationsToAppBoundDomains: false,
  },
  server: {
    // Uncomment url for live self-hosted mode instead of bundled static out/:
    // url: 'https://tajweed.shafi.org',
    androidScheme: 'https',
    iosScheme: 'https',
  },
};

export default config;
