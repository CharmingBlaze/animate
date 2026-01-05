ARCHITECTURE.md
System Architecture for the Tablet‑First Animation & Creative Editor
🏛️ High‑Level Overview
This project is a modular, Konva‑powered creative editor designed for tablets and desktop.
It combines:

A drawing engine (brush, eraser, pixel eraser)

A node-based canvas (images, text, shapes, strokes)

A layer system

A timeline animation system

A keyframe evaluator

A gesture engine

A Zustand state store

A React UI shell (toolbar, panels, timeline, inspector)

The architecture is intentionally data‑driven, tool‑agnostic, and extensible, enabling future features like plugins, scenes, audio tracks, and procedural animation.

1. Core Technologies
Layer	Technology	Purpose
UI Framework	React	Component structure, rendering, UI panels
Canvas Engine	Konva + react‑konva	High‑performance drawing, nodes, transforms
State	Zustand	Centralized editor state, timeline state, undo/redo
Timeline	SVG	Keyframes, ruler, scrubbing, clips
Gestures	Pointer Events	Pinch zoom, pan, double‑tap reset
Animation	requestAnimationFrame	Playback loop, scrubbing updates
Undo/Redo	Snapshot stack	History of editor states
2. State Architecture (Zustand)
The editor uses a single global store (useEditor) with modular sub‑states:

2.1 Canvas State
layers[]

activeLayerId

strokes[] per layer

nodes[] (future: images, text, shapes)

cameraX, cameraY, zoom

evaluatedLayers (for playback)

2.2 Tool State
activeTool (brush, eraser, pixelEraser, select, text, shape)

brush settings (size, color, smoothing)

eraser settings

selection (selectedStrokeIds, selectedNodeIds)

2.3 Timeline State
playhead

duration

isPlaying

keyframes[] per layer

setPlayheadAndEvaluate()

evaluateLayersAtTime()

2.4 Gesture State
Pointer tracking

Gesture mode (draw, pan, pinch)

Double‑tap detection

2.5 History State
past[]

future[]

undo(), redo()

Batched brush strokes

3. Rendering Architecture (Konva)
The canvas is rendered through a single <Stage> with multiple layers:

Code
Stage
 ├── OnionSkinPrevLayer
 ├── BaseLayers (one per editor layer)
 │     └── Strokes + Nodes
 ├── SelectionLayer
 ├── DrawingOverlayLayer (live brush strokes)
 └── OnionSkinNextLayer
3.1 Stage
Only transform container (scale + translation)

Handles wheel zoom + gesture transforms

3.2 Layers
Each editor layer maps to a Konva <Layer>:

Visibility

Opacity

Blend mode

Locked state

3.3 Nodes
Each stroke or object is rendered as a Konva node:

Line for strokes

Image for image nodes

Text for text nodes

Rect, Circle, etc. for shapes

3.4 Selection
Highlight via outline or glow

Transformer for nodes (scale/rotate)

4. Timeline Architecture (SVG)
The timeline is rendered separately from Konva using SVG for crispness and performance.

Code
TimelineRoot
 ├── TimelineHeader (ruler)
 ├── TrackList (left)
 └── TimelineGrid (right)
       ├── Keyframes
       ├── Clips (future)
       ├── Playhead
       └── SelectionOverlay
4.1 Keyframe Interactions
Click to add

Drag to move

Alt+click to delete

Snap to 0.1s

Scrubbing updates playhead

4.2 Playback
requestAnimationFrame loop

Advances playhead

Calls setPlayheadAndEvaluate

Loops at duration

4.3 Evaluation
evaluateLayersAtTime(layers, t) returns a snapshot of layer states at time t.

Currently:

Step-to-previous-keyframe
Future:

Interpolation

Easing curves

Multi-property tracks

5. Evaluation Engine
The evaluation engine is responsible for rendering the correct canvas state at any time t.

5.1 Step Evaluation (Current)
For each layer:

Find previous keyframe

Use its snapshot of strokes

If none, use current strokes

5.2 Future: Interpolation
For transformable nodes:

Position

Rotation

Scale

Opacity

Interpolation will use:

Linear

EaseIn/EaseOut

Custom Bezier curves

6. Gesture Engine
A unified gesture handler built on Pointer Events:

6.1 Modes
Single‑finger draw

Single‑finger select

Two‑finger pan

Two‑finger pinch zoom

Double‑tap reset

6.2 Conflict Resolution
If 2 fingers → always pan/zoom

If 1 finger + brush → draw

If 1 finger + eraser → erase

If 1 finger + select → hit‑test/select

7. Undo/Redo Architecture
7.1 Snapshot Model
Each history entry contains:

Layers

Keyframes

Playhead

7.2 Batching
Brush strokes are batched into one entry

Drag‑move selection is batched

7.3 Commands (Future)
Move toward command‑based undo:

AddNode

MoveNode

DeleteNode

ChangeProperty

AddKeyframe

MoveKeyframe

8. Extensibility
The architecture is designed for future expansion:

8.1 Node Types
Strokes

Images

Text

Shapes

Groups

Procedural nodes (particles, camera shake)

8.2 Tracks
Drawing tracks

Transform tracks

Audio tracks

Event tracks

8.3 Plugins (Future)
Tools and nodes can be registered dynamically:

Tool behavior

Inspector UI

Node rendering

Timeline tracks

9. Directory Structure
Code
src/
 ├── state/
 │     └── store.ts
 ├── canvas/
 │     ├── KonvaStage.tsx
 │     ├── nodes/
 │     └── tools/
 ├── timeline/
 │     ├── Timeline.tsx
 │     ├── TrackList.tsx
 │     └── TimelineGrid.tsx
 ├── panels/
 │     ├── LayersPanel.tsx
 │     ├── InspectorPanel.tsx
 │     └── AssetPanel.tsx
 ├── ui/
 │     ├── Toolbar.tsx
 │     └── Layout.tsx
 └── utils/
       ├── gestures.ts
       ├── evaluation.ts
       └── math.ts
10. Design Principles
Tablet-first: gestures, large hit targets, fluid interactions

Data-driven: timeline and canvas reflect state, not UI hacks

Extensible: new tools, nodes, tracks can be added cleanly

Deterministic: evaluation engine produces consistent results

Separation of concerns:

Konva handles rendering

SVG handles timeline

Zustand handles state

React handles UI

11. Future Directions
Audio tracks (WaveSurfer integration)

Video clips

Graph editor for easing

Scene manager

Export panel (PNG, GIF, sequence)

Plugin API

Cloud sync

Collaboration