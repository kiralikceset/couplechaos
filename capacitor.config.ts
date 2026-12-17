import { palette } from './client/src/theme';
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
      backgroundColor: palette.strawberry,
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: palette.strawberry,
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: palette.strawberry,
  },
  ios: {
    backgroundColor: palette.strawberry,
    contentInset: 'never',
    scrollEnabled: false,
  },
};

export default config;
