PROJECT‑VISION.md
A Modern, Tablet‑First 2D Animation & Creative Editor
🎯 Overview
This project is a tablet‑friendly, Konva‑powered creative editor that blends:

Frame‑by‑frame drawing

Keyframe animation

Timeline sequencing

Image, text, and shape editing

Touch‑native gestures

Layer‑based composition

The goal is to deliver a tool that feels as intuitive as Procreate, as structured as Polotno, and as expressive as Adobe Animate, while remaining fully web‑based and open for extension.

🚀 Core Pillars
1. Canvas Editing (Konva‑Driven)
Brush tool with pressure sensitivity

Stroke eraser (hit‑test)

Pixel eraser (destination-out)

Selection + drag‑move

Transformer support (scale/rotate)

Layer visibility, locking, opacity, blend modes

Onion skin (prev/next frames)

2. Touch‑Native Interaction
Pinch‑to‑zoom

Two‑finger pan

Double‑tap to reset camera

Gesture conflict resolver (draw vs pan vs select)

3. Timeline Animation
SVG timeline with:

Keyframe dots

Drag‑move keyframes

Add/delete keyframes

Scrubbing

Playhead

Playback via requestAnimationFrame

Evaluated rendering:

Step‑to‑previous‑keyframe

Future: interpolation for transforms

Looping playback

4. Undo/Redo
Snapshot‑based history

Batched brush strokes

Ctrl+Z / Ctrl+Shift+Z support

🧩 Polotno‑Inspired Features (In Progress)
Asset Panel
Image upload

URL import

Drag‑to‑canvas placement

Asset thumbnails

Inspector Panel
Contextual properties for:

Strokes

Images

Text

Shapes

Position, rotation, scale

Opacity, blend mode

Stroke width, color, smoothing

Node Types
StrokeNode (existing)

ImageNode

TextNode

ShapeNode (rect, circle, star, polygon)

Scene System
Multiple scenes/pages

Each with its own layers + timeline

Export
PNG/JPG frame export

GIF / image sequence (future)

Resolution presets

🏗 Architecture
State Management (Zustand)
Layers

Strokes

Nodes (future)

Timeline state

Keyframes

Evaluated layers

Tools

Gestures

History stack

Rendering (Konva)
Stage is the single transform container

Per‑layer <Layer>

Drawing overlay layer

Selection outlines

Onion skin layers

Evaluated vs live layers

Timeline (SVG)
Independent from Konva

Pixel‑to‑time mapping

Keyframe hitboxes

Drag interactions

Scrubbing → evaluation → canvas update

🧠 Evaluation Engine
Current
Step evaluation:

At time t, find previous keyframe

Use its snapshot of strokes

If none, use current layer state

Future
Interpolation for:

Position

Rotation

Scale

Opacity

Easing curves

Graph editor

🛣 Roadmap
Phase 1 — Polotno‑Level Editing
Asset panel

Image nodes

Text nodes

Shape nodes

Inspector panel

Snap‑to‑grid + alignment guides

Phase 2 — Advanced Animation
Transform channels

Multi‑property tracks

Inline easing curves

Graph editor

Audio tracks (WaveSurfer integration)

Phase 3 — Workflow Polish
Scene manager

Export panel

Timeline resizing

Keyframe navigation buttons

Loop toggle

Phase 4 — Extensibility
Plugin system for tools + nodes

Custom brushes

Procedural events (camera shake, particles)