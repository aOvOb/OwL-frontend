// Search box suggestions while typing, and recent searches when the box is empty.
// Library first (artists with their other names, then albums and songs), then YouTube's phrases.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api, type Album, type Song } from "./api";
import { artistCatalog, loose, type CatalogArtist } from "./artists";
import { Cover } from "./components";
import { IconClose, IconSearch } from "./icons";
import { usePlayer } from "./player";

// ---------- recent searches (this device only) ----------

const RECENT_KEY = "owl.recentSearches";
const RECENT_MAX = 10;

export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    // private mode or full storage: recent searches are a nicety
  }
}

export const addRecent = (q: string) => {
  const t = q.trim();
  if (t) writeRecent([t, ...recentSearches().filter((x) => loose(x) !== loose(t))]);
};
const removeRecent = (q: string) => writeRecent(recentSearches().filter((x) => x !== q));

// ---------- suggestions ----------

type Item =
  | { kind: "artist"; key: string; id: string; name: string; coverArt?: string }
  | { kind: "album"; key: string; album: Album }
  | { kind: "song"; key: string; song: Song }
  | { kind: "phrase"; key: string; text: string };

/** Library artists whose name or other name starts with (then contains) the typed text. */
async function artistMatches(text: string) {
  const t = loose(text);
  if (!t) return [];
  const cat = await artistCatalog();
  const score = (a: CatalogArtist) => (a.names.some((n) => n.startsWith(t)) ? 0 : a.names.some((n) => n.includes(t)) ? 1 : 2);
  return cat
    .map((a) => ({ a, s: score(a) }))
    .filter((x) => x.s < 2)
    .sort((x, y) => x.s - y.s || x.a.name.localeCompare(y.a.name, "ko"))
    .slice(0, 3)
    .map((x) => x.a);
}

function useSuggestions(text: string) {
  const [artists, setArtists] = useState<CatalogArtist[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [phrases, setPhrases] = useState<string[]>([]);
  useEffect(() => {
    const t = text.trim();
    setAlbums([]);
    setSongs([]);
    setPhrases([]);
    if (!t) {
      setArtists([]);
      return;
    }
    let alive = true;
    artistMatches(t).then((a) => alive && setArtists(a));
    // The server is asked once typing pauses.
    const timer = setTimeout(() => {
      api.search(t).then(
        (r) => {
          if (!alive) return;
          setAlbums((r.album ?? []).slice(0, 3));
          setSongs((r.song ?? []).slice(0, 3));
        },
        () => {},
      );
      api.ytSuggest(t).then((r) => alive && setPhrases(r), () => {});
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [text]);

  const items: Item[] = [
    ...artists.map((a): Item => ({ kind: "artist", key: `ar-${a.id}`, id: a.id, name: a.name, coverArt: a.coverArt })),
    ...albums.map((a): Item => ({ kind: "album", key: `al-${a.id}`, album: a })),
    ...songs.map((s): Item => ({ kind: "song", key: `so-${s.id}`, song: s })),
  ];
  // YouTube's phrases, without the ones that only repeat a library name already listed.
  const shown = new Set(
    [...artists.map((a) => a.name), ...albums.map((a) => a.name), ...songs.map((s) => s.title)].map(loose),
  );
  for (const p of phrases) {
    if (!shown.has(loose(p))) items.push({ kind: "phrase", key: `ph-${p}`, text: p });
  }
  return items;
}

/**
 * The panel under the search box. Empty box: recent searches. Typing: suggestions.
 * onSearch runs a search for a phrase; artists and albums open their pages, songs play.
 */
export function SuggestPanel({ text, onSearch }: { text: string; onSearch: (q: string) => void }) {
  const nav = useNavigate();
  const p = usePlayer();
  const items = useSuggestions(text);
  const [recent, setRecent] = useState(recentSearches);

  // onMouseDown keeps the search box focused (the panel would otherwise close before the tap lands).
  const keep = (e: React.MouseEvent) => e.preventDefault();

  if (!text.trim()) {
    if (!recent.length) return null;
    return (
      <div className="suggest">
        <div className="suggest-title">
          최근 검색
          <button
            className="suggest-clear"
            onMouseDown={keep}
            onClick={() => {
              writeRecent([]);
              setRecent([]);
            }}
          >
            모두 지우기
          </button>
        </div>
        {recent.map((r) => (
          <div key={r} className="row suggest-row" onMouseDown={keep} onClick={() => onSearch(r)} role="button">
            <div className="suggest-icon">
              <IconSearch size={18} />
            </div>
            <div className="row-text">
              <div className="row-title">{r}</div>
            </div>
            <button
              className="icon-btn"
              aria-label="이 검색어 지우기"
              onMouseDown={keep}
              onClick={(e) => {
                e.stopPropagation();
                removeRecent(r);
                setRecent(recentSearches());
              }}
            >
              <IconClose size={18} />
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (!items.length) return null;
  return (
    <div className="suggest">
      {items.map((it) => {
        const run = () => {
          if (it.kind === "artist") nav(`/artist/${encodeURIComponent(it.id)}`);
          else if (it.kind === "album") nav(`/album/${encodeURIComponent(it.album.id)}`);
          else if (it.kind === "song") p.playList([it.song], 0);
          else onSearch(it.text);
          (document.activeElement as HTMLElement | null)?.blur();
        };
        return (
          <div key={it.key} className="row suggest-row" onMouseDown={keep} onClick={run} role="button">
            {it.kind === "phrase" ? (
              <div className="suggest-icon">
                <IconSearch size={18} />
              </div>
            ) : (
              <div className="row-cover suggest-cover">
                <Cover
                  id={it.kind === "artist" ? (it.coverArt ?? it.id) : it.kind === "album" ? (it.album.coverArt ?? it.album.id) : (it.song.coverArt ?? it.song.id)}
                  size={120}
                  rounded={it.kind === "artist" ? "full" : "sm"}
                />
              </div>
            )}
            <div className="row-text">
              <div className="row-title">
                {it.kind === "artist" ? it.name : it.kind === "album" ? it.album.name : it.kind === "song" ? it.song.title : it.text}
              </div>
              {it.kind !== "phrase" && (
                <div className="row-sub">
                  {it.kind === "artist" ? "가수" : it.kind === "album" ? `앨범 · ${it.album.artist ?? ""}` : `노래 · ${it.song.artist ?? ""}`}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
