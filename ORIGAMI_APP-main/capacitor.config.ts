import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oristep.app',
  appName: 'Oristep',
  webDir: 'dist',
  plugins: {
    StatusBar: {
      overlaysWebView: false,
    }
  }
};

export default config;
