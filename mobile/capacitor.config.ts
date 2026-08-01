import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.pocketfi.app',
  appName: 'PocketFi',
  webDir: '../frontend/dist/app/browser',
  server: {
    androidScheme: 'http',
    cleartext: true
  },
  plugins: {
    GoogleAuth: {
      scopes: ['profile', 'email'],
      serverClientId: '421248192779-gq6553grpvj7tn6qkgc3eb1pl9qipqu9.apps.googleusercontent.com',
      forceCodeForRefreshToken: true
    }
  }
};

export default config;
