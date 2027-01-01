type Snapshot = { ready: boolean; liked: ReadonlySet<string>; error: string };
type State = Snapshot & { loading?: Promise<void> };
type Target = { pageId: string; voiceIds: readonly string[] };
type Dependencies = {
  list(voiceIds: readonly string[]): Promise<readonly { voiceId: string }[]>;
  setLiked(voiceId: string, liked: boolean): Promise<void>;
  generation(): number;
  subscribeSession(listener: () => void): () => void;
};
const empty = (): State => ({ ready: false, liked: new Set(), error: '' });
const unique = (ids: readonly string[]) => [...new Set(ids)].sort();
const keyFor = (pageId: string, voiceIds: readonly string[]) => pageId + ':' + unique(voiceIds).join(',');

/** Account-scoped preferences loaded from the authenticated API. No token or likes are persisted locally. */
export function createServerEpisodeLikeStore(dependencies: Dependencies) {
  let generation = dependencies.generation();
  let stopSession: (() => void) | undefined;
  const states = new Map<string, State>();
  const listeners = new Map<string, Set<() => void>>();
  const targets = new Map<string, Target>();
  const writes = new Map<string, Promise<void>>();
  const current = (started: number) => started === generation && started === dependencies.generation();
  const notify = (key: string) => listeners.get(key)?.forEach(listener => listener());
  function synchronize() {
    const next = dependencies.generation();
    if (next === generation) return;
    generation = next;
    states.clear();
    for (const key of listeners.keys()) {
      notify(key);
      const target = targets.get(key)!;
      void load(target.pageId, target.voiceIds);
    }
  }
  function snapshot(pageId: string, voiceIds: readonly string[]): Snapshot {
    if (dependencies.generation() !== generation) return empty();
    const key = keyFor(pageId, voiceIds);
    if (!states.has(key)) states.set(key, empty());
    return states.get(key)!;
  }
  async function load(pageId: string, voiceIds: readonly string[], refresh = false): Promise<void> {
    synchronize();
    const key = keyFor(pageId, voiceIds);
    const state = snapshot(pageId, voiceIds) as State;
    if (state.loading || (state.ready && !refresh)) return state.loading;
    const started = generation;
    const ids = unique(voiceIds);
    state.ready = false; state.error = '';
    state.loading = (async () => {
      try {
        await writes.get(started + ':' + key)?.catch(() => undefined);
        if (!current(started)) return;
        const result = ids.length ? await dependencies.list(ids) : [];
        if (!current(started)) return;
        const allowed = new Set(ids);
        state.liked = new Set(result.map(item => item.voiceId).filter(id => allowed.has(id)));
        state.ready = true;
      } catch {
        if (current(started)) state.error = 'خواندن پسند قسمت‌ها از سرور انجام نشد. دوباره تلاش کنید.';
      } finally {
        if (current(started)) { state.loading = undefined; notify(key); }
      }
    })();
    notify(key);
    return state.loading;
  }
  async function toggle(pageId: string, voiceIds: readonly string[], voiceId: string): Promise<void> {
    synchronize();
    const key = keyFor(pageId, voiceIds);
    const state = snapshot(pageId, voiceIds) as State;
    if (!state.ready || !voiceIds.includes(voiceId)) return;
    const started = generation;
    // One queue per selection preserves rapid toggles without optimistic success.
    const queueKey = started + ':' + key;
    const previous = writes.get(queueKey) ?? Promise.resolve();
    const work = previous.catch(() => undefined).then(async () => {
      if (!current(started)) return;
      const liked = !state.liked.has(voiceId);
      try {
        await dependencies.setLiked(voiceId, liked);
        if (!current(started)) return;
        // Keep already mounted views of the same episode consistent.
        for (const [targetKey, targetState] of states) {
          const target = targets.get(targetKey);
          if (targetKey !== key && !target?.voiceIds.includes(voiceId)) continue;
          const next = new Set(targetState.liked);
          if (liked) next.add(voiceId); else next.delete(voiceId);
          targetState.liked = next; targetState.error = ''; notify(targetKey);
        }
      } catch {
        if (current(started)) { state.error = 'ذخیرهٔ پسند این قسمت در سرور انجام نشد. دوباره تلاش کنید.'; notify(key); }
      }
    });
    writes.set(queueKey, work);
    try { await work; }
    finally { if (writes.get(queueKey) === work) writes.delete(queueKey); }
  }
  function subscribe(pageId: string, voiceIds: readonly string[], listener: () => void) {
    if (!stopSession) stopSession = dependencies.subscribeSession(synchronize);
    synchronize();
    const key = keyFor(pageId, voiceIds);
    targets.set(key, { pageId, voiceIds: unique(voiceIds) });
    const first = !listeners.has(key);
    if (first) listeners.set(key, new Set());
    listeners.get(key)!.add(listener);
    void load(pageId, voiceIds, first);
    return () => {
      const subscriptions = listeners.get(key);
      subscriptions?.delete(listener);
      if (!subscriptions?.size) listeners.delete(key);
      if (!listeners.size) { stopSession?.(); stopSession = undefined; }
    };
  }
  return { snapshot, load, toggle, subscribe };
}
