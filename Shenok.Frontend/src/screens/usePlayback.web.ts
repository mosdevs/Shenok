import { useEffect, useMemo, useState } from 'react';
import { Asset } from 'expo-asset';
import type Hls from 'hls.js';

function readStatus(audio: HTMLAudioElement) {
  return {
    isLoaded: audio.readyState >= 1,
    playing: !audio.paused && !audio.ended,
    didJustFinish: audio.ended,
    isBuffering: !audio.paused && audio.readyState < 3,
    duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    currentTime: audio.currentTime,
    error: audio.error ? 'صدا در دسترس نیست.' : '',
  };
}

export function usePlayback(source: string | number) {
  // در خروجی وب، Metro نشانی فایل محلی را به شکل رشته تحویل می‌دهد.
  const url = typeof source === 'string' ? source : Asset.fromModule(source).uri;
  const audio = useMemo(() => new Audio(), [url]);
  const [status, setStatus] = useState(() => readStatus(audio));
  const [error, setError] = useState('');
  const [needsGesture, setNeedsGesture] = useState(false);
  useEffect(() => {
    let closed = false;
    let stream: Hls | undefined;
    const sync = () => setStatus(readStatus(audio));
    const events = ['loadedmetadata', 'durationchange', 'play', 'playing', 'pause', 'timeupdate', 'seeked', 'waiting', 'canplay', 'ended', 'error'];
    for (const name of events) audio.addEventListener(name, sync);
    if (/[.]m3u8(?:$|[?#])/i.test(url)) {
      void import('hls.js').then(({ default: HLS }) => {
        if (closed) return;
        // Some Chromium builds answer "maybe" for native HLS but reject the
        // stream before loadedmetadata. Prefer the tested MSE path when available.
        if (!HLS.isSupported()) {
          if (audio.canPlayType('application/vnd.apple.mpegurl')) audio.src = url;
          else setError('مرورگر شما از پخش این صدا پشتیبانی نمی‌کند.');
          return;
        }
        stream = new HLS();
        stream.on(HLS.Events.ERROR, (_, data) => {
          if (data.fatal && !closed) setError('دریافت صدا متوقف شد. پخش را دوباره شروع کنید.');
        });
        stream.loadSource(url);
        stream.attachMedia(audio);
      }).catch(() => {
        if (closed) return;
        if (audio.canPlayType('application/vnd.apple.mpegurl')) audio.src = url;
        else setError('آماده‌سازی پخش انجام نشد.');
      });
    } else audio.src = url;
    return () => {
      closed = true;
      for (const name of events) audio.removeEventListener(name, sync);
      audio.pause(); stream?.destroy(); audio.removeAttribute('src'); audio.load();
    };
  }, [audio, url]);
  const player = useMemo(() => ({
    play() {
      setNeedsGesture(false);
      void audio.play().catch(e => {
        if (e.name === 'NotAllowedError') setNeedsGesture(true);
        else if (e.name !== 'AbortError') setError('پخش این صدا ممکن نشد.');
      });
    },
    pause() { audio.pause(); },
    async seekTo(seconds: number) { audio.currentTime = seconds; },
    setPlaybackRate(rate: number) { audio.playbackRate = rate; },
  }), [audio]);
  return { player, status: { ...status, needsGesture, error: error || status.error } };
}
