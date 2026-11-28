export type LicenseGroupId = 'framework' | 'device' | 'data';

export type OpenSourceProject = { name: string; license: 'MIT' | 'Apache-2.0' };

export const OPEN_SOURCE: Record<LicenseGroupId, OpenSourceProject[]> = {
  framework: [
    { name: 'react', license: 'MIT' },
    { name: 'react-dom', license: 'MIT' },
    { name: 'react-native', license: 'MIT' },
    { name: 'react-native-web', license: 'MIT' },
    { name: 'react-native-reanimated', license: 'MIT' },
    { name: 'react-native-worklets', license: 'MIT' },
    { name: 'react-native-gesture-handler', license: 'MIT' },
    { name: 'react-native-screens', license: 'MIT' },
    { name: 'react-native-safe-area-context', license: 'MIT' },
    { name: 'react-native-svg', license: 'MIT' },
    { name: 'expo', license: 'MIT' },
    { name: 'expo-router', license: 'MIT' },
    { name: 'expo-asset', license: 'MIT' },
    { name: 'expo-constants', license: 'MIT' },
    { name: 'expo-dev-client', license: 'MIT' },
    { name: 'expo-font', license: 'MIT' },
    { name: 'expo-glass-effect', license: 'MIT' },
    { name: 'expo-image', license: 'MIT' },
    { name: 'expo-linking', license: 'MIT' },
    { name: 'expo-splash-screen', license: 'MIT' },
    { name: 'expo-status-bar', license: 'MIT' },
    { name: 'expo-symbols', license: 'MIT' },
    { name: 'expo-system-ui', license: 'MIT' },
    { name: 'expo-web-browser', license: 'MIT' },
    { name: '@expo/ui', license: 'MIT' },
  ],
  device: [
    { name: 'expo-alternate-app-icons', license: 'MIT' },
    { name: 'expo-audio', license: 'MIT' },
    { name: 'expo-calendar', license: 'MIT' },
    { name: 'expo-clipboard', license: 'MIT' },
    { name: 'expo-crypto', license: 'MIT' },
    { name: 'expo-device', license: 'MIT' },
    { name: 'expo-file-system', license: 'MIT' },
    { name: 'expo-in-app-updates', license: 'MIT' },
    { name: 'expo-local-authentication', license: 'MIT' },
    { name: 'expo-localization', license: 'MIT' },
    { name: 'expo-notifications', license: 'MIT' },
    { name: 'expo-secure-store', license: 'MIT' },
    { name: 'expo-sharing', license: 'MIT' },
  ],
  data: [
    { name: 'expo-sqlite', license: 'MIT' },
    { name: 'drizzle-orm', license: 'Apache-2.0' },
    { name: 'zustand', license: 'MIT' },
  ],
};

export const LICENSE_GROUPS: LicenseGroupId[] = ['framework', 'device', 'data'];

export function countProjects() {
  return LICENSE_GROUPS.reduce((total, id) => total + OPEN_SOURCE[id].length, 0);
}
