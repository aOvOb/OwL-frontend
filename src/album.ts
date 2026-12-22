import type { Song, YtSong } from "./api";

/** One YouTube Music track of an album (GET /yt/album). index is its place on the album. */
export type YtTrack = YtSong & { index: number };
export type YtAlbum = { browseId?: string; title?: string; year?: string | null; tracks: YtTrack[] };

/** One row of the album page: a library song, or a song of the album that is not downloaded yet. */
export type AlbumRow = { kind: "song"; song: Song; number: number } | { kind: "yt"; item: YtTrack; number: number };

/**
 * Titles compared without spaces, punctuation and case, but with what is in brackets:
 * "Forest and Me [Sped Up]" is a different song from "Forest and Me".
 */
const titleKey = (s?: string | null) =>
  (s ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * The whole album in YouTube Music's order: a track becomes the library song downloaded from it
 * (songId), or else the library song of this album with the same title; the rest stay "not downloaded".
 * Library songs that match no track (another edition, renamed tags) follow at the end, so none is lost.
 * Without tracks (no album found) the library songs are shown as before.
 */
export function mergeAlbum(songs: Song[], tracks: YtTrack[]): AlbumRow[] {
  if (!tracks.length) return songs.map((s, i) => ({ kind: "song", song: s, number: s.track ?? i + 1 }));
  const used = new Set<string>();
  const rows: AlbumRow[] = tracks.map((t) => {
    const local =
      songs.find((s) => !used.has(s.id) && t.songId && s.id === t.songId) ??
      songs.find((s) => !used.has(s.id) && titleKey(s.title) === titleKey(t.title));
    if (local) {
      used.add(local.id);
      return { kind: "song", song: local, number: t.index };
    }
    return { kind: "yt", item: t, number: t.index };
  });
  const rest = songs.filter((s) => !used.has(s.id));
  return [...rows, ...rest.map((s, i): AlbumRow => ({ kind: "song", song: s, number: tracks.length + i + 1 }))];
}
