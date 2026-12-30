# Mini Open-World Sandbox (Phase 3 — Vehicles)

A stylized 2.5D open-world sandbox town built with **HTML5, CSS3, Vanilla JavaScript (ES6+), Three.js, Vite, and LocalStorage** — zero frameworks, zero TypeScript, zero backend servers.

## How to Run Locally

```bash
npm install
npm run dev
```

Open the localhost URL shown in your terminal (typically `http://localhost:5173`).

To create a production build:

```bash
npm run build
npm run preview
```

## Controls

| Key | Action |
|-----|--------|
| `WASD` / Arrow Keys | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| `E` | Interact / Inspect / close dialogue |
| `1`–`3` or click | Choose a dialogue reply |
| `M` | Toggle Full World Map |
| `Escape` | Pause / Menu |
| Right-Click Drag | Rotate Third-Person Camera |
| Mouse Wheel | Zoom Camera |

## Phase 3 Contents

- Drive the **Red Sedan** (quick) and the **Teal Van** (slower, wider turns): `E` enter/exit, `W`/`S` drive, brake and reverse, `A`/`D` steer.
- Vehicle tuning lives in `src/data/vehicles.js`. Parked positions are saved (optional `vehicles` field).
- Porch roofs are solid from below and from the side (Bug #001).
- Front wheels steer and all wheels roll; rear-axle steering with slight body lean.
- Soft contact shadows under vehicles, buildings, trees and posts.

## Phase 2 Contents

- **Four residents** (Toby, Dot, Gus, Marina) with their own colors, size, pace and patrol route.
- **Branching dialogue** with a different greeting once you have met someone.
- **Moving collision** kept separate from static world collision; residents wait if you block them.
- Residents freeze on pause, menu, map and dialogue. Who you have met is saved (optional `npcs` field; older saves still load).
- Tune residents in `src/data/npcs.js`.

## Phase 1 Contents

- **Three.js 2.5D low-poly town:** Intersecting main roads, yellow centerlines, zebra crosswalks, elevated sidewalks, **Mini Mart** with awning & vending machines, parked **red low-poly sedan**, **suburban house** with wooden picket fence & mailbox, **park** with tiered fountain, benches & colorful faceted trees (emerald, autumn orange, gold, cherry-blossom pink), **gas station**, mid-rise commercial district with fire escapes, coastal boardwalk, sandy **beach**, wooden pier, palm trees, animated ocean, drifting low-poly clouds, and soft directional sun shadows.
- **2D-inspired animated player & park NPC:** Procedural inked cartoon sprite sheets with front, back, and side walk/idle/jump frames, grounding shadows, jump squash-and-stretch, and sprint dust puffs.
- **Responsive movement & sliding collisions:** Circle-vs-AABB wall sliding, smooth sidewalk/porch/boardwalk/beach ground height transitions, coyote time, jump buffering, and world boundary clamping.
- **Cohesive indie HTML/CSS UI:** Live 3D town behind Main Menu (`New Game`, `Continue`, `Settings`, `Controls`), health & money HUD, live world-driven circular **Minimap**, toggleable full **World Map**, Pause Menu, and LocalStorage save/load for player position, money, health, and settings.
- **Stub modules ready for future phases:** `Vehicle.js` (drivable physics in Phase 3), `Mission.js` & `Inventory.js` (Phase 4), and `DayNight.js` (full cycle in Phase 5).
