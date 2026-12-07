import { useEffect, useRef, useState } from "react";

/** The square part of a photo to use, in the photo's own pixels. */
export type Crop = { x: number; y: number; side: number };

const MAX_ZOOM = 5;

/**
 * Picks the square part of a photo for a playlist cover: drag to move, pinch, mouse wheel or the slider
 * to zoom. The photo always fills the square (no empty edges). Starts centered, zoomed all the way out.
 */
export function CoverCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (crop: Crop) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState(300); // square's size on screen (px)
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // photo's top-left inside the square (px, <= 0)
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    const measure = () => box.current && setView(box.current.clientWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // The square changed size (window resized, phone turned): start over centered.
  useEffect(() => {
    if (!img) return;
    const s = view / Math.min(img.w, img.h);
    setZoom(1);
    setPos({ x: (view - img.w * s) / 2, y: (view - img.h * s) / 2 });
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scale that makes the photo's short side exactly fill the square, times the zoom.
  const scale = img ? (view / Math.min(img.w, img.h)) * zoom : 1;
  const clamp = (p: { x: number; y: number }, s = scale) =>
    img ? { x: Math.min(0, Math.max(view - img.w * s, p.x)), y: Math.min(0, Math.max(view - img.h * s, p.y)) } : p;

  /** Zoom to z keeping the point (cx, cy) of the square still. */
  const zoomTo = (z: number, cx = view / 2, cy = view / 2) => {
    if (!img) return;
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    const ns = (view / Math.min(img.w, img.h)) * nz;
    setPos((p) => clamp({ x: cx - ((cx - p.x) / scale) * ns, y: cy - ((cy - p.y) / scale) * ns }, ns));
    setZoom(nz);
  };

  const loaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    const s = view / Math.min(w, h);
    setImg({ w, h });
    setZoom(1);
    setPos({ x: (view - w * s) / 2, y: (view - h * s) / 2 });
  };

  const local = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    pinch.current = null;
  };
  const move = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = local(e);
    pointers.current.set(e.pointerId, cur);
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      setPos((p) => clamp({ x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }));
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (!pinch.current) pinch.current = { dist, zoom };
      else zoomTo((pinch.current.zoom * dist) / pinch.current.dist, (pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
    }
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  };
  const wheel = (e: React.WheelEvent) => {
    const r = box.current!.getBoundingClientRect();
    zoomTo(zoom * Math.exp(-e.deltaY / 500), e.clientX - r.left, e.clientY - r.top);
  };

  const done = () => {
    if (!img) return;
    const side = Math.min(view / scale, img.w, img.h);
    onDone({ x: Math.max(0, -pos.x / scale), y: Math.max(0, -pos.y / scale), side });
  };

  return (
    <div className="crop" role="dialog" aria-label="표지 영역 선택">
      <div className="crop-bar">
        <button onClick={onCancel}>취소</button>
        <span>표지 영역 선택</span>
        <button className="accent-text" onClick={done} disabled={!img}>
          사용
        </button>
      </div>
      <div className="crop-stage">
        <div ref={box} className="crop-box" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
          {src && (
            <img
              src={src}
              alt=""
              draggable={false}
              onLoad={loaded}
              style={img ? { width: img.w * scale, height: img.h * scale, transform: `translate(${pos.x}px, ${pos.y}px)` } : { opacity: 0 }}
            />
          )}
        </div>
        <p className="crop-help">끌어서 옮기고, 두 손가락으로 벌려 확대하세요</p>
        <input
          className="crop-zoom"
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          aria-label="확대"
        />
      </div>
    </div>
  );
}
