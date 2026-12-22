import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.gustosguide.app',
  appName: "Gusto's Guide",
  webDir: 'dist-ios',
  ios: {
    scheme: 'Gusto',
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
}

export default config
