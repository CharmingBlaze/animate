import React from 'react';
import { useEditor } from '../state/store';

export default function LayersPanel() {
  const {
    layers,
    activeLayerId,
    addLayer,
    removeLayer,
    renameLayer,
    reorderLayer,
    setActiveLayer,
    toggleLayerVisible,
    toggleLayerLocked,
    setLayerTransform,
  } = useEditor();

  const onDragStart = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    e.dataTransfer.setData('text/plain', String(index));
  };
  const onDropItem = (e: React.DragEvent<HTMLLIElement>, toIndex: number) => {
    const fromIndex = Number(e.dataTransfer.getData('text/plain'));
    if (!Number.isNaN(fromIndex) && fromIndex !== toIndex) {
      reorderLayer(fromIndex, toIndex);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <strong>Layers</strong>
        <button className="btn" onClick={() => addLayer()}>+ Add</button>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {layers.map((l, i) => (
          <li
            key={l.id}
            draggable
            onDragStart={(e) => onDragStart(e, i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDropItem(e, i)}
            className="btn"
            style={{
              display: 'grid',
              gridTemplateColumns: '28px 28px 1fr 28px 28px',
              alignItems: 'center',
              gap: 6,
              background: activeLayerId === l.id ? '#2f2f2f' : undefined,
            }}
            onClick={() => setActiveLayer(l.id)}
          >
            <button className="btn" title={l.visible ? 'Hide' : 'Show'} onClick={(e) => { e.stopPropagation(); toggleLayerVisible(l.id); }}>{l.visible ? '👁️' : '🚫'}</button>
            <button className="btn" title={l.locked ? 'Unlock' : 'Lock'} onClick={(e) => { e.stopPropagation(); toggleLayerLocked(l.id); }}>{l.locked ? '🔒' : '🔓'}</button>
            <EditableName name={l.name} onChange={(name) => renameLayer(l.id, name)} />
            <button className="btn" onClick={(e) => { e.stopPropagation(); reorderLayer(i, Math.max(0, i - 1)); }}>↑</button>
            <button className="btn" onClick={(e) => { e.stopPropagation(); reorderLayer(i, Math.min(layers.length - 1, i + 1)); }}>↓</button>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                x
                <input
                  className="btn"
                  style={{ width: 72 }}
                  type="number"
                  step={1}
                  value={l.transform?.x ?? 0}
                  onChange={(e) => { e.stopPropagation(); setLayerTransform(l.id, { x: parseFloat(e.target.value || '0') }); }}
                />
              </label>
              <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                y
                <input
                  className="btn"
                  style={{ width: 72 }}
                  type="number"
                  step={1}
                  value={l.transform?.y ?? 0}
                  onChange={(e) => { e.stopPropagation(); setLayerTransform(l.id, { y: parseFloat(e.target.value || '0') }); }}
                />
              </label>
              <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                scale
                <input
                  className="btn"
                  style={{ width: 60 }}
                  type="number"
                  step={0.01}
                  value={l.transform?.scale ?? 1}
                  onChange={(e) => { e.stopPropagation(); setLayerTransform(l.id, { scale: parseFloat(e.target.value || '1') }); }}
                />
              </label>
              <label className="badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                rot
                <input
                  className="btn"
                  style={{ width: 60 }}
                  type="number"
                  step={1}
                  value={l.transform?.rotation ?? 0}
                  onChange={(e) => { e.stopPropagation(); setLayerTransform(l.id, { rotation: parseFloat(e.target.value || '0') }); }}
                />
              </label>
              <button className="btn" onClick={(e) => { e.stopPropagation(); removeLayer(l.id); }}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EditableName({ name, onChange }: { name: string; onChange: (v: string) => void }) {
  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState(name);
  React.useEffect(() => setValue(name), [name]);
  if (!editing) return <div onDoubleClick={() => setEditing(true)} style={{ padding: '4px 6px' }}>{name}</div>;
  return (
    <input
      autoFocus
      className="btn"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => { setEditing(false); onChange(value || 'Layer'); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { (e.target as HTMLInputElement).blur(); } }}
    />
  );
}
