import { setAudioModeAsync } from 'expo-audio';

let audioModePromise: Promise<void> | null = null;

export function configureAudioModeOnce(): Promise<void> {
  if (!audioModePromise) {
    audioModePromise = setAudioModeAsync({ playsInSilentMode: true }).catch((error: unknown) => {
      audioModePromise = null;
      throw error;
    });
  }
  return audioModePromise;
}
