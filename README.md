# HAND DRIVE 3D — AI Hand Gesture Controlled 3D Racing Game

A real-time, webcam-controlled 3D racing simulator built with **Three.js**, **MediaPipe Tasks Vision (HandLandmarker)**, **WebGL**, **Web Audio API**, and **Vite**. Hold both hands in front of your webcam as if gripping a real steering wheel to steer, brake, and trigger nitro boost.

---

## Features

- **Real-Time AI Hand Tracking (`@mediapipe/tasks-vision`)**:
  - Live webcam preview (`getUserMedia()`) with 21-point hand landmark skeleton & rotating virtual steering wheel overlay.
  - Two-hand virtual steering wheel tilt + horizontal shift detection, with smooth single-hand and hand-loss fallback.
  - Pre-race neutral hand calibration (auto-locks when holding steady for 1.5s, or press `K` anytime).
  - Adjustable steering sensitivity, movement smoothing, and mirror mode.
  - Full keyboard backup controls always active.
- **6 Distinct 3D Driving Environments**:
  1. **City Highway** — Skyscrapers, streetlights, 4-lane expressway.
  2. **Mountain Road** — Golden-hour alpine ridges, pine forests, scenic curves.
  3. **Desert Highway** — Sand dunes, red rock mesas, cacti, dust particles.
  4. **Forest Road** — Dense woodland canopy, morning mist, drifting leaves.
  5. **Snow Road** — Snow-covered peaks, falling snow, slicker icy grip physics.
  6. **Night City** — Cyber-neon skyscrapers, glowing guardrails, active headlight beams.
- **6 Customizable 3D Vehicles**:
  - **Apex GT** (Sports Car)
  - **Veloce V12** (Lamborghini-style Supercar)
  - **Scuderia F8** (Ferrari-style Supercar)
  - **Bavaria M4** (BMW-style Sports Sedan)
  - **Skyline R-GT** (Nissan-style Racing Car)
  - **Titan 4x4** (Off-road SUV)
  - Each vehicle includes custom paint swatches, full color picker, toggleable neon underglow, rotating & steering wheels, headlights, dynamic brake lights, and an interactive cockpit steering wheel.
- **Driving Physics, Cameras & Audio**:
  - Smooth lateral grip, suspension roll & pitch, nitro boost, road boundaries, traffic AI, collision detection, and near-miss bonus combos.
  - Third-person chase camera with speed FOV warp + Driver Cockpit camera (`C`).
  - Procedural Web Audio engine sound synthesizer + effects.
  - Low / Medium / High graphics presets optimized for standard Windows laptops.

---

## Installation & Startup

### Prerequisites
- **Node.js** v18 or higher (`https://nodejs.org/`)
- A standard webcam (built-in laptop webcam or USB camera)
- Modern browser (Chrome, Edge, or Brave recommended for WebGL + MediaPipe GPU delegate)

### Quick Start
1. Unzip `hand-drive-3d.zip` and open a terminal inside the `hand-drive-3d` folder:
   ```bash
   cd hand-drive-3d
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open the local URL shown in your terminal (typically `http://localhost:5173`) and allow **Camera Permission** when prompted.

### Production Build
```bash
npm run build
npm run preview
```

---

## Controls

### Hand Gestures (Webcam)
| Gesture | Action |
| :--- | :--- |
| **Both Hands Level & Centered** | Drive Straight |
| **Tilt Virtual Wheel Left / Move Hands Left** | Steer Left |
| **Tilt Virtual Wheel Right / Move Hands Right** | Steer Right |
| **Open Palms** | Accelerate |
| **Both Hands Closed Fists** | Brake / Slow Down |
| **Thumbs Up** | Nitro Boost |

### Keyboard Backup Controls
| Key | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Steer Left / Right |
| `W` or `↑` | Accelerate |
| `S` / `↓` / `Space` | Brake |
| `Shift` | Nitro Boost |
| `C` | Toggle Chase / Cockpit Camera |
| `K` | Re-Calibrate Neutral Hand Position |
| `P` or `Esc` | Pause / Resume |
| `R` | Restart Race |

---

## Project Structure
```text
hand-drive-3d/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── src/
    ├── main.js                   # App controller, menus, HUD, calibration & input fusion
    ├── styles/
    │   └── main.css              # Dark neon glassmorphism UI & responsive HUD
    ├── data/
    │   ├── cars.js               # 6 vehicle specs & customization palettes
    │   └── locations.js          # 6 environment lighting, fog, weather & grip configs
    └── game/
        ├── HandTracker.js        # MediaPipe Tasks Vision HandLandmarker + webcam overlay
        ├── GameEngine.js         # Three.js WebGL renderer, cameras, traffic & scoring
        ├── CarBuilder.js         # Procedural 3D car & traffic vehicle builder
        ├── EnvironmentBuilder.js # Infinite recycled 3D road chunks & weather particles
        ├── PhysicsEngine.js      # Arcade-realistic steering, suspension & collisions
        └── AudioEngine.js        # Procedural Web Audio RPM engine & SFX synthesizer
```
