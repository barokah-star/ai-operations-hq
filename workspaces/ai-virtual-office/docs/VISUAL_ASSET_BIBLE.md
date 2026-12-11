# AI Virtual Office — Visual Asset Bible v1.0

This document is the visual source of truth for the 3D office rebuild. The owner-provided reference image is the primary composition and art-direction reference.

## 1. Art direction

- Style: polished 3D isometric miniature office simulation, cute anime-inspired chibi staff.
- Composition: one complete, single-floor cutaway headquarters viewed from an elevated three-quarter isometric camera.
- Mood: warm, productive, welcoming, premium, quietly futuristic.
- Palette: emerald green as the brand accent; warm ivory, light oak, soft charcoal, glass teal, and restrained gold lighting.
- Lighting: warm interior key lights, soft ambient fill, subtle emerald accents. Avoid neon overload.
- Materials: polished light stone floor, painted walls, oak furniture, clear/tinted glass partitions, fabric chairs, leafy plants.
- Character proportions: large expressive head, compact body, readable face and silhouette. Avoid primitive capsule/sphere placeholders in the final scene.

## 2. Required floor plan

The visual reference defines these ten labelled areas and their relative placement. Preserve the overall arrangement and central circulation:

| Area | Visual identity | Main contents |
|---|---|---|
| Owner Office | Executive, warm wood, emerald emblem | Executive desk, laptop, shelves, trophy, lamp, plants |
| Research Room | Library / knowledge lab | Bookcases, research board, globe, reading desk |
| Creative Studio | Bright creative production room | Large display, drawing tablet, concept boards, art props |
| Technical Room | Darker technology lab | Server racks, multi-monitor desk, code displays, headset |
| Main Office | Shared team workspace | Multiple desks, monitors, task lights, several agent seats |
| AI Manager | Central coordination hub | Curved command desk, multiple monitors, status wall |
| Operations Room | Organized operations workspace | Shelves, kanban / planning board, laptop desk |
| Meeting Room | Collaborative space | Long meeting table, chairs, wall display, plants |
| PRB Division | Barber-business workspace | PRB brand wall, desk, business dashboard, barber-related visual props |
| Nara Quiet Studio | Creative horror production studio | Dark purple/emerald mood, editing screens, illustration props, shelves |

Composition: Owner, Research, Creative, Technical along the rear row; Main Office, AI Manager, Operations, Meeting in the middle; PRB and Nara Quiet toward the front corners. Keep a visible central lobby/circulation area and a clear front entrance.

## 3. Modular asset inventory

### Architecture
- Main floor slab and perimeter foundation
- Exterior walls and front entrance
- Interior partitions
- Glass partition panels and frames
- Doors, windows, skirting, columns
- Room name plaques
- Central lobby emblem / floor medallion

### Furniture and props
- Executive desk, standard desk, shared bench desk
- Ergonomic office chair, visitor chair, meeting chair, lounge chair
- Desktop monitor, laptop, keyboard, mouse, server rack
- Bookshelf, storage cabinet, whiteboard, pinboard
- Desk lamp, floor lamp, plant pots, indoor plants
- Sofa, coffee table, trophy, globe, framed art
- PRB and Nara Quiet branded props

### Characters
Create separate reusable GLB/GLTF characters for Owner, AI Manager, and each named agent. Each character needs:
- Consistent chibi proportions and coherent face style
- Distinct hairstyle, outfit, accessory, and palette
- Neutral standing pose and seated working pose
- Rig suitable for idle, walk, sit, type, think, talk, celebrate
- Named animation clips and a readable silhouette at mobile screen size

## 4. Scene and interaction requirements

- The entire office must read as one coherent building, not disconnected room tiles.
- Camera starts at a useful isometric framing with the full building visible.
- Support pinch zoom, drag orbit with bounded angles, and tap-to-select room or character.
- Tapping a room opens its details panel and highlights the room.
- Tapping an agent opens profile, role, current task, and status panel.
- Room and agent labels must remain legible on a phone without overwhelming the scene.
- Keep a Lite / Dashboard fallback for low-power devices.

## 5. Mobile performance budget

Target device: Samsung Galaxy Note20.

- Prefer optimized GLB/GLTF assets, shared materials, instancing for repeated props, and compressed textures.
- Keep texture sizes appropriate for mobile; avoid oversized 4K textures for small props.
- Use baked lighting / ambient occlusion where practical.
- Limit real-time shadows and post-processing; provide quality tiers.
- Lazy-load room-specific props and character assets where possible.
- Pause or reduce animation when the Office view is not visible.
- Provide a clear loading state and graceful fallback if WebGL or remote assets fail.

## 6. Asset delivery convention

Suggested folders:

```
workspaces/ai-virtual-office/
  index.html
  assets/
    environment/
    architecture/
    furniture/
    characters/
      owner/
      ai-manager/
      reno/
      luna/
      kaito/
      mira/
      raka/
    textures/
    icons/
  docs/
    VISUAL_ASSET_BIBLE.md
    ASSET_MANIFEST.md
```

Preferred formats:
- 3D: GLB (glTF 2.0)
- Textures: WebP / KTX2 where supported
- UI icons: SVG
- Preview renders: PNG / WebP

## 7. Quality gate before integration

Do not replace the current live scene with a new asset set until:
1. The full office composition matches the reference layout.
2. A representative room is furnished and lit to the target quality.
3. At least one final-quality chibi character is rigged and tested.
4. Assets load on the Note20 without blocking the interface.
5. Touch selection, zoom, and Lite fallback work.

## 8. Current implementation boundary

The existing Three.js primitive scene is a technical placeholder only. It is not the visual target and should not be extended by adding more primitive boxes as a substitute for authored assets. The next build should use authored modular assets and a scene composition that follows this document.
