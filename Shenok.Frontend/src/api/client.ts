import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { resolveApiBaseUrl, resolveMediaUrl } from './urls';
import type {
  ApiProblem,
  AuthTokens,
  CatalogCategory,
  DiscoveryPageCard,
  DownloadItem,
  HomeFeed,
  PageCard,
  PublicProfile,
  PageMetadata,
  CreatorPage,
  UploadedVoice,
  RegisteredWaveform,
  PageDetail,
  Playback,
  PlaylistDetail,
  PlaylistSummary,
  RegisterBody,
  ScanResult,
  UserBadge,
  UserListeningStats,
  UserProfile,
  WeeklyListeningGoal,
  VoiceLike,
} from './types';

const ACCESS_KEY = 'shenok.access-token';
const REFRESH_KEY = 'shenok.refresh-token';
const EXPIRES_KEY = 'shenok.access-token-expires';
export const API_BASE_URL = resolveApiBaseUrl({
  configuredUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
  platform: Platform.OS,
  expoHostUri: Constants.expoConfig?.hostUri,
  browserHostname: typeof window !== 'undefined' ? window.location?.hostname : undefined,
});

export class ApiError extends Error {
  status: number;
  problem: ApiProblem;

  constructor(status: number, problem: ApiProblem) {
    super(problem.detail || problem.title || `درخواست انجام نشد (${status}).`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let expiresAt: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let lastStorageError: Error | null = null;
let sessionVersion = 0;
// نوسازی توکن برای همان کاربر است. با تغییر حساب نباید درخواست‌های قبلی را دوباره فرستاد.
let sessionGeneration = 0;
function ensureCurrentSession(generation: number) {
  if (generation !== sessionGeneration) throw new ApiError(401, { detail: 'نشست شما تغییر کرده است.' });
}
let sessionStorageWork: Promise<void> = Promise.resolve();
const sessionListeners = new Set<(tokens: AuthTokens | null) => void>();

export function subscribeToSession(listener: (tokens: AuthTokens | null) => void): () => void {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

function publishSession(tokens: AuthTokens | null) {
  sessionListeners.forEach((listener) => listener(tokens));
}

export function lastStorageErrorSnapshot(): Error | null {
  return lastStorageError;
}

const tokenStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage.getItem(key) : null;
    }
    return SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof globalThis.localStorage !== 'undefined') globalThis.localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof globalThis.localStorage !== 'undefined') globalThis.localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

function persistSession(version: number, tokens: AuthTokens | null): Promise<void> {
  // Serialize writes/deletes so an in-flight token save cannot undo logout.
  sessionStorageWork = sessionStorageWork.then(async () => {
    if (version !== sessionVersion) return;
    try {
      const results = await Promise.allSettled(tokens ? [
        tokenStorage.setItem(ACCESS_KEY, tokens.accessToken),
        tokenStorage.setItem(REFRESH_KEY, tokens.refreshToken),
        tokenStorage.setItem(EXPIRES_KEY, tokens.accessTokenExpiresAt),
      ] : [
        tokenStorage.deleteItem(ACCESS_KEY),
        tokenStorage.deleteItem(REFRESH_KEY),
        tokenStorage.deleteItem(EXPIRES_KEY),
      ]);
      const failure = results.find((result) => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
      if (version === sessionVersion) lastStorageError = null;
    } catch (error) {
      if (version === sessionVersion) lastStorageError = error instanceof Error ? error : new Error(String(error));
    }
  });
  return sessionStorageWork;
}

export async function loadStoredSession(): Promise<AuthTokens | null> {
  try {
    await sessionStorageWork;
    const [access, refresh, expiry] = await Promise.all([
      tokenStorage.getItem(ACCESS_KEY),
      tokenStorage.getItem(REFRESH_KEY),
      tokenStorage.getItem(EXPIRES_KEY),
    ]);
    const tokens = access && refresh && expiry && Number.isFinite(Date.parse(expiry))
      ? { accessToken: access, refreshToken: refresh, accessTokenExpiresAt: expiry }
      : null;
    accessToken = tokens?.accessToken ?? null;
    refreshToken = tokens?.refreshToken ?? null;
    expiresAt = tokens?.accessTokenExpiresAt ?? null;
    lastStorageError = null;
    return tokens;
  } catch (error) {
    lastStorageError = error instanceof Error ? error : new Error(String(error));
    return null;
  }
}

export async function saveSession(tokens: AuthTokens): Promise<void> {
  sessionGeneration++;
  refreshInFlight = null;
  return storeTokens(tokens);
}

async function storeTokens(tokens: AuthTokens): Promise<void> {
  const version = ++sessionVersion;
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  expiresAt = tokens.accessTokenExpiresAt;
  publishSession(tokens);
  // A storage failure is surfaced to the app; memory still supports this login.
  await persistSession(version, tokens);
}

export async function clearSession(): Promise<void> {
  sessionGeneration++;
  refreshInFlight = null;
  const version = ++sessionVersion;
  accessToken = null;
  refreshToken = null;
  expiresAt = null;
  publishSession(null);
  await persistSession(version, null);
}

function toQuery(values: Record<string, string | number | undefined | null>): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let payload: unknown = undefined;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  if (!response.ok) {
    const problem = payload && typeof payload === 'object' ? payload as ApiProblem : {};
    throw new ApiError(response.status, problem);
  }
  return payload as T;
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 20_000): Promise<Response> {
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) abortFromCaller();
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, { detail: controller.signal.aborted
      ? 'پاسخ سرور بیش از حد طول کشید. دوباره تلاش کنید.'
      : `ارتباط با سرور برقرار نشد. نشانی سرور و اتصال شبکه را بررسی کنید: ${API_BASE_URL}` });
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

async function refreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  if (!refreshToken) return false;
  const generation = sessionGeneration;
  const token = refreshToken;
  refreshInFlight = (async () => {
    try {
      const response = await fetchWithTimeout(`${API_BASE_URL}/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: token }),
      });
      ensureCurrentSession(generation);
      if (response.status === 400 || response.status === 401 || response.status === 403) return false;
      const tokens = await parseResponse<AuthTokens>(response);
      ensureCurrentSession(generation);
      await storeTokens(tokens);
      return true;
    } finally {
      if (generation === sessionGeneration) refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  formData?: FormData;
  anonymous?: boolean;
  retryAfterRefresh?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  options.signal?.throwIfAborted();
  const generation = sessionGeneration;
  if (!options.anonymous && options.retryAfterRefresh !== false && refreshToken && expiryIsNear()) {
    const refreshed = await refreshTokens();
    ensureCurrentSession(generation);
    if (!refreshed) {
      await clearSession();
      throw new ApiError(401, { detail: 'برای ادامه دوباره وارد شوید.' });
    }
  }
  const tokenVersion = sessionVersion;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!options.anonymous && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let body: BodyInit | undefined;
  if (options.formData) body = options.formData;
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body,
    signal: options.signal,
  }, options.timeoutMs);
  if (!options.anonymous) ensureCurrentSession(generation);
  if (response.status === 401 && options.retryAfterRefresh !== false && !options.anonymous && path !== '/refresh') {
    const refreshed = tokenVersion !== sessionVersion || await refreshTokens();
    ensureCurrentSession(generation);
    if (refreshed) return request<T>(path, { ...options, retryAfterRefresh: false });
    await clearSession();
  }
  return parseResponse<T>(response);
}

function normalizeProfile<T extends PublicProfile>(profile: T): T {
  return { ...profile, avatarUrl: profile.avatarUrl ? resolveMediaUrl(profile.avatarUrl, API_BASE_URL) : null };
}

function normalizePageCard(page: PageCard): PageCard {
  return { ...page, cover: page.cover ? resolveMediaUrl(page.cover, API_BASE_URL) : null };
}

function normalizeDiscoveryCard(page: DiscoveryPageCard): DiscoveryPageCard {
  return { ...page, coverImageUrl: page.coverImageUrl ? resolveMediaUrl(page.coverImageUrl, API_BASE_URL) : null };
}

function normalizePageDetail(detail: PageDetail): PageDetail {
  return { ...detail, page: { ...detail.page, coverUrl: detail.page.coverUrl ? resolveMediaUrl(detail.page.coverUrl, API_BASE_URL) : null } };
}

async function loadPlaylist(playlistId: string): Promise<PlaylistDetail> {
  const { playlist } = await request<{ playlist: { id: string; name: string; voiceIds: string[] } | null }>(`/playlists/${playlistId}`);
  if (!playlist) throw new ApiError(404, { detail: 'فهرست شنیدنی پیدا نشد.' });
  return { id: playlist.id, name: playlist.name, voices: playlist.voiceIds };
}

async function loadSavedPages(path: string, query?: string): Promise<PageCard[]> {
  // Engagement returns page references, not Content's display cards. Resolve
  // exactly those IDs so saved items outside the first discovery page still work.
  const { items } = await request<{ items: { pageId: string }[] }>(path);
  const cards = await Promise.all(items.map(async ({ pageId }): Promise<PageCard> => {
    try {
      const { page } = await request<PageDetail>(`/pages/${pageId}`);
      return normalizePageCard({ id: page.id, title: page.title, cover: page.coverUrl, subscriberCount: page.subscriberCount });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        return { id: pageId, title: 'صفحه در دسترس نیست', cover: null, subscriberCount: 0, unavailable: true };
      }
      throw error;
    }
  }));
  return query ? cards.filter((page) => page.title.includes(query.trim())) : cards;
}

async function appendFile(form: FormData, field: string, file: { uri: string; name: string; type: string }, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  if (Platform.OS === 'web') {
    const response = await fetch(file.uri, { signal });
    if (!response.ok) throw new Error('فایل انتخاب‌شده قابل خواندن نیست. دوباره آن را انتخاب کنید.');
    form.append(field, await response.blob(), file.name);
  } else {
    form.append(field, file as unknown as Blob);
  }
}

export const api = {
  sessionGeneration: () => sessionGeneration,
  health: () => request<{ status?: string }>('/health', { anonymous: true }),

  register: (body: RegisterBody) => request<{ userId: string; username: string; verificationStatus: string }>('/register', { method: 'POST', body, anonymous: true }),
  requestOtp: (body: { email?: string | null; phoneNumber?: string | null; purpose: 'register' | 'login' }) => request<void>('/otp/request', { method: 'POST', body, anonymous: true }),
  confirmOtp: (body: { email?: string | null; phoneNumber?: string | null; code: string; purpose: 'register' | 'login' }) => request<AuthTokens>('/otp/confirm', { method: 'POST', body, anonymous: true }),
  login: (body: { email?: string | null; phoneNumber?: string | null; password: string }) => request<AuthTokens>('/login', { method: 'POST', body, anonymous: true }),
  refresh: async () => {
    if (!refreshToken) throw new ApiError(401, { detail: 'ورود شما منقضی شده است.' });
    const generation = sessionGeneration;
    const ok = await refreshTokens();
    ensureCurrentSession(generation);
    if (!ok) {
      await clearSession();
      throw new ApiError(401, { detail: 'برای ادامه دوباره وارد شوید.' });
    }
  },
  logout: async () => {
    const generation = sessionGeneration;
    try {
      // Refresh first so logout revokes the current (possibly rotated) token.
      if (refreshToken && expiryIsNear() && !await refreshTokens()) return;
      ensureCurrentSession(generation);
      if (refreshToken) await request<void>('/logout', { method: 'POST', body: { refreshToken }, retryAfterRefresh: false });
    } finally { if (generation === sessionGeneration) await clearSession(); }
  },
  me: () => request<UserProfile>('/users/me').then(normalizeProfile),
  updateMe: (body: { username: string; displayName: string; avatarUrl?: string | null; bio?: string | null }) => request<UserProfile>('/users/me', { method: 'PATCH', body }).then(normalizeProfile),
  changePassword: (body: { currentPassword?: string | null; newPassword: string }) => request<void>('/users/me/password', { method: 'POST', body }),

  listeningStats: () => request<UserListeningStats>('/users/me/stats'),
  badges: () => request<UserBadge[]>('/users/me/badges'),
  weeklyGoal: () => request<WeeklyListeningGoal>('/users/me/weekly-goal'),
  publicProfile: (username: string) => request<PublicProfile>(`/users/${encodeURIComponent(username)}`).then(normalizeProfile),

  listPages: (query?: string, sort?: string, publicationYear?: number, limit = 20, offset = 0) =>
    request<PageCard[]>(`/pages${toQuery({ query, sort, publicationYear, limit, offset })}`).then((pages) => pages.map(normalizePageCard)),
  getHomeFeed: (limit = 12, offset = 0) => request<HomeFeed>(`/home/feed${toQuery({ limit, offset })}`).then((feed) => ({ ...feed, sections: feed.sections.map((section) => ({ ...section, items: section.items.map(normalizeDiscoveryCard) })) })),
  listCategories: (limit = 50, offset = 0) => request<CatalogCategory[]>(`/categories${toQuery({ limit, offset })}`),
  listCategoryPages: (categoryId: string, limit = 12, offset = 0) => request<DiscoveryPageCard[]>(`/categories/${encodeURIComponent(categoryId)}/pages${toQuery({ limit, offset })}`).then((pages) => pages.map(normalizeDiscoveryCard)),
  getPage: (pageId: string) => request<PageDetail>(`/pages/${pageId}`).then(normalizePageDetail),
  followPage: (pageId: string) => request<void>(`/pages/${pageId}/follow`, { method: 'POST' }),
  unfollowPage: (pageId: string) => request<void>(`/pages/${pageId}/follow`, { method: 'DELETE' }),
  createPage: (body: PageMetadata) => request<CreatorPage>('/pages', { method: 'POST', body }),
  updatePage: (pageId: string, body: PageMetadata) => request<CreatorPage>(`/pages/${pageId}`, { method: 'PUT', body }),
  publishPage: (pageId: string) => request<CreatorPage>(`/pages/${pageId}/publish`, { method: 'POST' }),
  archivePage: (pageId: string) => request<CreatorPage>(`/pages/${pageId}/archive`, { method: 'POST' }),
  reorderPageVoices: (pageId: string, voiceIds: string[]) => request<unknown>(`/pages/${pageId}/voices/order`, { method: 'PUT', body: { voiceIds } }),
  addVoiceToPage: (pageId: string, voiceId: string) => request<unknown>(`/pages/${pageId}/voices/${voiceId}`, { method: 'POST' }),
  uploadVoice: async (pageId: string, title: string, file: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    form.append('title', title);
    await appendFile(form, 'file', file);
    return request<UploadedVoice>(`/pages/${pageId}/voices`, { method: 'POST', formData: form, timeoutMs: 120_000 });
  },
  updateVoiceTitle: (voiceId: string, title: string) => request<unknown>(`/voices/${voiceId}`, { method: 'PUT', body: { title } }),
  registerWaveform: (body: { targetType: 'Page' | 'Voice'; targetId: string }) => request<RegisteredWaveform>('/waveforms', { method: 'POST', body }),
  revokeWaveform: (waveformId: string) => request<unknown>(`/waveforms/${waveformId}/revoke`, { method: 'POST' }),

  scan: async (scanId: string, file: { uri: string; name: string; type: string }, signal?: AbortSignal) => {
    const form = new FormData();
    form.append('scanId', scanId);
    await appendFile(form, 'image', file, signal);
    return request<ScanResult>('/scans', { method: 'POST', formData: form, signal }).then((result) => ({ ...result, voice: { ...result.voice, audioUrl: resolveMediaUrl(result.voice.audioUrl, API_BASE_URL) } }));
  },
  startPlayback: (voiceId: string) => request<Playback>(`/voices/${voiceId}/playback`, { method: 'POST' }).then((playback) => ({ ...playback, audioUrl: resolveMediaUrl(playback.audioUrl, API_BASE_URL) })),
  reportProgress: (voiceId: string, body: { playSessionId: string; positionSeconds: number; completed: boolean; isSeek: boolean }) => request<void>(`/voices/${voiceId}/progress`, { method: 'POST', body }),

  getStoreProduct: async (pageId: string) => {
    const { product } = await request<{ product: { pageId: string; title: string; available: boolean } | null }>(`/store/products/${pageId}`);
    if (!product) throw new ApiError(404, { detail: 'محصولی برای این صفحه پیدا نشد.' });
    return product;
  },
  async isFavorite(pageId: string) {
    // فقط شناسه‌ها لازم‌اند. حتی برای پسندهای قدیمی نیازی به واکشی تک‌تک صفحه‌ها نیست.
    for (let offset = 0; ; offset += 50) {
      const { items } = await request<{ items: { pageId: string }[] }>('/favorites' + toQuery({ limit: 50, offset }));
      if (items.some(item => item.pageId === pageId)) return true;
      if (items.length < 50) return false;
    }
  },
  listFollowing: (query?: string, limit = 20, offset = 0) => loadSavedPages(`/library/following${toQuery({ limit, offset })}`, query),
  listFavorites: (query?: string, limit = 20, offset = 0) => loadSavedPages(`/favorites${toQuery({ limit, offset })}`, query),
  addFavorite: (pageId: string) => request<void>('/favorites', { method: 'POST', body: { pageId } }),
  removeFavorite: (pageId: string) => request<void>(`/favorites/${pageId}`, { method: 'DELETE' }),
  listVoiceLikes: async (voiceIds: readonly string[]) => {
    const ids = [...new Set(voiceIds)];
    const chunks: string[][] = [];
    for (let offset = 0; offset < ids.length; offset += 50) chunks.push(ids.slice(offset, offset + 50));
    const results = await Promise.all(chunks.map(chunk => request<{ items: VoiceLike[] }>('/voice-likes' + toQuery({ voiceIds: chunk.join(',') }))));
    return results.flatMap(result => result.items);
  },
  likeVoice: (voiceId: string) => request<void>('/voices/' + encodeURIComponent(voiceId) + '/like', { method: 'POST' }),
  unlikeVoice: (voiceId: string) => request<void>('/voices/' + encodeURIComponent(voiceId) + '/like', { method: 'DELETE' }),
  listPlaylists: async (query?: string, limit = 20, offset = 0) => {
    const { items } = await request<{ items: PlaylistSummary[] }>(`/playlists${toQuery({ limit, offset })}`);
    return query ? items.filter((item) => item.name.includes(query.trim())) : items;
  },
  createPlaylist: (name: string, voiceIds: string[] = []) => request<{ playlistId: string }>('/playlists', { method: 'POST', body: { name, voiceIds } }),
  getPlaylist: loadPlaylist,
  renamePlaylist: async (playlistId: string, name: string) => {
    await request<void>(`/playlists/${playlistId}`, { method: 'PUT', body: { name } });
    return loadPlaylist(playlistId);
  },
  replacePlaylistVoices: (playlistId: string, voiceIds: string[]) => request<void>(`/playlists/${playlistId}/voices`, { method: 'PUT', body: { voiceIds } }),
  deletePlaylist: (playlistId: string) => request<void>(`/playlists/${playlistId}`, { method: 'DELETE' }),
  listDownloads: (status?: 'Pending' | 'Completed', limit = 20, offset = 0) => request<{ items: DownloadItem[] }>(`/downloads${toQuery({ status, limit, offset })}`).then((result) => result.items),
  requestDownload: (voiceId: string) => request<{ download: DownloadItem }>('/downloads', { method: 'POST', body: { voiceId } }).then((result) => result.download),
  completeDownload: (voiceId: string) => request<{ download: DownloadItem }>(`/downloads/${voiceId}/complete`, { method: 'POST' }).then((result) => result.download),
};

export function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldMessages = error.problem.errors ? Object.values(error.problem.errors).flat().join(' · ') : '';
    const detail = fieldMessages || error.message;
    if (/[آ-ی]/.test(detail)) return detail;
    switch (error.problem.detail) {
      case 'User was not found.': return 'کاربری با این نام پیدا نشد.';
      case 'No waveform matched.': return 'موج صوتی شناسایی نشد. از کارت در نور کافی و از روبه‌رو عکس بگیرید.';
      case 'The page is locked.': return 'برای شنیدن این صفحه، موج روی کارت صوتی را اسکن کنید.';
      case 'The page has no voice.': return 'هنوز قسمتی برای این کارت منتشر نشده است.';
      case 'Archived pages are hidden from new scans.': return 'صفحهٔ این کارت بایگانی شده است و دیگر با اسکن باز نمی‌شود.';
      case 'The playlist link is not valid.': return 'نشانی پخش معتبر نیست. قسمت را دوباره باز کنید.';
    }
    switch (error.status) {
      case 401: return 'نشست شما پایان یافته است. دوباره وارد شوید.';
      case 403: return 'به این بخش دسترسی ندارید.';
      case 404: return 'محتوای درخواستی پیدا نشد.';
      case 409: return 'اطلاعات تغییر کرده است. صفحه را تازه کنید و دوباره تلاش کنید.';
      case 429: return 'درخواست‌ها زیاد شده‌اند. کمی بعد دوباره تلاش کنید.';
      case 502:
      case 503:
      case 504: return 'سرویس موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.';
      default: return error.status >= 500 ? 'دریافت اطلاعات از سرور ممکن نشد. دوباره تلاش کنید.' : 'درخواست انجام نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.';
    }
  }
  return error instanceof Error && /[آ-ی]/.test(error.message) ? error.message : 'ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.';
}

export function expiryIsNear(): boolean {
  return !expiresAt || !Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) < Date.now() + 60_000;
}

export function makeClientId(): string { return `sn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; }
