// Library artists for the search screen: an artist named in the query (with their other names, so
// "Yerin Baek" finds 백예린), and all of their albums and songs.
import { api, type Artist, type Song } from "./api";
import { otherNames, refreshAliases } from "./filter";

/** Compared without case, spaces, punctuation and symbols. */
export const loose = (s?: string | null) => (s ?? "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");

export type CatalogArtist = { id: string; name: string; coverArt?: string; names: string[] };

let catalog: Promise<CatalogArtist[]> | null = null;

/** Library artists with their other names (learned in ./filter), loaded once per app start. */
export const artistCatalog = () =>
  (catalog ??= Promise.all([api.artists(), refreshAliases().catch(() => false)])
    .then(([as]) =>
      as.map((a) => ({
        id: a.id,
        name: a.name ?? "",
        coverArt: a.coverArt,
        names: [a.name ?? "", ...otherNames(a.name ?? "")].map(loose).filter(Boolean),
      })),
    )
    .catch(() => ((catalog = null), [])));

/** Artists the query names, whole or at its start or end ("백예린", "백예린 square", "square 백예린"), and the other words. */
export async function namedArtists(q: string): Promise<{ ids: string[]; extra: string }> {
  const words = q.trim().split(/\s+/);
  const cat = await artistCatalog();
  for (let k = words.length; k >= 1; k--) {
    for (const [name, extra] of [
      [words.slice(0, k).join(" "), words.slice(k).join(" ")],
      [words.slice(words.length - k).join(" "), words.slice(0, words.length - k).join(" ")],
    ]) {
      const ln = loose(name);
      const ids = cat.filter((a) => a.names.includes(ln)).map((a) => a.id);
      if (ids.length) return { ids, extra };
    }
  }
  return { ids: [], extra: "" };
}

const MAX_ALBUMS = 60;

/** Every song of these artists' albums (at most 60 albums, read a few at a time). */
export async function songsOfArtists(artists: Artist[]): Promise<Song[]> {
  const albums = [...new Set(artists.flatMap((a) => (a.album ?? []).map((al) => al.id)))].slice(0, MAX_ALBUMS);
  const out: Song[] = [];
  for (let i = 0; i < albums.length; i += 6) {
    const got = await Promise.all(albums.slice(i, i + 6).map((id) => api.album(id).catch(() => null)));
    for (const al of got) out.push(...(al?.song ?? []));
  }
  return out;
}
