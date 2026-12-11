# AI Manager Hub — Vertical Slice Production Brief v1.0

## Purpose
Build the first production-quality, interactive room for AI Virtual Office. This is the quality benchmark for the remaining office. The approved owner reference and generated full-office concept are the visual direction; do not treat either image as a finished 3D asset.

## Visual target
- Polished miniature office simulation, three-quarter isometric cutaway.
- Warm ivory architecture, clear glass partitions, light stone floor, oak furniture.
- Emerald lighting accents with restrained warm gold practical lights.
- Cute anime-inspired chibi character with a readable face and coherent proportions.
- Premium, warm, tidy, lived-in workspace. Avoid the primitive low-poly blockout appearance.

## Room composition
1. Curved central command desk with a clear front-facing opening.
2. Three or more monitors with distinct dashboard/code/status content.
3. Manager chair and a seated working position.
4. Large status wall behind the desk, showing abstract task lanes and activity indicators.
5. Side storage, a small shelf, desk accessories and indoor plants.
6. Glass partitions that preserve visibility from the overview camera.
7. Room plaque reading "AI Manager".
8. Emerald floor accent under the command desk, subtle rather than neon-heavy.

## AI Manager character
- Chibi anime 3D, oversized expressive head and compact body.
- Emerald/forest-green work outfit with a small gold/emerald insignia.
- Distinct hairstyle, clear eyes, readable facial expression.
- Must have a seated pose aligned to the command chair and a standing pose for interaction.
- Required animation clips: idle, sit_work, type, think, talk, point, walk, approve, celebrate.
- Animation loops should be subtle and not distract from the room.

## Required deliverables
- Source model file(s) and exported GLB.
- Separate reusable character GLB with rig and named animation clips.
- Separate room/furniture GLB or modular GLBs.
- Texture files and material notes.
- One beauty render from the target overview camera.
- One close-up render of the character and command desk.
- Asset metadata: dimensions, triangle count, texture sizes, export version and source/license note.

## Runtime integration requirements
- Load as a GLB/GLTF asset into the existing Three.js scene.
- Use lazy loading and a visible loading state.
- Add tap selection for the AI Manager character and room.
- Selection panel shows role, current task and status; until backend integration, label all status as demo.
- Preserve Lite fallback and avoid loading the full asset bundle on Home.
- Target portrait viewport on Samsung Galaxy Note20. Test memory, frame rate, touch controls and loading time.

## Acceptance criteria
Do not call this room complete until:
1. It visibly matches the approved art direction at phone screen size.
2. The character reads as a finished chibi model, not spheres/capsules.
3. Furniture is recognizable and proportionally arranged.
4. Lighting and materials create depth without excessive bloom.
5. GLB loads successfully in the app and does not break navigation.
6. The room and character can be selected by touch.
7. A Lite fallback remains available.

## Production sequence
1. Model room shell and furniture.
2. Model and rig AI Manager.
3. Create seated-working and standing poses.
4. Add materials, textures, and lighting.
5. Export and optimize GLB assets.
6. Validate in a standalone GLB viewer.
7. Integrate into the Office scene behind a feature flag.
8. Review on Note20 before replacing the placeholder scene.
