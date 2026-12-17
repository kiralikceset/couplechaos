import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.couplechaos.app',
  appName: 'Couple Chaos',
  webDir: 'dist/public',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SocialLogin: {
      providers: { google: true, apple: true, facebook: false, twitter: false },
      logLevel: 1,
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#FBF8F0',
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#FBF8F0',
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#FBF8F0',
  },
  ios: {
    backgroundColor: '#FBF8F0',
    contentInset: 'never',
    scrollEnabled: false,
  },
};

export default config;
