import { createWithEqualityFn } from 'zustand/traditional';

// Safe UUID helper for older browsers/SSR environments
const uuid = () => (globalThis?.crypto && 'randomUUID' in globalThis.crypto
  ? globalThis.crypto.randomUUID()
  : Math.random().toString(36).slice(2));

const INITIAL_LAYER_ID = uuid();

// Simple snapshot history (in-memory)
type Snapshot = { layers: Layer[]; playhead: number };
const PAST: Snapshot[] = [];
const FUTURE: Snapshot[] = [];

export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'add' | 'subtract';

export type StrokePoint = { x: number; y: number; p?: number };
export type Stroke = {
  id: string;
  color: string;
  size: number;
  points: StrokePoint[];
  comp?: 'source-over' | 'destination-out';
};

export type Keyframe = { id: string; time: number; data: Record<string, any> };
export type Layer = {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: BlendMode;
  transform?: { x: number; y: number; scale: number; rotation: number };
  strokes: Stroke[];
  keyframes: Keyframe[];
};

interface EditorState {
  width: number;
  height: number;
  zoom: number;
  cameraX: number;
  cameraY: number;
  isPlaying: boolean;
  isLooping?: boolean;
  playhead: number; // seconds
  duration: number; // seconds
  layers: Layer[];
  evaluatedLayers?: Layer[];
  onionSkin: { enabled: boolean; prev: number; next: number };
  gridSize?: number;
  showGizmo?: boolean;
  showGrid?: boolean;
  snapToGrid?: boolean;
  gridColor?: string;
  gridOpacity?: number;
  gridSubdiv?: number; // number of sub-lines per major step
  gridOrigin?: { x: number; y: number };
  activeLayerId: string | null;
  activeTool: 'brush' | 'eraser-stroke' | 'eraser-pixel' | 'select';
  brush: { size: number; color: string };
  selectedStrokeIds: string[];
  setViewport: (w: number, h: number) => void;
  setZoom: (z: number) => void;
  setCamera: (x: number, y: number) => void;
  setPlayhead: (t: number) => void;
  setPlayheadAndEvaluate: (t: number) => void;
  advancePlayhead: (dt: number) => void;
  togglePlay: () => void;
  setLooping: (v: boolean) => void;
  setGridSize: (n: number) => void;
  setShowGizmo: (v: boolean) => void;
  setShowGrid: (v: boolean) => void;
  setSnapToGrid: (v: boolean) => void;
  setGridStyle: (opts: Partial<{ color: string; opacity: number; subdiv: number; origin: { x: number; y: number } }>) => void;
  setOnionSkinEnabled: (enabled: boolean) => void;
  setOnionSkinCounts: (prev: number, next: number) => void;
  addLayer: (name?: string) => void;
  removeLayer: (id: string) => void;
  renameLayer: (id: string, name: string) => void;
  reorderLayer: (from: number, to: number) => void;
  setActiveLayer: (id: string | null) => void;
  toggleLayerVisible: (id: string) => void;
  toggleLayerLocked: (id: string) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setLayerBlendMode: (id: string, blend: BlendMode) => void;
  setLayerTransform: (id: string, t: Partial<NonNullable<Layer['transform']>>) => void;
  setActiveTool: (tool: EditorState['activeTool']) => void;
  setBrushSize: (n: number) => void;
  setBrushColor: (hex: string) => void;
  setSelectedStrokes: (ids: string[]) => void;
  // Keyframes
  addKeyframe: (layerId: string, time: number, data?: Record<string, any>) => void;
  moveKeyframe: (layerId: string, keyId: string, time: number) => void;
  removeKeyframe: (layerId: string, keyId: string) => void;
  goToPrevKeyframe: () => void;
  goToNextKeyframe: () => void;
  // Strokes
  addStroke: (layerId: string, stroke: Stroke) => void;
  removeStroke: (layerId: string, strokeId: string) => void;
  moveStrokeByDelta: (layerId: string, strokeId: string, dx: number, dy: number) => void;
  // History
  undo: () => void;
  redo: () => void;
}

export const useEditor = createWithEqualityFn<EditorState>((set, get) => ({
  width: 1280,
  height: 720,
  zoom: 1,
  cameraX: 0,
  cameraY: 0,
  isPlaying: false,
  isLooping: true,
  playhead: 0,
  duration: 5,
  layers: [
    {
      id: INITIAL_LAYER_ID,
      name: 'Layer 1',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      strokes: [],
      keyframes: [],
    },
  ],
  evaluatedLayers: undefined,
  gridSize: 10,
  showGizmo: false,
  showGrid: true,
  snapToGrid: true,
  gridColor: '#2a2a2a',
  gridOpacity: 0.5,
  gridSubdiv: 5,
  gridOrigin: { x: 0, y: 0 },
  onionSkin: { enabled: false, prev: 1, next: 1 },
  activeLayerId: INITIAL_LAYER_ID,
  activeTool: 'brush',
  brush: { size: 8, color: '#4cc9f0' },
  selectedStrokeIds: [],
  setViewport: (w, h) => set({ width: w, height: h }),
  setZoom: (z) => set({ zoom: Math.max(0.1, Math.min(8, z)) }),
  setCamera: (x, y) => set({ cameraX: x, cameraY: y }),
  setPlayhead: (t) => {
    const clamped = Math.max(0, Math.min(get().duration, t));
    set({ playhead: clamped });
  },
  setPlayheadAndEvaluate: (t) => {
    const duration = get().duration;
    const clamped = Math.max(0, Math.min(duration, t));
    // evaluate layers at time
    const baseLayers = get().layers;
    const evaluated = evaluateLayersAtTime(baseLayers, clamped);
    set({ playhead: clamped, evaluatedLayers: evaluated });
  },
  advancePlayhead: (dt) => {
    const next = get().playhead + dt;
    const clamped = Math.max(0, Math.min(get().duration, next));
    set({ playhead: clamped });
  },
  togglePlay: () => set({ isPlaying: !get().isPlaying }),
  setLooping: (v) => set({ isLooping: v }),
  setGridSize: (n) => set({ gridSize: Math.max(0, n) }),
  setShowGizmo: (v) => set({ showGizmo: v }),
  setShowGrid: (v) => set({ showGrid: v }),
  setSnapToGrid: (v) => set({ snapToGrid: v }),
  setGridStyle: (opts) =>
    set((s) => ({
      gridColor: opts.color ?? s.gridColor,
      gridOpacity: typeof opts.opacity === 'number' ? Math.max(0, Math.min(1, opts.opacity)) : s.gridOpacity,
      gridSubdiv: typeof opts.subdiv === 'number' ? Math.max(1, Math.floor(opts.subdiv)) : s.gridSubdiv,
      gridOrigin: opts.origin ?? s.gridOrigin,
    })),
  setOnionSkinEnabled: (enabled) => set((s) => ({ onionSkin: { ...s.onionSkin, enabled } })),
  setOnionSkinCounts: (prev, next) => set((s) => ({ onionSkin: { ...s.onionSkin, prev, next } })),
  addLayer: (name) =>
    set((state) => {
      const layerName = name ?? `Layer ${state.layers.length + 1}`;
      const newLayer: Layer = {
        id: uuid(),
        name: layerName,
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        strokes: [],
        keyframes: [],
      };
      return { layers: [...state.layers, newLayer], activeLayerId: newLayer.id };
    }),
  removeLayer: (id) => set((state) => ({ layers: state.layers.filter((l) => l.id !== id) })),
  renameLayer: (id, name) =>
    set((state) => ({ layers: state.layers.map((l) => (l.id === id ? { ...l, name } : l)) })),
  reorderLayer: (from, to) =>
    set((state) => {
      const arr: Layer[] = typeof structuredClone === 'function' ? structuredClone(state.layers) : state.layers.map((l) => ({ ...l, strokes: [...l.strokes], keyframes: [...l.keyframes] }));

      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return { layers: arr };
    }),
  setActiveLayer: (id) => set({ activeLayerId: id }),
  toggleLayerVisible: (id) =>
    set((state) => ({ layers: state.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)) })),
  toggleLayerLocked: (id) =>
    set((state) => ({ layers: state.layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)) })),
  setLayerOpacity: (id, opacity) =>
    set((state) => ({ layers: state.layers.map((l) => (l.id === id ? { ...l, opacity } : l)) })),
  setLayerBlendMode: (id, blend) =>
    set((state) => ({ layers: state.layers.map((l) => (l.id === id ? { ...l, blendMode: blend } : l)) })),
  setLayerTransform: (id, t) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      const nextLayers = state.layers.map((l) =>
        l.id === id
          ? {
              ...l,
              transform: {
                x: t.x ?? l.transform?.x ?? 0,
                y: t.y ?? l.transform?.y ?? 0,
                scale: t.scale ?? l.transform?.scale ?? 1,
                rotation: t.rotation ?? l.transform?.rotation ?? 0,
              },
            }
          : l
      );
      // snapshot transform into keyframe at current time if exists
      const ph = state.playhead;
      const li = nextLayers.find((l) => l.id === id)!;
      const kf = findKeyAtTime(li, ph);
      if (kf) kf.data = { ...(kf.data || {}), transform: { ...(li.transform as any) } };
      return { layers: nextLayers };
    }),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setBrushSize: (n) => set((s) => ({ brush: { ...s.brush, size: Math.max(1, Math.min(200, n)) } })),
  setBrushColor: (hex) => set((s) => ({ brush: { ...s.brush, color: hex } })),
  setSelectedStrokes: (ids) => set({ selectedStrokeIds: ids }),
  addStroke: (layerId, stroke) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      const nextLayers = state.layers.map((l) => (l.id === layerId ? { ...l, strokes: [...l.strokes, stroke] } : l));
      // if a keyframe exists at current time for this layer, snapshot
      const ph = state.playhead;
      const li = nextLayers.find((l) => l.id === layerId)!;
      const kf = findKeyAtTime(li, ph);
      if (kf) kf.data = { ...(kf.data || {}), strokes: deepCopyStrokes(li.strokes) };
      return { layers: nextLayers };
    }),
  removeStroke: (layerId, strokeId) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      const nextLayers = state.layers.map((l) => (l.id === layerId ? { ...l, strokes: l.strokes.filter((s) => s.id !== strokeId) } : l));
      const ph = state.playhead;
      const li = nextLayers.find((l) => l.id === layerId)!;
      const kf = findKeyAtTime(li, ph);
      if (kf) kf.data = { ...(kf.data || {}), strokes: deepCopyStrokes(li.strokes) };
      return { layers: nextLayers };
    }),
  moveStrokeByDelta: (layerId, strokeId, dx, dy) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      const nextLayers = state.layers.map((l) =>
        l.id === layerId
          ? {
              ...l,
              strokes: l.strokes.map((s) =>
                s.id === strokeId ? { ...s, points: s.points.map((p) => ({ x: p.x + dx, y: p.y + dy, p: p.p })) } : s
              ),
            }
          : l
      );
      const ph = state.playhead;
      const li = nextLayers.find((l) => l.id === layerId)!;
      const kf = findKeyAtTime(li, ph);
      if (kf) kf.data = { ...(kf.data || {}), strokes: deepCopyStrokes(li.strokes) };
      return { layers: nextLayers };
    }),
  undo: () => {
    const current = { layers: JSON.parse(JSON.stringify(get().layers)), playhead: get().playhead };
    const prev = PAST.pop();
    if (!prev) return;
    FUTURE.push(current);
    set({ layers: prev.layers, playhead: prev.playhead });
  },
  redo: () => {
    const current = { layers: JSON.parse(JSON.stringify(get().layers)), playhead: get().playhead };
    const next = FUTURE.pop();
    if (!next) return;
    PAST.push(current);
    set({ layers: next.layers, playhead: next.playhead });
  },
  addKeyframe: (layerId, time, data = {}) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      const nextLayers = state.layers.map((l) => {
        if (l.id !== layerId) return l;
        const snapshot = { strokes: deepCopyStrokes(l.strokes), transform: { ...(l.transform ?? { x: 0, y: 0, scale: 1, rotation: 0 }) } };
        const kf = { id: uuid(), time, data: { ...data, ...snapshot } };
        return { ...l, keyframes: [...l.keyframes, kf].sort((a, b) => a.time - b.time) };
      });
      return { layers: nextLayers };
    }),
  moveKeyframe: (layerId, keyId, time) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      return {
        layers: state.layers.map((l) =>
          l.id === layerId
            ? {
                ...l,
                keyframes: l.keyframes
                  .map((k) => (k.id === keyId ? { ...k, time } : k))
                  .sort((a, b) => a.time - b.time),
              }
            : l
        ),
      };
    }),
  removeKeyframe: (layerId, keyId) =>
    set((state) => {
      PAST.push({ layers: JSON.parse(JSON.stringify(state.layers)), playhead: state.playhead });
      FUTURE.length = 0;
      return {
        layers: state.layers.map((l) =>
          l.id === layerId ? { ...l, keyframes: l.keyframes.filter((k) => k.id !== keyId) } : l
        ),
      };
    }),
  goToPrevKeyframe: () => {
    const t = get().playhead;
    const times = get().layers.flatMap((l) => l.keyframes.map((k) => k.time)).filter((x) => x < t).sort((a, b) => b - a);
    if (times.length > 0) get().setPlayheadAndEvaluate(times[0]);
  },
  goToNextKeyframe: () => {
    const t = get().playhead;
    const times = get().layers.flatMap((l) => l.keyframes.map((k) => k.time)).filter((x) => x > t).sort((a, b) => a - b);
    if (times.length > 0) get().setPlayheadAndEvaluate(times[0]);
  },
}));

// Helpers (module scope)
function deepCopyStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.map((s) => ({
    id: s.id,
    color: s.color,
    size: s.size,
    comp: s.comp,
    points: s.points.map((p) => ({ x: p.x, y: p.y, p: p.p })),
  }));
}

function findKeyAtTime(layer: Layer, t: number, eps = 0.05) {
  return layer.keyframes.find((k) => Math.abs(k.time - t) <= eps);
}

function prevKeyframe(layer: Layer, t: number) {
  const keys = layer.keyframes.filter((k) => k.time <= t).sort((a, b) => b.time - a.time);
  return keys[0];
}

function evaluateLayersAtTime(layers: Layer[], t: number): Layer[] {
  // Evaluate layer by stepping strokes to prev keyframe and interpolating transform between prev/next
  return layers.map((l) => {
    const prev = prevKeyframe(l, t);
    const next = l.keyframes.filter((k) => k.time >= t).sort((a, b) => a.time - b.time)[0];
    let out: Layer = l;
    if (prev && prev.data && Array.isArray((prev.data as any).strokes)) {
      out = { ...out, strokes: deepCopyStrokes((prev.data as any).strokes as Stroke[]) };
    }
    const lt = (prev?.data as any)?.transform as { x: number; y: number; scale: number; rotation: number } | undefined;
    const rt = (next?.data as any)?.transform as { x: number; y: number; scale: number; rotation: number } | undefined;
    if (lt && rt && next && prev && next.time !== prev.time) {
      const a = (t - prev.time) / (next.time - prev.time);
      const lerp = (p: number, q: number) => p + (q - p) * a;
      out = {
        ...out,
        transform: {
          x: lerp(lt.x, rt.x),
          y: lerp(lt.y, rt.y),
          scale: lerp(lt.scale, rt.scale),
          rotation: lerp(lt.rotation, rt.rotation),
        },
      };
    } else if (lt) {
      out = { ...out, transform: { ...lt } };
    }
    return out;
  });
}
