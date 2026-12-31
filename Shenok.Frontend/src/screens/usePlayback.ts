import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

export function usePlayback(source: string | number) {
  const player = useAudioPlayer(source, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  return { player, status: { ...status, needsGesture: false } };
}
