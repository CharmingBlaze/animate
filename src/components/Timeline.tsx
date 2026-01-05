import React from 'react';
import { useEditor } from '../state/store';

const pxPerSec = 100;
const rowH = 28;
const rulerH = 24;
const leftPad = 160; // layer name gutter

export default function Timeline() {
  const layers = useEditor((s) => s.layers);
  const duration = useEditor((s) => s.duration);
  const playhead = useEditor((s) => s.playhead);
  const isPlaying = useEditor((s) => s.isPlaying);
  const isLooping = useEditor((s) => s.isLooping);
  const togglePlay = useEditor((s) => s.togglePlay);
  const setLooping = useEditor((s) => s.setLooping);
  const goToPrevKeyframe = useEditor((s) => s.goToPrevKeyframe);
  const goToNextKeyframe = useEditor((s) => s.goToNextKeyframe);
  const setPlayheadAndEvaluate = useEditor((s) => s.setPlayheadAndEvaluate);
  const addKeyframe = useEditor((s) => s.addKeyframe);
  const moveKeyframe = useEditor((s) => s.moveKeyframe);
  const removeKeyframe = useEditor((s) => s.removeKeyframe);

  const width = Math.max(600, Math.ceil(duration * pxPerSec) + leftPad + 40);
  const contentHeight = rulerH + layers.length * rowH + 8;

  const timeToX = (t: number) => leftPad + t * pxPerSec;
  const xToTime = (x: number) => Math.max(0, (x - leftPad) / pxPerSec);

  // Drag state for keyframes and scrubbing
  const dragRef = React.useRef<
    | { type: 'scrub' }
    | { type: 'kf'; layerId: string; keyId: string }
    | null
  >(null);

  const onMouseDown = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    const svg = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - svg.left;
    const y = e.clientY - svg.top;
    if (y <= rulerH) {
      dragRef.current = { type: 'scrub' };
      setPlayheadAndEvaluate(xToTime(x));
      return;
    }
    // Click on a row background inserts a keyframe
    const rowIndex = Math.floor((y - rulerH) / rowH);
    const layer = layers[rowIndex];
    if (!layer) return;
    // If click hits an existing keyframe, start dragging handled by circle's handlers
    // Else insert
    const t = snap(xToTime(x), 0.1);
    addKeyframe(layer.id, t, {});
  };

  const onMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!dragRef.current) return;
    const svg = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - svg.left;
    if (dragRef.current.type === 'scrub') {
      setPlayheadAndEvaluate(xToTime(x));
    }
  };
  const onMouseUp = () => {
    dragRef.current = null;
  };

  const onKfMouseDown = (
    e: React.MouseEvent,
    layerId: string,
    keyId: string
  ) => {
    e.stopPropagation();
    dragRef.current = { type: 'kf', layerId, keyId };
  };
  const onKfMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!dragRef.current || dragRef.current.type !== 'kf') return;
    const svg = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - svg.left;
    const t = snap(xToTime(x), 0.1);
    moveKeyframe(dragRef.current.layerId, dragRef.current.keyId, t);
  };
  const onKfAltClick = (
    e: React.MouseEvent,
    layerId: string,
    keyId: string
  ) => {
    if (e.altKey) {
      e.stopPropagation();
      removeKeyframe(layerId, keyId);
    }
  };

  const [panelH, setPanelH] = React.useState<number>(Math.min(180, contentHeight));
  const resizingRef = React.useRef<boolean>(false);
  const onResizeDown = (e: React.MouseEvent) => {
    e.preventDefault();
    resizingRef.current = true;
  };
  React.useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      setPanelH((h) => Math.max(100, Math.min(400, h + e.movementY)));
    };
    const onUp = () => { resizingRef.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  return (
    <div className="timeline">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px' }}>
        <button className="btn" onClick={togglePlay}>{isPlaying ? 'Pause' : 'Play'}</button>
        <button className="btn" onClick={goToPrevKeyframe}>Prev KF</button>
        <button className="btn" onClick={goToNextKeyframe}>Next KF</button>
        <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          Loop
          <input type="checkbox" checked={!!isLooping} onChange={(e) => setLooping(e.target.checked)} />
        </label>
        <span className="badge">{playhead.toFixed(2)}s / {duration.toFixed(2)}s</span>
      </div>
      <div className="keyframes" style={{ position: 'relative', height: panelH, overflow: 'auto' }}>
        {/* Playback rAF loop */}
        <RafPlayer isPlaying={isPlaying} duration={duration} />
        <svg
          width={width}
          height={contentHeight}
          onMouseDown={onMouseDown}
          onMouseMove={(e) => { onMouseMove(e); onKfMouseMove(e); }}
          onMouseUp={onMouseUp}
          style={{ display: 'block' }}
        >
          {/* Ruler */}
          <rect x={0} y={0} width={width} height={rulerH} fill="#202020" />
          <rect x={0} y={rulerH} width={leftPad} height={contentHeight - rulerH} fill="#1a1a1a" />
          {Array.from({ length: Math.ceil(duration) + 1 }).map((_, i) => (
            <g key={i}>
              <line x1={timeToX(i)} y1={0} x2={timeToX(i)} y2={rulerH} stroke="#333" />
              <text x={timeToX(i) + 2} y={rulerH - 6} fill="#aaa" fontSize={10}>{i}s</text>
            </g>
          ))}

          {/* Rows */}
          {layers.map((layer, idx) => {
            const y = rulerH + idx * rowH;
            return (
              <g key={layer.id}>
                <rect x={0} y={y} width={leftPad} height={rowH} fill="#222" />
                <text x={8} y={y + 18} fill="#ddd" fontSize={12}>{layer.name}</text>
                <rect x={leftPad} y={y} width={width - leftPad} height={rowH} fill={idx % 2 ? '#181818' : '#151515'} />
                {/* Keyframes */}
                {layer.keyframes.map((k) => (
                  <g
                    key={k.id}
                    transform={`translate(${timeToX(k.time)}, ${y + rowH / 2})`}
                    onMouseDown={(e) => onKfMouseDown(e, layer.id, k.id)}
                    onClick={(e) => onKfAltClick(e, layer.id, k.id)}
                  >
                    <rect x={-5} y={-5} width={10} height={10} fill="#f25f4c" transform="rotate(45)" />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Playhead */}
          <line x1={timeToX(playhead)} y1={0} x2={timeToX(playhead)} y2={contentHeight} stroke="#f25f4c" strokeWidth={2} />
        </svg>
        <div
          onMouseDown={onResizeDown}
          style={{ position: 'sticky', bottom: 0, width: '100%', height: 6, cursor: 'ns-resize', background: '#222' }}
        />
      </div>
    </div>
  );
}

function snap(v: number, step: number) {
  return Math.round(v / step) * step;
}

function RafPlayer({ isPlaying, duration }: { isPlaying: boolean; duration: number }) {
  React.useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const { playhead, setPlayheadAndEvaluate, isLooping, togglePlay } = useEditor.getState();
      let next = playhead + dt;
      if (next >= duration) {
        if (isLooping) {
          next = 0;
        } else {
          next = duration;
          setPlayheadAndEvaluate(next);
          togglePlay();
          return; // stop ticking; on cleanup rAF is cancelled
        }
      }
      setPlayheadAndEvaluate(next);
      raf = requestAnimationFrame(tick);
    };
    if (isPlaying) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, duration]);
  return null;
}
