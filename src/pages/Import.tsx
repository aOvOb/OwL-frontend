import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api, type ImportJob, type ItemInput } from "../api";
import { ErrorBox, Page, toast } from "../components";

const CHUNK = 300; // songs per request (the playlist API's limit)

/**
 * Playlist import: paste an Apple Music or YouTube Music playlist link. The server reads its songs and finds
 * each one on YouTube Music; this page shows the progress and what was found, then makes an OwL playlist
 * from the found songs (which starts their downloads). The job id stays in the address, so leaving and
 * coming back (or reloading) keeps the progress.
 */
export function ImportPage() {
  const [params, setParams] = useSearchParams();
  const jobId = params.get("job");
  const [url, setUrl] = useState("");
  const [job, setJob] = useState<ImportJob | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();

  useEffect(() => {
    if (!jobId) return setJob(null);
    let stop = false;
    let timer = 0;
    const poll = async () => {
      try {
        const j = await api.importJob(jobId);
        if (stop) return;
        setJob(j);
        setName((n) => n || j.name);
        if (j.status === "running") timer = window.setTimeout(poll, 2000);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
    };
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [jobId]);

  const start = async () => {
    const link = url.trim();
    if (!link) return;
    setBusy(true);
    setError(null);
    try {
      const j = await api.importStart(link);
      setJob(j);
      setName(j.name);
      setParams({ job: j.id }, { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const found = job?.items.filter((it) => it.match) ?? [];
  const make = async () => {
    if (!job || !found.length) return;
    setBusy(true);
    try {
      const items: ItemInput[] = found.map(({ match: m }) => ({
        videoId: m!.videoId, title: m!.title, artist: m!.artist, album: m!.album, duration: m!.duration, thumbnail: m!.thumbnail,
      }));
      const pl = await api.createPlaylist(name.trim() || job.name, items.slice(0, CHUNK));
      for (let i = CHUNK; i < items.length; i += CHUNK) await api.addToPlaylist(pl.id, items.slice(i, i + CHUNK));
      window.dispatchEvent(new Event("owl:playlists-changed"));
      toast(`${items.length}곡으로 재생목록을 만들었어요. 서버에 없는 곡은 차례로 받아요`);
      nav(`/my/${pl.id}`, { replace: true });
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };

  if (!jobId || !job) {
    return (
      <Page title="재생목록 가져오기" back>
        <div className="imp">
          <p className="imp-help">
            Apple Music이나 YouTube Music 재생목록의 공유 링크를 붙여 넣으세요. 공개된 재생목록만 가져올 수 있어요.
          </p>
          <div className="searchbar imp-url">
            <input
              type="url"
              inputMode="url"
              placeholder="https://music.apple.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && start()}
              autoFocus
            />
          </div>
          <button className="pill big wide" onClick={start} disabled={busy || !url.trim()}>
            {busy ? "불러오는 중..." : "불러오기"}
          </button>
          {error && <ErrorBox message={error} />}
        </div>
      </Page>
    );
  }

  const running = job.status === "running";
  const total = job.items.length;
  return (
    <Page title="재생목록 가져오기" back>
      <div className="imp">
        <div className="imp-head">
          {job.artwork ? <img className="imp-art" src={job.artwork} alt="" /> : <div className="imp-art" />}
          <div className="imp-head-text">
            <input className="imp-name" value={name} onChange={(e) => setName(e.target.value)} aria-label="재생목록 이름" maxLength={100} />
            <div className="row-sub">
              {job.source === "apple" ? "Apple Music" : "YouTube Music"}, {total}곡
            </div>
          </div>
        </div>
        <div className="imp-progress" aria-live="polite">
          <div className="imp-bar">
            <b style={{ width: `${total ? (job.done / total) * 100 : 0}%` }} />
          </div>
          <span>
            {running ? `곡 찾는 중 ${job.done}/${total}` : `${found.length}곡 찾음${total > found.length ? `, ${total - found.length}곡 못 찾음` : ""}`}
          </span>
        </div>
        {job.error && <ErrorBox message={job.error} />}
        <button className="pill big wide" onClick={make} disabled={busy || running || !found.length}>
          {running ? "다 찾으면 만들 수 있어요" : `재생목록 만들기 (${found.length}곡)`}
        </button>
      </div>
      <div className="list">
        {job.items.map((it, i) => {
          const m = it.match;
          return (
            <div key={i} className={`row${m ? "" : " dim"}`}>
              {m?.thumbnail ? <img className="row-cover imp-thumb" src={m.thumbnail} alt="" loading="lazy" /> : <div className="row-cover imp-thumb" />}
              <div className="row-text">
                <div className="row-title">{m ? m.title : it.title}</div>
                <div className="row-sub">
                  {m ? m.artist : it.artist}
                  {m?.standin ? ", 대체 영상" : ""}
                </div>
              </div>
              <span className="imp-state">{m ? "" : running && i >= job.done ? "찾는 중" : "못 찾음"}</span>
            </div>
          );
        })}
      </div>
    </Page>
  );
}
