import { Application, Container, Graphics } from 'pixi.js';
import React, { useEffect, useRef } from 'react';
import { useEditor } from '../../state/store';

export default function PixiStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const { playhead, isPlaying, advancePlayhead } = useEditor();
  const lastTimeRef = useRef<number | null>(null);
  const appRef = useRef<Application | null>(null);

  // Init Pixi application (v8) using async init API
  useEffect(() => {
    let destroyed = false;
    let raf = 0;
    let resizeHandler: (() => void) | null = null;

    const setup = async () => {
      const canvas = canvasRef.current!;
      const app = new Application();
      await app.init({
        canvas,
        background: '#1a1a1a',
        antialias: true,
        resolution: devicePixelRatio,
        autoDensity: true,
      });
      if (destroyed) return;

      appRef.current = app;

      const stage = new Container();
      app.stage.addChild(stage);

      // Demo sprite: moving dot using playhead
      const dot = new Graphics();
      dot.circle(0, 0, 12);
      dot.fill(0x4cc9f0);
      stage.addChild(dot);

      const resize = () => {
        const rect = wrapperRef.current!.getBoundingClientRect();
        app.renderer.resize(rect.width, rect.height);
      };
      resize();
      resizeHandler = resize;
      window.addEventListener('resize', resize);

      const loop = (t: number) => {
        const last = lastTimeRef.current ?? t;
        const dt = (t - last) / 1000;
        lastTimeRef.current = t;

        if (isPlaying) {
          advancePlayhead(dt);
        }

        const rect = app.renderer.screen;
        const duration = 5; // demo seconds
        const ph = (app.ticker.lastTime / 1000) % duration; // independent progression for visual
        const x = (ph / duration) * rect.width;
        const y = rect.height / 2 + Math.sin(ph * Math.PI * 2) * 80;
        dot.position.set(x, y);

        app.renderer.render(app.stage);
        if (!destroyed) raf = requestAnimationFrame(loop);
      };

      raf = requestAnimationFrame(loop);
    };

    setup();

    return () => {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
      appRef.current?.destroy(true, { children: true });
      appRef.current = null;
    };
  }, [isPlaying, advancePlayhead]);

  return (
    <div ref={wrapperRef} className="canvasLayer">
      <canvas ref={canvasRef} />
    </div>
  );
}
