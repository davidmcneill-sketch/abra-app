import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';

export const AUDIO_BASE_URL =
  'https://github.com/davidmcneill-sketch/abra-app/releases/download/audio-v1';

const CACHE_DIR = `${FileSystem.cacheDirectory}audio/`;
let audioModeReady = false;

async function ensureAudioMode() {
  if (audioModeReady) return;
  audioModeReady = true;
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
  });
}

async function ensureCacheDir() {
  const info = await FileSystem.getInfoAsync(CACHE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
  }
}

export async function play(cardId: string): Promise<void> {
  try {
    await ensureAudioMode();
    await ensureCacheDir();
    const localPath = `${CACHE_DIR}${cardId}.mp3`;
    const info = await FileSystem.getInfoAsync(localPath);
    if (!info.exists) {
      const url = `${AUDIO_BASE_URL}/${cardId}.mp3`;
      const result = await FileSystem.downloadAsync(url, localPath);
      if (result.status !== 200) return;
    }
    const { sound } = await Audio.Sound.createAsync({ uri: localPath });
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync();
      }
    });
    await sound.playAsync();
  } catch {
    // fail silently — never block UI
  }
}

export function prefetchSection(cardIds: string[]): void {
  void (async () => {
    try {
      await ensureCacheDir();
      for (const cardId of cardIds) {
        const localPath = `${CACHE_DIR}${cardId}.mp3`;
        const info = await FileSystem.getInfoAsync(localPath);
        if (info.exists) continue;
        try {
          const url = `${AUDIO_BASE_URL}/${cardId}.mp3`;
          await FileSystem.downloadAsync(url, localPath);
        } catch {
          // skip individual failures silently
        }
      }
    } catch {
      // fail silently
    }
  })();
}
