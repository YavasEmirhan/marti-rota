import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_KEYS_STORAGE = 'marti_api_keys';

// First read from app.json extra (embedded in the APK), otherwise fall back to AsyncStorage
export async function getApiKeys(): Promise<{ claude: string; maps: string }> {
  const extra = Constants.expoConfig?.extra ?? {};
  const builtInClaude: string = extra.claudeApiKey ?? '';
  const builtInMaps: string = extra.googleMapsApiKey ?? '';

  // If both are embedded, use them directly
  if (builtInClaude && builtInMaps) {
    return { claude: builtInClaude, maps: builtInMaps };
  }

  // Otherwise check AsyncStorage (manually entered)
  try {
    const stored = await AsyncStorage.getItem(API_KEYS_STORAGE);
    if (stored) {
      const { claude, maps } = JSON.parse(stored);
      return {
        claude: builtInClaude || claude || '',
        maps: builtInMaps || maps || '',
      };
    }
  } catch {}

  return { claude: builtInClaude, maps: builtInMaps };
}

export function hasBuiltInKeys(): boolean {
  const extra = Constants.expoConfig?.extra ?? {};
  return !!(extra.claudeApiKey && extra.googleMapsApiKey);
}
