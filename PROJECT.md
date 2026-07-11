# Project Documentation: Remix3 - Advanced 3D Model Viewer

This document outlines the architecture, current state, file definitions, and development roadmap of the **Remix3: 3D Model Viewer** application to facilitate seamless continuation of development in future sessions.

---

## 🚀 Project Overview

**Remix3** is a high-performance, web-based 3D model viewer powered by **React**, **Three.js**, and **Tailwind CSS**. It is designed to allow users to import, organize, view, and manipulate 3D models (primarily FBX files and procedural mesh generators) with extensive visual rendering controls, custom shader-based particle systems, and structural organization.

### Key Capabilities
1. **Dynamic 3D Loader Engine**: Scans assets automatically and allows manual file system uploads, utilizing `FBXLoader` and standard fallback mesh builders.
2. **Flexible Rendering Styles**: Supports multiple rendering modes (Shaded, Wireframe, Vertices, and hybrid overlays).
3. **Advanced Transform Control**: Real-time position, rotation, and scale modifiers.
4. **Scene & Movement Automation**: Auto-rotation on individual axes (X, Y, Z), LFO (Low-Frequency Oscillator) effects for positional/rotation sweeps, and coordinate system markers.
5. **High-Fidelity Point Cloud System**: Custom GPU vertex shaders, dynamic particle generation (up to 100,000 vertices), gradient color texture mapping, noise generation, bloom/glow filters, and directional dispersal animations.
6. **Virtual Directory Organizer**: Sidebar navigation with collapsible nested folders, file categorization, search filtering, and drag-and-drop movement.
7. **Undo/Redo History**: Full Ctrl+Z snapshot stack tracking all transform, movement, and visual settings.

---

## 📂 Complete File & Directory Structure

```text
/
├── .env.example             # Template for API keys and environment variables
├── .gitignore               # Excluded git tracks (e.g., node_modules, build outputs)
├── index.html               # Main HTML wrapper with custom scripts and layouts
├── metadata.json            # AI Studio Applet configuration (Permissions, name, capabilities)
├── package.json             # NPM dependencies, scripts (React, Three, Lucide, Tailwind, Vite)
├── tsconfig.json            # TypeScript build configuration
├── vite.config.ts           # Vite config with custom plugins to scan FBX assets and serve folders
├── PROJECT.md               # [THIS FILE] Project state transfer and developer handoff documentation
│
├── assets/
│   └── 3d assets/           # Local FBX files stored as preloaded assets
│       ├── 1.LuckyCoinFrog.fbx
│       └── firecracker.fbx
│
└── src/
    ├── App.tsx              # Application shell, state management, color helpers, and sidebar layout
    ├── assetsList.json      # JSON manifest file listing preloaded asset files
    ├── index.css            # Global stylesheet compiling Tailwind CSS v4 and custom style elements
    ├── main.tsx             # Standard React entrypoint mounting the application shell
    ├── types.ts             # Core TypeScript type definitions (ModelType, FolderItem, MovementSettings, etc.)
    └── components/
        └── ThreeViewer.tsx  # Core WebGL viewer managing rendering logic, loaders, and custom shaders
```

---

## 🛠️ Deep Dive into Core Modules

### 1. `src/types.ts`
Establishes the data structures and strict typing across the app:
* `ModelType`: `'glb' | 'fbx'`
* `FolderItem` & `FileItem`: Models supporting virtual directory operations.
* `ViewMode`: `'shaded' | 'wireframe' | 'vertices' | 'shaded+wireframe' | 'all'`
* `CameraAngle`: `'perspective' | 'front' | 'side' | 'top'`
* `MovementSettings`: Properties containing:
  - `autoRotateEnabled`: Individual auto-rotation toggle.
  - `autoRotateAxis`: Axis of auto-rotation (`'x' | 'y' | 'z'`).
  - `autoRotateSpeed`: Rotation rate multiplier.
  - `showCoordinateSystem`: Individual local axes helper toggle.
  - `lfoEnabled`: Toggle for positional floating.
  - `lfoFrequency` & `lfoAmplitude`: Speed and wave-height settings of the LFO.
* `ModelTransform`: Translational coords, scale factors, and Euler angles.

### 2. `src/components/ThreeViewer.tsx`
The primary canvas wrapper wrapping the WebGL renderer:
* **Asset Load Managers**: Integrates `FBXLoader` to parse binary files. Automatically handles coordinate center corrections.
* **Camera Management**: Supports Perspective setups and dynamic projection alignments for multi-angle viewports (Front, Side, Top).
* **Render Loop**: 
  - Dynamic delta-time step calculations for frame-rate independent animations.
  - Process local-axes rotates and LFO phase angle computations dynamically.
  - Custom vertex shaders handle real-time noise transformations, glow/intensity calculation, and dispersal progress interpolations directly on the GPU.
* **Control Sync**: Synchronizes transforms (position, scale, rotation) dynamically from parent React state refs to scene meshes without causing performance-degrading state re-renders.

### 3. `src/App.tsx`
Handles state orchestration, visual panel layouts, sidebars, color space conversions (HEX, RGB, HSV, HSL), and history trackers:
* Controls visual rendering toggles (shaded, wireframe, vertices, grid, ambient controls).
* Contains the Drag-and-Drop and File Explorer managers.
* Manages the Ctrl+Z `history` snapshot stack to save and restore left panel configurations.

---

## 📈 Project Status & Accomplishments

* **Preloaded Asset Recovery**: Fixed `/src/assetsList.json` loading error, listing current FBX files in `assets/3d assets/` to be displayed dynamically in the initial model files list.
* **Firecracker Configuration**: Tailored default dimensions and rotations (Scale: `0.04`, Position `X: 75, Y: 2, Z: 0`, Rotation `X: -7.5, Y: 0, Z: 7.5`) specifically for `firecracker.fbx` so it displays perfectly on load.
* **Complex Point Cloud Shader System**:
  - Shader program integrating multi-stop color gradients.
  - Dynamic LCG pseudo-random hash algorithm inside vertex shader for custom particle noise.
  - Dispersal controls with radius and height bounds.
  - Dual blur filters (Gaussian & custom blend filters).
* **Three.js Deprecation Fix**: Successfully addressed the `THREE.Clock` deprecation warning by removing unused clock references and switching to custom tick delta calculation using modern performance-timestamp measures.
* **Type Safety & Build Integrity**: Fully verified with typescript linter (`tsc --noEmit`) and compiled via `npm run build` completely error-free.

---

## ⚠️ Core Rotation Logic Analysis (Handoff Phase)

In the current version, a synchronization conflict exists between **"全局旋转" (Global Rotation)** and **"物体自转设置" (Single Model Auto-Rotation)**.

### The Conflict:
Turning on "物体自转设置" for a single model triggers the "全局旋转" switch to automatically toggle on if there is only one file loaded in the project.

### Technical Cause:
1. **Derived State Matching**: In `src/App.tsx`, `globalRotateEnabled` is implemented as a calculated derived variable:
   ```typescript
   const globalRotateEnabled = files.length > 0 && files.every((f) => {
     const settings = movementMap[f.id];
     return settings ? settings.autoRotateEnabled : false;
   });
   ```
2. **Single-file Identity**: When there is only **one** file in the project workspace (which is the default startup state with `'lucky-coin-frog'`), the condition `files.every(...)` evaluates exclusively for this single file.
3. If this single model's `autoRotateEnabled` is checked, `files.every` instantly becomes `true`.
4. As a result, `globalRotateEnabled` becomes `true`, making the "全局旋转" checkbox (which has its checked property bound to `globalRotateEnabled`) display as `ON`. This links the two concepts together unexpectedly for the user.

### Proposed Solutions for Next Stage:
1. **Decoupled States (Recommended)**:
   Convert `globalRotateEnabled` into an independent React state variable rather than a derived property:
   ```typescript
   const [globalRotateEnabled, setGlobalRotateEnabled] = useState(false);
   ```
   - When "全局旋转" is checked, it forces all models to turn on their auto-rotations in the `movementMap`.
   - When a user changes an individual model's "物体自转设置", it only affects that model's setting and does NOT touch or derived-sync with the separate `globalRotateEnabled` state.
2. **Threshold Constraint**:
   If a derived state is preferred, alter the logic to only derive `true` when there are multiple files active:
   ```typescript
   const globalRotateEnabled = files.length > 1 && files.every((f) => movementMap[f.id]?.autoRotateEnabled);
   ```
   This prevents single-file scenarios from triggering the global switch display.

---

## 🗺️ Roadmap / Future Continuation

For the next development cycle, consider building:
1. **Rotation Logic Decoupling**: Implement one of the proposed solutions above to separate global scene rotation or overall toggles from individual model states.
2. **GLB/GLTF Loader Integration**: Add a secondary loader to `ThreeViewer.tsx` via `GLTFLoader` to natively load lightweight `.gltf` and `.glb` files alongside `.fbx`.
3. **State Persistence**: Bind the folder structure, uploaded files (converted to Base64/IndexedDB), and lighting settings to browser `localStorage` or Firestore so progress is preserved across refreshes.
4. **Advanced Lighting Panel**: Add Directional / Ambient light controls with full color palette selectors (utilizing the built-in HSL/HSV helpers).
5. **Animation Playback**: Expose timeline sliders if an imported FBX model has skeletal animations.
