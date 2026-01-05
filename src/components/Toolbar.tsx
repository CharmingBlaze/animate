import React from 'react';
import { useEditor } from '../state/store';

export default function Toolbar() {
  const activeTool = useEditor((s) => s.activeTool);
  const setActiveTool = useEditor((s) => s.setActiveTool);
  const brush = useEditor((s) => s.brush);
  const setBrushSize = useEditor((s) => s.setBrushSize);
  const setBrushColor = useEditor((s) => s.setBrushColor);
  const onion = useEditor((s) => s.onionSkin);
  const setOnionSkinEnabled = useEditor((s) => s.setOnionSkinEnabled);
  const setOnionSkinCounts = useEditor((s) => s.setOnionSkinCounts);
  const gridSize = useEditor((s) => s.gridSize);
  const setGridSize = useEditor((s) => s.setGridSize);
  const showGizmo = useEditor((s) => s.showGizmo);
  const setShowGizmo = useEditor((s) => s.setShowGizmo);
  const showGrid = useEditor((s) => s.showGrid);
  const setShowGrid = useEditor((s) => s.setShowGrid);
  const snapToGrid = useEditor((s) => s.snapToGrid);
  const setSnapToGrid = useEditor((s) => s.setSnapToGrid);

  return (
    <div className="toolbar" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        className={`btn${activeTool === 'select' ? ' active' : ''}`}
        onClick={() => setActiveTool('select')}
      >
        Select
      </button>
      <button
        className={`btn${activeTool === 'brush' ? ' active' : ''}`}
        onClick={() => setActiveTool('brush')}
      >
        Brush
      </button>
      <button
        className={`btn${activeTool === 'eraser-stroke' ? ' active' : ''}`}
        onClick={() => setActiveTool('eraser-stroke')}
      >
        Eraser
      </button>
      <button
        className={`btn${activeTool === 'eraser-pixel' ? ' active' : ''}`}
        onClick={() => setActiveTool('eraser-pixel')}
      >
        Pixel Eraser
      </button>

      <div style={{ width: 1, height: 24, background: '#333', margin: '0 6px' }} />

      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Size
        <input
          type="range"
          min={1}
          max={64}
          value={brush.size}
          onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
        />
        <span>{brush.size}</span>
      </label>

      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Color
        <input
          type="color"
          value={brush.color}
          onChange={(e) => setBrushColor(e.target.value)}
        />
      </label>

      <div style={{ width: 1, height: 24, background: '#333', margin: '0 6px' }} />

      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Onion
        <input
          type="checkbox"
          checked={onion.enabled}
          onChange={(e) => setOnionSkinEnabled(e.target.checked)}
        />
        Prev
        <input
          type="number"
          min={0}
          max={5}
          value={onion.prev}
          onChange={(e) => setOnionSkinCounts(parseInt(e.target.value || '0', 10), onion.next)}
          style={{ width: 48 }}
        />
        Next
        <input
          type="number"
          min={0}
          max={5}
          value={onion.next}
          onChange={(e) => setOnionSkinCounts(onion.prev, parseInt(e.target.value || '0', 10))}
          style={{ width: 48 }}
        />
      </label>

      <div style={{ width: 1, height: 24, background: '#333', margin: '0 6px' }} />

      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Grid
        <input
          type="number"
          min={0}
          step={1}
          value={gridSize ?? 0}
          onChange={(e) => setGridSize(parseInt(e.target.value || '0', 10))}
          style={{ width: 64 }}
        />
      </label>
      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Show
        <input type="checkbox" checked={!!showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
      </label>
      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Snap
        <input type="checkbox" checked={!!snapToGrid} onChange={(e) => setSnapToGrid(e.target.checked)} />
      </label>

      <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        Gizmo
        <input
          type="checkbox"
          checked={!!showGizmo}
          onChange={(e) => setShowGizmo(e.target.checked)}
        />
      </label>
    </div>
  );
}
