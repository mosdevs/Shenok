export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
};

export type UserProfile = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  email: string | null;
  phoneNumber: string | null;
  roles: string[];
  verificationStatus: string;
};

export type PublicProfile = Pick<UserProfile, 'username' | 'displayName' | 'avatarUrl' | 'bio'>;
export type PageMetadata = { title: string; description?: string | null; coverImageUrl?: string | null };
export type CreatorPage = PageMetadata & { pageId: string; status: 'Draft' | 'Published' | 'Archived' };
export type UploadedVoice = { pageId: string; voiceId: string; title: string; packagingStatus: string };
export type RegisteredWaveform = {
  waveformId: string; targetType: 'Page' | 'Voice'; targetId: string;
  layoutVersion: number; code: number; bars: number[];
};

export type PageCard = {
  id: string;
  title: string;
  cover: string | null;
  subscriberCount: number;
  unavailable?: boolean;
};

// Discovery endpoints return Content's pageId/coverImageUrl fields. Keep this
// separate from the older /pages card contract (id/cover).
export type DiscoveryPageCard = {
  pageId: string;
  title: string;
  coverImageUrl: string | null;
  subscriberCount: number;
  categoryId: string | null;
  categoryName: string | null;
};
export type CatalogCategory = { id: string; name: string; pageCount: number };
export type HomeFeedSection = {
  key: 'latest' | 'popular' | 'trending' | 'editorsPicks' | 'recommendations';
  ranking: string;
  items: DiscoveryPageCard[];
  limit: number;
  offset: number;
  personalized: boolean;
  fallbackReason: string | null;
};
export type HomeFeed = { sections: HomeFeedSection[] };

export type PageVoice = {
  id: string;
  title: string;
  duration: number | null;
  isCompleted: boolean;
  positionSeconds: number;
};

export type PageDetail = {
  page: { id: string; title: string; coverUrl: string | null; subscriberCount: number };
  isFollowing: boolean;
  voices: PageVoice[];
};

export type Playback = {
  audioUrl: string;
  duration: number | null;
  expiresUnixSeconds: number;
  notice?: string;
  storePath?: string;
};

export type ScanResult = {
  voice: { id: string; title: string; audioUrl: string; duration: number | null };
  page: { id: string; title: string };
  promptFollow: boolean;
  resumePositionSeconds: number;
};

export type Favorite = { pageId: string; createdAt: string };
export type VoiceLike = { voiceId: string; createdAt: string };
export type PlaylistSummary = { id: string; name: string; voiceCount: number };
export type PlaylistVoice = { id: string; title: string };
// The Gateway returns playlist voices as a list of voice id strings (not voice
// objects with titles). Keep the client type honest to that contract.
export type PlaylistDetail = { id: string; name: string; voices: string[] };
export type DownloadItem = {
  voiceId: string;
  title: string | null;
  status: 'Pending' | 'Completed' | string;
  requestedAt: string;
  completedAt: string | null;
};

export type RegisterBody = {
  username: string;
  displayName: string;
  email?: string | null;
  phoneNumber?: string | null;
  password?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
};

export type ApiProblem = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
};

export type UserListeningStats = {
  totalPlays: number;
  totalListeningSeconds: number;
  completedVoices: number;
  lastPlayedAt: string | null;
};

export type UserBadge = {
  badgeId: string;
  name: string;
  description: string;
  isEarned: boolean;
  progress: number;
  target: number;
  earnedAt: string | null;
};

export type WeeklyListeningGoal = {
  weekStart: string;
  targetSeconds: number;
  listenedSeconds: number;
  isMet: boolean;
};
