# Zen Escape Island 3D

An ultra-peaceful, photorealistic tropical sanctuary rendered in real time with **Three.js**, **WebGL2**, **React**, **TypeScript**, **Vite**, and custom **GLSL** shaders.

The island is a complete, explorable 3D world: a three-tier waterfall feeding a clear koi lagoon, a mossy seated Buddha in a lantern-lit stone alcove, a banyan treehouse with a full interior, a playable table-tennis deck, a bamboo chess pavilion with legal chess moves, a pier with a bobbing rowboat, a beach fire pit, a hammock, torii paths, wildlife, and a living coral reef beneath the ocean.

## Highlights

- **Photoreal rendering pipeline** — `THREE.WebGLRenderer` with `antialias`, `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap`, an HDR environment map generated with `PMREMGenerator`, and a custom Rayleigh/Mie-inspired sky shader.
- **Post-processing** — `EffectComposer` with subtle `UnrealBloomPass`, a custom filmic grade / underwater grade pass, `OutputPass`, and custom FXAA. Vignette, chromatic shimmer, and animated water wobble are handled in GLSL.
- **Time of Day** — Sunrise, Golden Hour, Twilight, and Starry Night. The slider changes sun position, sky gradients, clouds, stars, water reflections, exposure, bloom, fog, lantern glow, fireflies, and night ambience.
- **Procedural PBR textures** — Canvas-generated albedo, normal, roughness, detail, and caustics textures for sand, grass, volcanic rock, mossy stone, wood, bamboo, marble, fabric, and water caustics. No external asset downloads are required.
- **Procedural soundscape** — Web Audio API layers for rolling surf, waterfall rush, breeze through leaves, synthesized bird chirps, night crickets, and an underwater low-pass rumble. Sound starts muted until the user opts in.
- **Instancing** — `InstancedMesh` drives grass blades, wildflowers, pebbles, fallen leaves/petals, kelp, coral colonies, and three reef-fish schools.

## The Island

### Waterfall & Koi Lagoon
A multi-tiered rock cliff feeds three animated GLSL cascades into the lagoon. The waterfall shader combines scrolling foam streaks, velocity distortion, alpha edge fade, splash rings, and drifting mist particles. Koi glide on looping paths under the clear water, among lotus pads and blossoms.

### Serene Buddha Sanctuary
A procedurally sculpted seated Buddha sits in a weathered stone alcove beside the waterfall, framed by bamboo groves. The statue includes lotus throne petals, crossed legs, robe sash, arms in the lap, facial features, hair curls, ushnisha, halo rings, and moss patches. Warm stone lanterns, incense smoke, and fallen frangipani petals complete the scene.

### Treehouse Interior
A massive banyan supports an open-air treehouse reached by a winding wooden staircase with rope rails. Inside are a cozy bed with warm linens, a woven rug, a stocked bookshelf, a desk with a glowing laptop and journal, potted plants, hanging pendant lights, sheer curtains, and wide open panoramic windows.

### Table Tennis Deck
A shaded teak deck overlooking the ocean holds a correctly proportioned table, net grid, two paddles, and a ball. Selecting **Table Tennis** starts a forgiving rally: move the pointer to guide the paddle and click for a gentle return. Leaves the rally running as a calm ambient loop when you explore elsewhere.

### Chess Pavilion
A breezy bamboo gazebo with swaying sheer curtains and floor cushions surrounds a walnut-and-marble table. All 32 wooden pieces are individually modeled (pawn, rook, knight, bishop, queen, king). Tap a piece, then a highlighted square to move. Legal move validation includes check, checkmate, stalemate, castling, and pawn promotion. Each move plays a synthesized wooden clack.

### Beach Pier, Fire Pit & Hammock
A plank pier with rope rails and lanterns reaches over the turquoise shallows; a moored rowboat bobs gently beside it. A stone-ringed beach fire pit throws embers and warm light at twilight, and a linen hammock sways between two leaning palms.

### Underwater Reef
Choose **Underwater** for a seamless dive transition. Beneath the surface you will find:

- Deep teal exponential fog and an underwater post-process grade.
- Animated crepuscular god rays piercing down from the surface.
- Projected, scrolling caustics across the sandy seabed.
- Instanced staghorn corals, brain corals, sea fans, tube sponges, and shader-swayed kelp.
- Plankton, rising bubbles, sea turtles, manta rays, and three schools of reef fish.
- Shimmering Snell's window and an undulating ocean surface when looking up.

### Wildlife
Macaws and seagulls circle overhead on thermal paths. Deer graze in the grassy clearing, rabbits hop between flowers, butterflies flutter around wildflowers, and fireflies emerge at dusk. Reef fish, sea turtles, and manta rays animate along smooth looping paths below the water.

## Controls

| Action | Control |
| --- | --- |
| Orbit the camera | Drag |
| Zoom | Mouse wheel / pinch |
| Pan | Right-drag / two-finger drag |
| Switch viewpoints | Bottom glass dock |
| Time of Day | Sliders button → Time of day |
| Toggle soundscape | Speaker button or control panel switch |
| Quality | Sliders button → Render quality (Balanced / Ultra) |
| Zen Mode | Eye button — hides the entire interface |
| Exit Zen Mode | Small Exit Zen button, or `Esc` |
| Table Tennis | Select Table Tennis; move pointer to guide paddle, click for a gentle return |
| Chess | Select Chess Pavilion; tap a piece, then a glowing destination square |
| Underwater | Select Underwater in the dock, or Underwater again to surface |

### Camera Waypoints

1. **Overview** — a wide establishing view of the whole sanctuary.
2. **Waterfall & Buddha** — the cascades, koi lagoon, and stone sanctuary.
3. **Treehouse** — a smooth transition into the panoramic interior.
4. **Table Tennis** — the teak beachfront deck.
5. **Chess Pavilion** — a close view of the board.
6. **Beach Pier** — the pier, rowboat, and shoreline.
7. **Underwater** — the coral reef beneath the surface.

Orbit controls use damped motion and are clamped against the island height field, the ocean surface, the treehouse floor, and the seabed so the camera never clips unintentionally through terrain.

## Local Setup

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`).

### Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

The production bundle is written to `dist/`.

## Deploying to Vercel

This repository is ready for one-click import on Vercel. `vercel.json` already configures:

- Vite framework detection, build command, and output directory.
- SPA rewrites so every route resolves to `index.html`.
- Long-lived immutable caching for hashed assets in `/assets/*`.
- Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`.

### Option A — Vercel Dashboard (one-click import)

1. Go to [vercel.com/new](https://vercel.com/new).
2. Import this GitHub repository.
3. Leave the detected settings as-is (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
4. Click **Deploy**.

### Option B — Vercel CLI

```bash
npm i -g vercel
vercel
# production
vercel --prod
```

No environment variables are required.

## Project Structure

```
.
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json
├── vite.config.ts
├── .github/workflows/ci.yml
└── src
    ├── App.tsx
    ├── main.tsx
    ├── styles.css
    ├── types.ts
    ├── audio
    │   └── Soundscape.ts
    ├── components
    │   ├── ControlPanel.tsx
    │   ├── Icons.tsx
    │   ├── LoadingScreen.tsx
    │   └── WaypointDock.tsx
    ├── scene
    │   ├── AmbientProps.ts
    │   ├── Buddha.ts
    │   ├── Chess.ts
    │   ├── Environment.ts
    │   ├── IslandScene.ts
    │   ├── PierBoat.ts
    │   ├── TableTennis.ts
    │   ├── Terrain.ts
    │   ├── Treehouse.ts
    │   ├── Underwater.ts
    │   ├── Water.ts
    │   ├── Waterfall.ts
    │   └── Wildlife.ts
    ├── shaders
    │   ├── fire.ts
    │   ├── particles.ts
    │   ├── post.ts
    │   ├── sky.ts
    │   ├── underwater.ts
    │   ├── water.ts
    │   └── waterfall.ts
    └── utils
        ├── geometry.ts
        ├── materials.ts
        ├── noise.ts
        ├── particles.ts
        ├── proceduralTextures.ts
        ├── terrain.ts
        └── vegetation.ts
```

## Performance Notes

- **Balanced** is the default and targets smooth mobile performance with a capped pixel ratio and 2048px sun shadows.
- **Ultra** unlocks a higher pixel ratio, 4096px shadows, and softer bloom detail.
- Geometry and texture budgets are chosen at startup from the quality preset.
- The underwater ecosystem, god rays, and particles are hidden until the dive begins.
- All generated resources are disposed when the React component unmounts, and the renderer resizes with the window.

## Browser Support

Requires a modern browser with WebGL2 and Web Audio API support (iOS Safari 16+, Chrome, Edge, Firefox, Safari). Sound is intentionally silent until the user taps the speaker button or enables it from the control panel.

## License

This project is provided as-is for personal and commercial use. Third-party packages retain their own licenses (Three.js — MIT, React — MIT, Vite — MIT).


## Landscape assets

Bundled CC0 assets from Poly Haven: Kloofendal 48d Partly Cloudy (Pure Sky), Rock Face 03, Coast Sand 01 and Wood Table 001. Water normals from the Three.js examples (`textures/waternormals.jpg`).
