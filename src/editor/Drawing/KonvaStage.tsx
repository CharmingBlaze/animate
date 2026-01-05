import React from 'react';
import { Stage, Layer, Line, Group, Circle } from 'react-konva';
import { useEditor } from '../../state/store';
import { shallow } from 'zustand/shallow';

function useResize(ref: React.RefObject<HTMLDivElement>) {
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    const r = el.getBoundingClientRect();
    setSize({ w: r.width, h: r.height });
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export default function KonvaStage() {
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const { w, h } = useResize(wrapperRef);
  const layers = useEditor((s) => s.layers, shallow);
  const evaluatedLayers = useEditor((s) => s.evaluatedLayers);
  const zoom = useEditor((s) => s.zoom);
  const cameraX = useEditor((s) => s.cameraX);
  const cameraY = useEditor((s) => s.cameraY);
  const setZoom = useEditor((s) => s.setZoom);
  const setCamera = useEditor((s) => s.setCamera);
  const activeLayerId = useEditor((s) => s.activeLayerId);
  const activeTool = useEditor((s) => s.activeTool);
  const brush = useEditor((s) => s.brush, shallow);
  const addStroke = useEditor((s) => s.addStroke);
  const removeStroke = useEditor((s) => s.removeStroke);
  const onionSkin = useEditor((s) => s.onionSkin);
  const selectedStrokeIds = useEditor((s) => s.selectedStrokeIds, shallow);
  const setSelectedStrokes = useEditor((s) => s.setSelectedStrokes);
  const moveStrokeByDelta = useEditor((s) => s.moveStrokeByDelta);
  const setLayerTransform = useEditor((s) => s.setLayerTransform);
  const gridSize = useEditor((s) => s.gridSize);
  const showGizmo = useEditor((s) => s.showGizmo);
  const showGrid = useEditor((s) => s.showGrid);
  const snapToGrid = useEditor((s) => s.snapToGrid);
  const gridSubdiv = useEditor((s) => s.gridSubdiv);
  const gridColor = useEditor((s) => s.gridColor);
  const gridOpacity = useEditor((s) => s.gridOpacity);
  const gridOrigin = useEditor((s) => s.gridOrigin);

  const drawingRef = React.useRef<number[]>([]); // temp points [x,y,...]
  const [drawingPoints, setDrawingPoints] = React.useState<number[]>([]);
  const isDrawingRef = React.useRef(false);
  // Gesture state
  type P = { x: number; y: number };
  const pointers = React.useRef<Map<number, P>>(new Map());
  const lastTapRef = React.useRef<{ t: number; x: number; y: number } | null>(null);
  const gestureActiveRef = React.useRef<boolean>(false);
  const startDistanceRef = React.useRef<number>(0);
  const startMidRef = React.useRef<P>({ x: 0, y: 0 });
  const startZoomRef = React.useRef<number>(1);
  const startCamRef = React.useRef<P>({ x: 0, y: 0 });
  const draggingStrokeRef = React.useRef<{ layerId: string; strokeId: string; last: { x: number; y: number } } | null>(null);
  const transformRef = React.useRef<
    | {
        layerId: string;
        mode: 'drag' | 'twofinger' | 'gizmo-move' | 'gizmo-rotate' | 'gizmo-scale';
        start: { x: number; y: number; rotation: number; scale: number };
        p0?: { x: number; y: number };
        dist0?: number;
        ang0?: number;
        origin?: { cx: number; cy: number };
        r0?: number;
      }
    | null
  >(null);

  const getLayerBounds = React.useCallback((layer: any) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of layer.strokes) {
      for (const p of s.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
      return { cx: 0, cy: 0 };
    }
    return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }, []);

  const onWheel = (e: any) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;
    const oldScale = zoom;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const scaleBy = 1.05;
    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const mousePointTo = {
      x: (pointer.x - cameraX) / oldScale,
      y: (pointer.y - cameraY) / oldScale,
    };
    const newPos = {
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    };
    setZoom(newScale);
    setCamera(newPos.x, newPos.y);
  };

  const getWorldPointer = (stage: any) => {
    const p = stage.getPointerPosition();
    if (!p) return null;
    return { x: (p.x - cameraX) / zoom, y: (p.y - cameraY) / zoom };
  };

  const handlePointerDown = (e: any) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const evt = e.evt as PointerEvent;
    // Track pointers for gestures
    pointers.current.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });

    if (pointers.current.size === 2) {
      // In Select tool: two-finger transforms active layer; otherwise camera pinch/pan
      if (activeTool === 'select' && activeLayerId) {
        const pts = Array.from(pointers.current.values());
        const dx = pts[0].x - pts[1].x;
        const dy = pts[0].y - pts[1].y;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const layer = (evaluatedLayers ?? layers).find((l) => l.id === activeLayerId);
        const start = {
          x: layer?.transform?.x ?? 0,
          y: layer?.transform?.y ?? 0,
          rotation: layer?.transform?.rotation ?? 0,
          scale: layer?.transform?.scale ?? 1,
        };
        transformRef.current = { layerId: activeLayerId, mode: 'twofinger', start, dist0: dist, ang0: ang };
        return;
      }
      // Begin camera gesture: pinch/pan
      const pts = Array.from(pointers.current.values());
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      startDistanceRef.current = Math.hypot(dx, dy);
      startMidRef.current = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      startZoomRef.current = zoom;
      startCamRef.current = { x: cameraX, y: cameraY };
      gestureActiveRef.current = true;
      // cancel any drawing when gesture starts
      isDrawingRef.current = false;
      drawingRef.current = [];
      setDrawingPoints([]);
      return;
    }

    // Double-tap detection for reset (single finger)
    if (pointers.current.size === 1) {
      const now = performance.now();
      const pointer = stage.getPointerPosition();
      if (pointer) {
        const prev = lastTapRef.current;
        if (prev && now - prev.t < 250) {
          setZoom(1);
          setCamera(0, 0);
          lastTapRef.current = null;
        } else {
          lastTapRef.current = { t: now, x: pointer.x, y: pointer.y };
        }
      }
    }

    // Gizmo interactions if enabled
    if (showGizmo && activeTool === 'select' && activeLayerId && pointers.current.size === 1) {
      const target = e.target;
      const gizmoType = target?.attrs?.dataGizmo as 'move' | 'rotate' | 'scale' | undefined;
      if (gizmoType) {
        const layer = (evaluatedLayers ?? layers).find((l) => l.id === activeLayerId);
        const start = {
          x: layer?.transform?.x ?? 0,
          y: layer?.transform?.y ?? 0,
          rotation: layer?.transform?.rotation ?? 0,
          scale: layer?.transform?.scale ?? 1,
        };
        const { cx, cy } = getLayerBounds(layer);
        const wp = getWorldPointer(stage);
        if (wp) {
          // compute local pointer radius from origin
          const sx = start.x, sy = start.y;
          const sc = start.scale || 1;
          const rot = (start.rotation || 0) * Math.PI / 180;
          // convert world to local (pre-rotation) approximately
          const lx = (wp.x - sx) / sc;
          const ly = (wp.y - sy) / sc;
          const cos = Math.cos(-rot), sin = Math.sin(-rot);
          const rx = cos * lx - sin * ly;
          const ry = sin * lx + cos * ly;
          const r0 = Math.hypot(rx - cx, ry - cy);
          const mode = gizmoType === 'move' ? 'gizmo-move' : gizmoType === 'rotate' ? 'gizmo-rotate' : 'gizmo-scale';
          transformRef.current = { layerId: activeLayerId, mode, start, p0: wp, origin: { cx, cy }, r0 };
        }
        return;
      }
    }

    // Select tool: single-finger drag empty area moves active layer
    if (activeTool === 'select' && activeLayerId && pointers.current.size === 1) {
      const target = e.target;
      const isStroke = Boolean(target?.attrs?.id);
      if (!isStroke) {
        const layer = (evaluatedLayers ?? layers).find((l) => l.id === activeLayerId);
        const start = {
          x: layer?.transform?.x ?? 0,
          y: layer?.transform?.y ?? 0,
          rotation: layer?.transform?.rotation ?? 0,
          scale: layer?.transform?.scale ?? 1,
        };
        const wp = getWorldPointer(stage);
        if (wp) transformRef.current = { layerId: activeLayerId, mode: 'drag', start, p0: wp };
      }
    }

    if ((activeTool === 'brush' || activeTool === 'eraser-pixel') && activeLayerId && pointers.current.size === 1) {
      const wp = getWorldPointer(stage);
      if (!wp) return;
      isDrawingRef.current = true;
      drawingRef.current = [wp.x, wp.y];
      setDrawingPoints(drawingRef.current.slice());
    } else if (activeTool === 'eraser-stroke' && activeLayerId && pointers.current.size === 1) {
      const target = e.target;
      const strokeId = target?.attrs?.id as string | undefined;
      if (strokeId) {
        removeStroke(activeLayerId, strokeId);
      }
    } else if (activeTool === 'select' && pointers.current.size === 1) {
      const target = e.target as any;
      const strokeId: string | undefined = target?.attrs?.id;
      const layerId: string | undefined = target?.attrs?.dataLayerId;
      if (strokeId && layerId) {
        setSelectedStrokes([strokeId]);
        const wp = getWorldPointer(stage);
        if (wp) draggingStrokeRef.current = { layerId, strokeId, last: wp };
      } else {
        setSelectedStrokes([]);
      }
    }
  };

  const handlePointerMove = (e: any) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const evt = e.evt as PointerEvent;
    if (pointers.current.has(evt.pointerId)) {
      pointers.current.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    }

    // Gesture navigation when two pointers active
    if (gestureActiveRef.current && pointers.current.size >= 2) {
      const ptsAll = Array.from(pointers.current.values());
      const dx = ptsAll[0].x - ptsAll[1].x;
      const dy = ptsAll[0].y - ptsAll[1].y;
      const dist = Math.hypot(dx, dy);
      const mid = { x: (ptsAll[0].x + ptsAll[1].x) / 2, y: (ptsAll[0].y + ptsAll[1].y) / 2 };

      const scale = dist / (startDistanceRef.current || dist);
      const newScale = Math.max(0.1, Math.min(8, startZoomRef.current * scale));

      // Zoom around midpoint
      const oldScale = startZoomRef.current;
      const camStart = startCamRef.current;
      const mousePointTo = {
        x: (mid.x - camStart.x) / oldScale,
        y: (mid.y - camStart.y) / oldScale,
      };
      const newPos = {
        x: mid.x - mousePointTo.x * newScale,
        y: mid.y - mousePointTo.y * newScale,
      };
      setZoom(newScale);
      setCamera(newPos.x, newPos.y);
      return;
    }

    // Transform gestures in Select tool
    if (transformRef.current) {
      const stage = e.target.getStage();
      if (!stage) return;
      const wp = getWorldPointer(stage);
      if (!wp) return;
      const g = transformRef.current;
      if (g.mode === 'drag' && g.p0) {
        let nx = g.start.x + (wp.x - g.p0.x);
        let ny = g.start.y + (wp.y - g.p0.y);
        if (snapToGrid && (gridSize ?? 0) > 0 && !(e.evt as PointerEvent).altKey) {
          const gs = gridSize as number;
          nx = Math.round(nx / gs) * gs;
          ny = Math.round(ny / gs) * gs;
        }
        setLayerTransform(g.layerId, { x: nx, y: ny });
        return;
      }
      if (g.mode === 'twofinger') {
        // Compute from current two pointers
        const pts = Array.from(pointers.current.values());
        if (pts.length >= 2) {
          const dx = pts[0].x - pts[1].x;
          const dy = pts[0].y - pts[1].y;
          const dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          // Scale
          const scale = Math.max(0.1, g.start.scale * (dist / (g.dist0 || dist)));
          // Rotation delta in degrees
          let deg = g.start.rotation + ((ang - (g.ang0 || ang)) * 180) / Math.PI;
          if ((e.evt as PointerEvent).shiftKey) {
            deg = Math.round(deg / 15) * 15;
          }
          // Optional: could also move by midpoint delta around world origin if desired
          setLayerTransform(g.layerId, { scale, rotation: deg });
        }
        return;
      }
      if ((g.mode === 'gizmo-rotate' || g.mode === 'gizmo-scale' || g.mode === 'gizmo-move') && g.origin) {
        const sx = g.start.x, sy = g.start.y;
        const sc = g.start.scale || 1;
        const rot = (g.start.rotation || 0) * Math.PI / 180;
        const lx = (wp.x - sx) / sc;
        const ly = (wp.y - sy) / sc;
        const cos = Math.cos(-rot), sin = Math.sin(-rot);
        const rx = cos * lx - sin * ly;
        const ry = sin * lx + cos * ly;
        const ox = g.origin.cx, oy = g.origin.cy;
        if (g.mode === 'gizmo-rotate') {
          let deg = (Math.atan2(ry - oy, rx - ox) * 180) / Math.PI;
          if ((e.evt as PointerEvent).shiftKey) deg = Math.round(deg / 15) * 15;
          setLayerTransform(g.layerId, { rotation: deg });
          return;
        }
        if (g.mode === 'gizmo-scale') {
          const r = Math.hypot(rx - ox, ry - oy);
          let s = Math.max(0.1, g.start.scale * (r / (g.r0 || r)));
          if ((e.evt as PointerEvent).shiftKey) s = Math.round(s / 0.1) * 0.1;
          setLayerTransform(g.layerId, { scale: s });
          return;
        }
        if (g.mode === 'gizmo-move' && g.p0) {
          let nx = g.start.x + (wp.x - g.p0.x);
          let ny = g.start.y + (wp.y - g.p0.y);
          if (snapToGrid && (gridSize ?? 0) > 0 && !(e.evt as PointerEvent).altKey) {
            const gs = gridSize as number;
            nx = Math.round(nx / gs) * gs;
            ny = Math.round(ny / gs) * gs;
          }
          setLayerTransform(g.layerId, { x: nx, y: ny });
          return;
        }
      }
    }

    // Selection drag when in select tool
    if (activeTool === 'select' && draggingStrokeRef.current) {
      const wp = getWorldPointer(stage);
      if (!wp) return;
      const { layerId, strokeId, last } = draggingStrokeRef.current;
      const dx = wp.x - last.x;
      const dy = wp.y - last.y;
      if (dx !== 0 || dy !== 0) {
        moveStrokeByDelta(layerId, strokeId, dx, dy);
        draggingStrokeRef.current = { layerId, strokeId, last: wp };
      }
      return;
    }

    // Single-finger drawing
    if (!isDrawingRef.current) return;
    const wp = getWorldPointer(stage);
    if (!wp) return;
    const pts = drawingRef.current;
    const lastX = pts[pts.length - 2];
    const lastY = pts[pts.length - 1];
    const dx = wp.x - lastX;
    const dy = wp.y - lastY;
    if (dx * dx + dy * dy > 1) {
      pts.push(wp.x, wp.y);
      setDrawingPoints(pts.slice());
    }
  };

  const handlePointerUp = (e: any) => {
    const evt = e.evt as PointerEvent;
    pointers.current.delete(evt.pointerId);

    // End gesture when fewer than two pointers
    if (gestureActiveRef.current && pointers.current.size < 2) {
      gestureActiveRef.current = false;
    }

    if (transformRef.current) {
      transformRef.current = null;
    } else if (activeTool === 'select' && draggingStrokeRef.current) {
      draggingStrokeRef.current = null;
    } else if (isDrawingRef.current) {
      isDrawingRef.current = false;
      if (activeLayerId && drawingRef.current.length >= 4) {
        const press = (e.evt as any)?.pressure ?? 0.5;
        const size = Math.max(1, brush.size * (0.5 + press * 0.5));
        addStroke(activeLayerId, {
          id: Math.random().toString(36).slice(2),
          color: brush.color,
          size,
          comp: activeTool === 'eraser-pixel' ? 'destination-out' : 'source-over',
          points: drawingRef.current.reduce((arr: any[], v, i) => {
            if (i % 2 === 0) arr.push({ x: drawingRef.current[i], y: drawingRef.current[i + 1] });
            return arr;
          }, []),
        });
      }
      drawingRef.current = [];
      setDrawingPoints([]);
    }
  };

  const blendMap = React.useMemo(() => ({
    normal: 'source-over',
    multiply: 'multiply',
    screen: 'lighter',
    overlay: 'source-over',
    add: 'lighter',
    subtract: 'destination-out',
  } as const), []);

  return (
    <div ref={wrapperRef} className="canvasLayer">
      {w > 0 && h > 0 && (
        <Stage
          width={w}
          height={h}
          scaleX={zoom}
          scaleY={zoom}
          x={cameraX}
          y={cameraY}
          draggable={false}
          listening={true}
          hitGraphEnabled={true}
          onWheel={onWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          {/* Grid background */}
          {showGrid && gridSize && gridSize > 0 && (
            <Layer listening={false} opacity={gridOpacity ?? 0.5}>
              {(() => {
                const gs = gridSize || 10;
                const subdiv = Math.max(1, gridSubdiv || 1);
                const major = gs;
                const minor = gs / subdiv;
                const wx0 = (-cameraX) / zoom;
                const wy0 = (-cameraY) / zoom;
                const wx1 = (w - cameraX) / zoom;
                const wy1 = (h - cameraY) / zoom;
                const ox = (gridOrigin?.x ?? 0);
                const oy = (gridOrigin?.y ?? 0);

                const lines: JSX.Element[] = [];
                const color = gridColor || '#2a2a2a';

                // Minor vertical lines
                let x = Math.floor((wx0 - ox) / minor) * minor + ox;
                for (; x <= wx1; x += minor) {
                  const isMajor = Math.abs(((x - ox) / minor) % subdiv) < 1e-6;
                  lines.push(
                    <Line key={`vx-${x}`}
                      points={[x, wy0, x, wy1]}
                      stroke={color}
                      strokeWidth={isMajor ? 1 : 0.5}
                      opacity={isMajor ? 0.6 : 0.3}
                      listening={false}
                    />
                  );
                }
                // Minor horizontal lines
                let y = Math.floor((wy0 - oy) / minor) * minor + oy;
                for (; y <= wy1; y += minor) {
                  const isMajor = Math.abs(((y - oy) / minor) % subdiv) < 1e-6;
                  lines.push(
                    <Line key={`hy-${y}`}
                      points={[wx0, y, wx1, y]}
                      stroke={color}
                      strokeWidth={isMajor ? 1 : 0.5}
                      opacity={isMajor ? 0.6 : 0.3}
                      listening={false}
                    />
                  );
                }
                return lines;
              })()}
            </Layer>
          )}
          {/* Onion skin (simple first pass): reuse current strokes with lower opacity */}
          {onionSkin.enabled && (evaluatedLayers ?? layers).map((layer) => (
            <Layer key={layer.id + '-onion'} listening={false} opacity={0.3}>
              <Group globalCompositeOperation={blendMap[layer.blendMode] as any}>
                {layer.strokes.map((s) => (
                  <Group key={s.id + '-onion'} globalCompositeOperation={(s.comp ?? 'source-over') as any}>
                    <Line
                      points={(s.points && s.points.length ? s.points.flatMap((p) => [p.x, p.y]) : [])}
                      stroke={s.color}
                      strokeWidth={s.size}
                      lineCap="round"
                      lineJoin="round"
                      perfectDrawEnabled={false}
                    />
                  </Group>
                ))}
              </Group>
            </Layer>
          ))}

          {(evaluatedLayers ?? layers).map((layer) => (
            <Layer
              key={layer.id}
              visible={layer.visible}
              opacity={layer.opacity}
              listening={!layer.locked}
            >
              <Group
                listening={!layer.locked}
                globalCompositeOperation={blendMap[layer.blendMode] as any}
                x={layer.transform?.x ?? 0}
                y={layer.transform?.y ?? 0}
                scaleX={layer.transform?.scale ?? 1}
                scaleY={layer.transform?.scale ?? 1}
                rotation={layer.transform?.rotation ?? 0}
              >
                {layer.strokes.map((s) => {
                  const pts = (s.points && s.points.length ? s.points.flatMap((p) => [p.x, p.y]) : []);
                  const selected = selectedStrokeIds.includes(s.id);
                  return (
                    <Group key={s.id} globalCompositeOperation={(s.comp ?? 'source-over') as any}>
                      {selected && (
                        <Line
                          points={pts}
                          stroke="#ffffff"
                          strokeWidth={s.size + 6}
                          opacity={0.25}
                          lineCap="round"
                          lineJoin="round"
                          perfectDrawEnabled={false}
                          listening={false}
                        />
                      )}
                      <Line
                        id={s.id}
                        dataLayerId={layer.id}
                        points={pts}
                        stroke={s.color}
                        strokeWidth={s.size}
                        lineCap="round"
                        lineJoin="round"
                        perfectDrawEnabled={false}
                        listening={!layer.locked}
                      />
                    </Group>
                  );
                })}
              </Group>
              {/* Optional gizmo: draw at auto-origin (bounds center) */}
              {showGizmo && activeLayerId === layer.id && !layer.locked && (
                (() => {
                  const { cx, cy } = getLayerBounds(layer);
                  const len = 20;
                  return (
                    <Group x={layer.transform?.x ?? 0} y={layer.transform?.y ?? 0} scaleX={layer.transform?.scale ?? 1} scaleY={layer.transform?.scale ?? 1} rotation={layer.transform?.rotation ?? 0}>
                      <Line points={[cx - len, cy, cx + len, cy]} stroke="#6cf" strokeWidth={1} opacity={0.8} listening={false} />
                      <Line points={[cx, cy - len, cx, cy + len]} stroke="#6cf" strokeWidth={1} opacity={0.8} listening={false} />
                      {/* Move handle at center */}
                      <Circle dataGizmo="move" x={cx} y={cy} radius={9} fill="#6cf" opacity={0.6} />
                      <Circle dataGizmo="move" x={cx} y={cy} radius={18} opacity={0.001} />
                      {/* Rotate handle above center */}
                      <Line points={[cx, cy, cx, cy - 60]} stroke="#6cf" strokeWidth={1} listening={false} opacity={0.8} />
                      <Circle dataGizmo="rotate" x={cx} y={cy - 60} radius={9} fill="#6cf" opacity={0.6} />
                      <Circle dataGizmo="rotate" x={cx} y={cy - 60} radius={18} opacity={0.001} />
                      {/* Scale handle to the right */}
                      <Line points={[cx, cy, cx + 60, cy]} stroke="#6cf" strokeWidth={1} listening={false} opacity={0.8} />
                      <Circle dataGizmo="scale" x={cx + 60} y={cy} radius={9} fill="#6cf" opacity={0.6} />
                      <Circle dataGizmo="scale" x={cx + 60} y={cy} radius={18} opacity={0.001} />
                    </Group>
                  );
                })()
              )}
            </Layer>
          ))}
          {/* Drawing overlay */}
          <Layer listening={false}>
            {drawingPoints.length >= 4 && (
              activeTool === 'eraser-pixel' ? (
                <Group globalCompositeOperation="destination-out">
                  <Line
                    points={drawingPoints}
                    stroke="#000"
                    strokeWidth={brush.size}
                    lineCap="round"
                    lineJoin="round"
                    opacity={1}
                  />
                </Group>
              ) : (
                <Line
                  points={drawingPoints}
                  stroke={brush.color}
                  strokeWidth={brush.size}
                  lineCap="round"
                  lineJoin="round"
                  opacity={0.9}
                />
              )
            )}
          </Layer>
        </Stage>
      )}
    </div>
  );
}
