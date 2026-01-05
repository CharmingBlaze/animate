import React from 'react';
import Editor from './editor/Editor';
import Toolbar from './components/Toolbar';
import Timeline from './components/Timeline';
import { useEditor } from './state/store';
import LayersPanel from './components/LayersPanel';

export default function App() {
  const { width, height, setViewport, undo, redo } = useEditor();

  React.useEffect(() => {
    const onResize = () => setViewport(window.innerWidth, window.innerHeight - 140);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [setViewport]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      if (!isCtrl) return;
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return (
    <div className="app">
      <header className="header">
        <strong>Animate</strong>
        <span className="badge">{width}×{height}</span>
        <div style={{ marginLeft: 'auto' }}>
          <Toolbar />
        </div>
      </header>

      <main className="main">
        <Editor />
        <aside className="sidebar">
          <LayersPanel />
        </aside>
      </main>

      <footer>
        <Timeline />
      </footer>
    </div>
  );
}
