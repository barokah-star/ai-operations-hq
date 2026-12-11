# AI Virtual Office — Scene Layout Specification v1.0

This is the production layout guide based on the owner-approved isometric cutaway reference. It describes intended scene composition, not completed 3D assets.

## Coordinate system
- Units: meters.
- X: left/right when viewed from the front entrance.
- Z: front/back; entrance is at negative Z.
- Y: vertical.
- Target footprint: approximately 24m wide × 15m deep.
- One floor; roof omitted in overview camera.
- Main circulation spine runs from centered entrance to the AI Manager hub.

## Room positions

| Zone | Approx. center (X,Z) | Position | Visual identity |
|---|---:|---|---|
| Owner Office | (-8, 5) | Rear left | Executive, warm wood, emerald emblem |
| Research Room | (-3, 5) | Rear left-center | Library, bookshelves, research board |
| Creative Studio | (3, 5) | Rear right-center | Displays, drawing tablet, concept art |
| Technical Room | (8, 5) | Rear right | Server racks, multi-monitor workstation |
| Main Office | (-7, 0) | Middle left | Shared desks and agent workstations |
| AI Manager Hub | (0, 0) | Middle center | Curved command desk, status wall |
| Operations Room | (5, 0) | Middle right-center | Planning board, shelves, laptop desk |
| Meeting Room | (9, 0) | Middle right | Conference table, chairs, wall display |
| PRB Division | (-7, -5) | Front left | PRB brand wall and barber-business props |
| Nara Quiet Studio | (7, -5) | Front right | Editing screens, illustration props, moody lighting |

Final dimensions may be tuned after a blockout review, but the relative arrangement must remain consistent with the approved reference.

## Camera and composition
- Elevated three-quarter isometric camera from front-center.
- Entire building visible on first load, including entrance and perimeter.
- Pinch zoom and drag orbit with bounded angles; never allow camera below floor.
- Default framing prioritizes the building, not empty ground plane.
- Selecting a room highlights its floor/outline and opens a detail panel.
- Keep room labels in UI panels when needed; avoid crowding the miniature with text.

## Visual hierarchy
1. Building silhouette and room arrangement.
2. Central AI Manager hub and lobby emblem.
3. Chibi characters and workstations.
4. Room-specific furniture and branded props.
5. Small decorative details.

## Mobile-first constraints
- Portrait viewport, no horizontal page scrolling.
- One optimized 3D scene, not separate canvases per room.
- Keep Lite floor-plan fallback if WebGL is unavailable or slow.
- Pause animation while Office tab is hidden.
- Provide low/medium/high quality tiers if device testing requires them.
