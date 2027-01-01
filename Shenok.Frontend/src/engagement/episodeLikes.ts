import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, subscribeToSession } from '../api/client';
import { createServerEpisodeLikeStore } from './serverEpisodeLikes';

type Snapshot = { ready: boolean; liked: ReadonlySet<string>; error: string };
type PageState = Snapshot & { loading?: Promise<void> };
type LikeStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};
type Dependencies = {
  storage: LikeStorage;
  account(): Promise<string>;
  generation(): number;
  subscribeSession(listener: () => void): () => void;
};

const empty = (): PageState => ({ ready: false, liked: new Set(), error: '' });
// SecureStore only accepts letters, numbers, periods, hyphens and underscores.
const storagePart = (value: string) => Array.from(value, character => character.codePointAt(0)!.toString(16).padStart(6, '0')).join('');

/** Device-only preferences for the bundled local demonstration episodes. */
export function createEpisodeLikeStore(dependencies: Dependencies) {
  let generation = dependencies.generation();
  let account: Promise<string> | undefined;
  let stopSession: (() => void) | undefined;
  const pages = new Map<string, PageState>();
  const listeners = new Map<string, Set<() => void>>();
  // Keep work for each physical storage key in order, including across remounts.
  const writes = new Map<string, Promise<void>>();

  const notify = (pageId: string) => listeners.get(pageId)?.forEach(listener => listener());
  function synchronize() {
    const next = dependencies.generation();
    if (next === generation) return; // A token refresh keeps the same account.
    generation = next;
    account = undefined;
    pages.clear();
    for (const pageId of listeners.keys()) {
      notify(pageId);
      void load(pageId);
    }
  }
  function snapshot(pageId: string): Snapshot {
    // Hide a previous account immediately, even before a remount effect runs.
    if (dependencies.generation() !== generation) return empty();
    if (!pages.has(pageId)) pages.set(pageId, empty());
    return pages.get(pageId)!;
  }
  function resolveAccount() {
    if (!account) {
      const pending = dependencies.account().then(userId => {
        if (!userId) throw new Error('Missing account');
        return userId;
      }).catch(error => { if (account === pending) account = undefined; throw error; });
      account = pending;
    }
    return account;
  }
  function keyFor(userId: string, pageId: string) {
    return `shenok.episode-likes.v1.${storagePart(userId)}.${storagePart(pageId)}`;
  }
  async function load(pageId: string): Promise<void> {
    synchronize();
    const state = snapshot(pageId) as PageState;
    if (state.ready || state.loading) return state.loading;
    const started = generation;
    state.error = '';
    state.loading = (async () => {
      try {
        const userId = await resolveAccount();
        if (started !== generation) return;
        const key = keyFor(userId, pageId);
        await writes.get(key)?.catch(() => undefined);
        const raw = await dependencies.storage.getItem(key);
        if (started !== generation) return;
        const parsed: unknown = raw === null ? [] : JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.some(id => typeof id !== 'string')) throw new Error('Invalid episode preferences');
        state.liked = new Set(parsed);
        state.ready = true;
      } catch {
        if (started === generation) state.error = 'خواندن پسند قسمت‌ها انجام نشد. صفحه را دوباره باز کنید.';
      } finally {
        if (started === generation) { state.loading = undefined; notify(pageId); }
      }
    })();
    return state.loading;
  }
  async function toggle(pageId: string, voiceId: string): Promise<void> {
    synchronize();
    const state = snapshot(pageId) as PageState;
    if (!voiceId || !state.ready) return;
    const started = generation;
    try {
      const userId = await resolveAccount();
      if (started !== generation) return;
      const key = keyFor(userId, pageId);
      const previous = writes.get(key) ?? Promise.resolve();
      const work = previous.catch(() => undefined).then(async () => {
        if (started !== generation) return;
        // Compute at execution time so rapid taps never overwrite one another.
        const next = new Set(state.liked);
        if (next.has(voiceId)) next.delete(voiceId); else next.add(voiceId);
        await dependencies.storage.setItem(key, JSON.stringify([...next]));
        if (started !== generation) return;
        state.liked = next;
        state.error = '';
        notify(pageId);
      });
      writes.set(key, work);
      try { await work; }
      finally { if (writes.get(key) === work) writes.delete(key); }
    } catch {
      if (started === generation) {
        state.error = 'ذخیرهٔ پسند این قسمت انجام نشد. دوباره تلاش کنید.';
        notify(pageId);
      }
    }
  }
  function subscribe(pageId: string, listener: () => void) {
    if (!stopSession) stopSession = dependencies.subscribeSession(synchronize);
    synchronize();
    if (!listeners.has(pageId)) listeners.set(pageId, new Set());
    listeners.get(pageId)!.add(listener);
    void load(pageId);
    return () => {
      const pageListeners = listeners.get(pageId);
      pageListeners?.delete(listener);
      if (!pageListeners?.size) listeners.delete(pageId);
      if (!listeners.size) { stopSession?.(); stopSession = undefined; }
    };
  }
  return { snapshot, load, toggle, subscribe };
}

const store = createEpisodeLikeStore({
  storage: {
    async getItem(key) {
      if (Platform.OS !== 'web') return SecureStore.getItemAsync(key);
      if (typeof globalThis.localStorage === 'undefined') throw new Error('Storage unavailable');
      return globalThis.localStorage.getItem(key);
    },
    async setItem(key, value) {
      if (Platform.OS !== 'web') return SecureStore.setItemAsync(key, value);
      if (typeof globalThis.localStorage === 'undefined') throw new Error('Storage unavailable');
      globalThis.localStorage.setItem(key, value);
    },
  },
  account: async () => (await api.me()).userId,
  generation: api.sessionGeneration,
  subscribeSession: listener => subscribeToSession(listener),
});

const serverStore = createServerEpisodeLikeStore({
  list: ids => api.listVoiceLikes(ids),
  setLiked: (id, liked) => liked ? api.likeVoice(id) : api.unlikeVoice(id),
  generation: api.sessionGeneration,
  subscribeSession: listener => subscribeToSession(listener),
});
const serverPageId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useEpisodeLikes(pageId: string, voiceIds: readonly string[]) {
  const [, setRevision] = useState(0);
  const idKey = voiceIds.join('\0');
  const allowed = useMemo(() => new Set(voiceIds), [idKey]);
  const remote = serverPageId.test(pageId);
  useEffect(() => remote
    ? serverStore.subscribe(pageId, voiceIds, () => setRevision(value => value + 1))
    : store.subscribe(pageId, () => setRevision(value => value + 1)), [pageId, idKey, remote]);
  const state = remote ? serverStore.snapshot(pageId, voiceIds) : store.snapshot(pageId);
  return {
    ready: state.ready,
    error: state.error,
    isLiked: (id: string) => allowed.has(id) && state.ready && state.liked.has(id),
    retry: () => remote ? serverStore.load(pageId, voiceIds, true) : store.load(pageId),
    toggle: (id: string) => allowed.has(id) ? remote ? serverStore.toggle(pageId, voiceIds, id) : store.toggle(pageId, id) : Promise.resolve(),
  };
}
