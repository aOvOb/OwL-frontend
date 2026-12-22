// Backend API (same origin, login cookie is HttpOnly so it is never touched here).

export type Song = {
  id: string;
  title?: string;
  artist?: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  coverArt?: string;
  duration?: number;
  track?: number;
  year?: number;
};

export type Album = {
  id: string;
  name?: string;
  artist?: string;
  artistId?: string;
  coverArt?: string;
  songCount?: number;
  duration?: number;
  year?: number;
  song?: Song[];
  /** Made on the device from saved songs (the server could not be reached) */
  offline?: boolean;
};

export type Playlist = {
  id: string;
  name?: string;
  comment?: string;
  owner?: string;
  songCount?: number;
  duration?: number;
  coverArt?: string;
  entry?: Song[];
};

export type Artist = { id: string; name?: string; albumCount?: number; coverArt?: string; album?: Album[]; offline?: boolean };

export type Home = { charts: Playlist[]; playlists: Playlist[]; recentAlbums: Album[] };

export type SearchResult = { artist: Artist[]; album: Album[]; song: Song[] };

/** A YouTube Music song (search result or chart entry). songId is set when it is already in the library. */
export type YtSong = {
  videoId: string | null;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
  thumbnail?: string | null;
  songId?: string | null;
  /** YouTube Music play count (search results only). */
  plays?: number | null;
  downloading?: boolean;
  /** The server's download queue state: queued, sent, retrying, failed, done (charts only). */
  dl?: string | null;
  rank?: number;
  ytTitle?: string | null;
  ytArtist?: string | null;
};

/** Lyrics saved with the song. Synced lines have a start time in seconds. */
/** A song file on the server, as the admin song manager lists it. */
export type AdminStatus = {
  /** Written by the server once a minute (ops/owl-status); null when missing. Times in epoch seconds. */
  host: {
    t: number;
    uptime_s: number;
    load: number[];
    cpus: number;
    memory: { total: number; available: number };
    disk: { total: number; used: number; free: number };
    containers: { name: string; state: string; status: string; image: string }[];
    backup: { last: number | null; size: number | null; result: string | null };
    cost: { checked: string | null; month_cost: number | null; threshold: number | null; error: string | null } | null;
  } | null;
  downloads: Pick<DownloadQueue, "counts" | "pausedUntil" | "pausedManually" | "tunnel"> | null;
  backend: { version: string; build: string };
};

export type StatusHistory = {
  from: number;
  to: number;
  /** Seconds per point. */
  step: number;
  /** cpu: busy % (average over the step), mem: bytes used. */
  points: { t: number; cpu: number | null; cpuMax: number | null; mem: number | null }[];
};

export type ActivityEvent = {
  t: number;
  user: string;
  type: "login" | "active" | "play" | "download" | string;
  songId?: string | null;
  title?: string | null;
  artist?: string | null;
  count?: number | null;
};

export type UserActivity = {
  username: string;
  lastSeen: number | null;
  lastLogin: number | null;
  nowPlaying: ActivityEvent | null;
  plays: number;
  downloads: number;
  activeDays: number;
  daily: number[];
  topArtists: { name: string; count: number }[];
  recent: ActivityEvent[];
};

export type ActivitySummary = { days: number; from: number; users: UserActivity[] };

export type AdminSong = {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
  size?: number | null;
  added?: string | null;
  path: string;
  inPlaylist: boolean;
  coverArt: string;
};

export type Lyrics ={ synced: boolean; lines: { t: number | null; text: string }[] };

/** One song in the server's download queue. */
export type QueuedSong = {
  videoId: string;
  title: string;
  artist: string;
  album?: string | null;
  thumbnail?: string | null;
  source: "manual" | "playlist" | "chart" | "album";
  status: "queued" | "sent" | "retrying" | "failed" | "done";
  attempts: number;
  reason?: "bot" | "region" | "gone" | "other" | null;
  reasonText?: string | null;
  next_try?: number | null;
};

export type DownloadQueue = {
  pausedUntil: number | null;
  pausedManually: boolean;
  tunnel: boolean;
  ratePerHour: number;
  sentLastHour: number;
  counts: Partial<Record<QueuedSong["status"], number>>;
  active: QueuedSong[];
  queued: QueuedSong[];
  retrying: QueuedSong[];
  failed: QueuedSong[];
};

/** Albums and artists this account saved to its library. */
export type SavedItem = { id: string; name: string; artist?: string | null; coverArt?: string | null; year?: number | null; addedAt: number };
export type SavedLibrary = { albums: SavedItem[]; artists: SavedItem[] };

/** Per-account settings. */
export type Prefs = { chartOrder: string[] };

/** As of when a chart counts: date "YYYY-MM-DD", optional "HH:MM", and the period (실시간/일간/주간). */
export type ChartBasis = { date: string; time?: string | null; period: string };

export type Chart = { key: string; name: string; updated?: number | null; basis?: ChartBasis | null; total: number; have: number; entries: YtSong[] };

/** "2026년 11월 22일 22시 기준, 실시간" */
export const formatBasis = (b?: ChartBasis | null) => {
  if (!b?.date) return "";
  const [y, m, d] = b.date.split("-").map(Number);
  const hour = b.time ? ` ${Number(b.time.split(":")[0])}시` : "";
  return `${y}년 ${m}월 ${d}일${hour} 기준, ${b.period}`;
};

/** What gets stored in an OwL playlist. title/artist are YouTube Music's names (= the file's tags). */
export type ItemInput = {
  videoId?: string | null;
  songId?: string | null;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
  thumbnail?: string | null;
};

/** A playlist import (Apple Music or YouTube Music link): each song and the YouTube Music song found for it. */
export type ImportMatch = ItemInput & { videoId: string; standin?: string | null };
export type ImportJob = {
  id: string;
  source: "apple" | "youtube";
  name: string;
  artwork?: string | null;
  status: "running" | "done";
  done: number;
  error?: string | null;
  items: { title: string; artist: string; album?: string | null; duration?: number | null; match: ImportMatch | null }[];
};

export type PlaylistSummary = { id: string; name: string; count: number; cover: boolean; updatedAt: number; thumbnails: string[] };
export type PlaylistItemView = ItemInput & { index: number; downloading: boolean; addedAt: number };
export type MyPlaylist = { id: string; name: string; cover: boolean; updatedAt: number; items: PlaylistItemView[] };

export type Job = {
  id: string;
  url: string;
  status: string;
  progress?: number;
  created_at?: string;
  content_info?: { title?: string; artist?: string; thumbnail_url?: string } | null;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (res.status === 401 && path !== "/auth/login") {
    window.dispatchEvent(new Event("owl:unauthorized"));
  }
  if (!res.ok) {
    let message = "요청에 실패했습니다";
    try {
      message = (await res.json()).error ?? message;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const enc = encodeURIComponent;

export const api = {
  /** admin: a server admin account (may clear whole download lists). */
  me: () => request<{ username: string; admin?: boolean }>("/me"),
  login: (username: string, password: string) =>
    request<{ username: string }>("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  home: () => request<Home>("/home"),
  playlists: () => request<Playlist[]>("/playlists"),
  playlist: (id: string) => request<Playlist>(`/playlists/${enc(id)}`),
  albums: (type = "newest", size = 60, offset = 0) => request<Album[]>(`/albums?type=${type}&size=${size}&offset=${offset}`),
  album: (id: string) => request<Album>(`/albums/${enc(id)}`),
  artists: () => request<Artist[]>("/artists"),
  artist: (id: string) => request<Artist>(`/artists/${enc(id)}`),
  search: (q: string) => request<SearchResult>(`/search?q=${enc(q)}`),
  // The album's songs on YouTube Music, downloaded or not (empty tracks when no album matches)
  ytAlbum: (artist: string, album: string) =>
    request<import("./album").YtAlbum>(`/yt/album?artist=${enc(artist)}&album=${enc(album)}`),
  song: (id: string) => request<Song | null>(`/songs/${enc(id)}`),
  randomSongs: (size = 50) => request<Song[]>(`/songs/random?size=${size}`),
  recentSongs: (size = 50) => request<Song[]>(`/songs/recent?size=${size}`),
  /** top=N: only the first N songs per chart (home, chart list); total/have always cover the whole chart. */
  charts: (key?: string, top?: number) =>
    request<Chart[]>(`/charts?${new URLSearchParams({ ...(key ? { key } : {}), ...(top ? { top: String(top) } : {}) })}`),
  // Phrases for the search box while typing (YouTube's, non-music ones left out)
  ytSuggest: (q: string) => request<string[]>(`/yt/suggest?q=${enc(q)}`),
  ytSearch: (q: string, page = 0) => request<YtSong[]>(`/yt/search?q=${enc(q)}${page ? `&page=${page}` : ""}`),
  /** Queues one song on the server (title/artist let the queue recognize it once downloaded). */
  download: (item: ItemInput) =>
    request<{ queued: number }>("/yt/download", {
      method: "POST",
      body: JSON.stringify({ videoId: item.videoId, title: item.title, artist: item.artist, album: item.album, thumbnail: item.thumbnail }),
    }),
  downloadUrl: (url: string) => request<{ id: string }>("/yt/download", { method: "POST", body: JSON.stringify({ url }) }),
  downloadMany: (items: ItemInput[]) =>
    request<{ queued: number }>("/yt/download/bulk", {
      method: "POST",
      body: JSON.stringify({ items: items.map((i) => ({ videoId: i.videoId, title: i.title, artist: i.artist, album: i.album, thumbnail: i.thumbnail })) }),
    }),
  jobs: () => request<{ jobs: Job[] }>("/yt/jobs"),

  /** Backend version: semver and the deployed commit. */
  serverVersion: () => request<{ version: string; build: string }>("/version"),
  lyrics: (songId: string) => request<Lyrics>(`/lyrics/${enc(songId)}`),
  downloads: () => request<DownloadQueue>("/downloads"),
  retryDownloads: (videoIds?: string[]) =>
    request<{ count: number }>("/downloads/retry", { method: "POST", body: JSON.stringify({ videoIds: videoIds ?? null }) }),
  dropDownloads: (videoIds: string[]) =>
    request<{ count: number }>("/downloads/drop", { method: "POST", body: JSON.stringify({ videoIds }) }),
  // Song management (admins only; the server checks).
  adminStatus: () => request<AdminStatus>("/admin/status"),
  adminStatusHistory: (hours: number) => request<StatusHistory>(`/admin/status/history?hours=${hours}`),
  adminActivity: (days: number) => request<ActivitySummary>(`/admin/activity?days=${days}`),
  adminSongs: (q: string, offset = 0) =>
    request<{ total: number; songs: AdminSong[] }>(`/admin/songs?${new URLSearchParams({ q, offset: String(offset) })}`),
  adminEditSong: (id: string, tags: { title?: string; artist?: string; album?: string }) =>
    request<{ id: string; changed: Record<string, string> }>(`/admin/songs/${enc(id)}`, { method: "PATCH", body: JSON.stringify(tags) }),
  adminDeleteSong: (id: string, force = false) =>
    request<{ id: string; deleted: boolean; inPlaylist?: boolean }>(`/admin/songs/${enc(id)}?force=${force}`, { method: "DELETE" }),
  myLibrary: () => request<SavedLibrary>("/my/library"),
  saveAlbum: (a: Album) =>
    request<SavedLibrary>(`/my/library/albums/${enc(a.id)}`, {
      method: "PUT",
      body: JSON.stringify({ name: a.name ?? "", artist: a.artist ?? null, coverArt: a.coverArt ?? a.id, year: a.year ?? null }),
    }),
  unsaveAlbum: (id: string) => request<SavedLibrary>(`/my/library/albums/${enc(id)}`, { method: "DELETE" }),
  saveArtist: (a: Artist) =>
    request<SavedLibrary>(`/my/library/artists/${enc(a.id)}`, {
      method: "PUT",
      body: JSON.stringify({ name: a.name ?? "", coverArt: a.coverArt ?? a.id }),
    }),
  unsaveArtist: (id: string) => request<SavedLibrary>(`/my/library/artists/${enc(id)}`, { method: "DELETE" }),
  prefs: () => request<Prefs>("/my/prefs"),
  savePrefs: (p: Prefs) => request<Prefs>("/my/prefs", { method: "PUT", body: JSON.stringify(p) }),

  importStart: (url: string) => request<ImportJob>("/import", { method: "POST", body: JSON.stringify({ url }) }),
  importJob: (id: string) => request<ImportJob>(`/import/${enc(id)}`),
  myPlaylists: () => request<PlaylistSummary[]>("/my/playlists"),
  myPlaylist: (id: string) => request<MyPlaylist>(`/my/playlists/${enc(id)}`),
  createPlaylist: (name: string, items: ItemInput[] = []) =>
    request<MyPlaylist>("/my/playlists", { method: "POST", body: JSON.stringify({ name, items }) }),
  renamePlaylist: (id: string, name: string) =>
    request<MyPlaylist>(`/my/playlists/${enc(id)}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  deletePlaylist: (id: string) => request<void>(`/my/playlists/${enc(id)}`, { method: "DELETE" }),
  addToPlaylist: (id: string, items: ItemInput[]) =>
    request<MyPlaylist>(`/my/playlists/${enc(id)}/items`, { method: "POST", body: JSON.stringify({ items }) }),
  removeFromPlaylist: (id: string, index: number) =>
    request<MyPlaylist>(`/my/playlists/${enc(id)}/items/${index}`, { method: "DELETE" }),
  setPlaylistCover: (id: string, jpeg: Blob) =>
    request<MyPlaylist>(`/my/playlists/${enc(id)}/cover`, { method: "PUT", body: jpeg, headers: { "Content-Type": "image/jpeg" } }),
  removePlaylistCover: (id: string) => request<MyPlaylist>(`/my/playlists/${enc(id)}/cover`, { method: "DELETE" }),
};

export const playlistCoverUrl = (p: { id: string; cover: boolean; updatedAt: number }) =>
  p.cover ? `/api/my/playlists/${enc(p.id)}/cover?v=${p.updatedAt}` : undefined;

/** Chart or search entry -> playlist item (uses YouTube Music's own names when the chart had its own). */
export const ytToItem = (s: YtSong & { ytTitle?: string | null; ytArtist?: string | null }): ItemInput => ({
  videoId: s.videoId,
  songId: s.songId ?? null,
  title: s.ytTitle || s.title,
  artist: s.ytArtist || s.artist,
  album: s.album ?? null,
  duration: s.duration ?? null,
  thumbnail: s.thumbnail ?? null,
});

export const songToItem = (s: Song): ItemInput => ({
  songId: s.id,
  title: s.title ?? "",
  artist: s.artist ?? "",
  album: s.album ?? null,
  duration: s.duration ?? null,
});

export const itemToSong = (i: PlaylistItemView): Song | null =>
  i.songId ? { id: i.songId, title: i.title, artist: i.artist, album: i.album ?? undefined, coverArt: i.songId, duration: i.duration ?? undefined } : null;

/**
 * Shrinks a picked photo in the browser before upload: centered square, at most 1000px,
 * JPEG re-compressed until it is under ~1MB. The server checks and re-encodes it again.
 */
export async function prepareCover(file: File, crop?: { x: number; y: number; side: number }): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ApiError(400, "사진을 읽을 수 없어요");
  });
  // The square picked in the cropper, or the middle of the photo.
  const side = Math.round(Math.min(crop?.side ?? Infinity, bitmap.width, bitmap.height));
  const sx = crop ? Math.min(Math.round(crop.x), bitmap.width - side) : (bitmap.width - side) / 2;
  const sy = crop ? Math.min(Math.round(crop.y), bitmap.height - side) : (bitmap.height - side) / 2;
  const size = Math.min(side, 1000);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= 1024 * 1024) return blob;
  }
  throw new ApiError(400, "사진을 줄이지 못했어요");
}

export const streamUrl = (id: string) => `/api/stream/${enc(id)}`;
export const coverUrl = (id?: string | null, size = 300) => (id ? `/api/cover/${enc(id)}?size=${size}` : undefined);

/** Turns a chart/search entry that is in the library into a playable Song. */
export const ytToSong = (s: YtSong): Song | null =>
  s.songId
    ? { id: s.songId, title: s.title, artist: s.artist, album: s.album ?? undefined, coverArt: s.songId, duration: s.duration ?? undefined }
    : null;

export const formatTime = (sec?: number | null) => {
  if (sec == null || !isFinite(sec)) return "";
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
