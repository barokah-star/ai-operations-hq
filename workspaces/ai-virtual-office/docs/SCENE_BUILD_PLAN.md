# AI Virtual Office — Scene Build Plan v1.0

## Reference and composition
The user-approved isometric cutaway office image is the visual master reference. Build one coherent single-floor headquarters, not isolated room tiles. Preserve the three-band arrangement:
- Rear: Owner Office, Research Room, Creative Studio, Technical Room.
- Middle: Main Office, central AI Manager hub, Operations Room, Meeting Room.
- Front: PRB Division and Nara Quiet Studio, with the main entrance and central lobby.

Maintain a visible circulation path and central company emblem. The full building must read clearly at phone scale.

## Visual target
- Premium, polished isometric 3D miniature office simulation.
- Anime-inspired chibi staff with expressive faces and coherent character design.
- Warm ivory / light stone flooring, oak furniture, glass partitions, emerald accents, restrained gold lighting.
- Room-specific props and lighting; Nara Quiet Studio may use a darker purple/emerald palette.
- No primitive capsule/sphere characters or generic box-room look in the final scene.

## Camera and interaction
- Default elevated three-quarter isometric camera with the complete building framed.
- Drag to rotate within bounded horizontal and vertical angles.
- Pinch to zoom, with sensible min/max distance.
- Reset-camera control.
- Tap a room to highlight it and open its details.
- Tap a character to open profile, role, assigned room, task, and status.
- Keep labels legible without covering the art.
- Keep Lite and Dashboard fallbacks for low-power devices or unavailable WebGL.

## Build order
1. Produce one hero room: AI Manager hub, furnished and lit to final quality.
2. Produce one final-quality chibi character with rig, neutral idle, seated idle, and typing.
3. Approve scale, proportions, materials, lighting, and texture style.
4. Produce remaining room kits and character variants.
5. Assemble the full building and add room labels / brand elements.
6. Integrate the new scene behind a feature flag; preserve current scene as fallback.
7. Test load time, memory, touch interactions, and frame rate on Samsung Galaxy Note20.
8. Switch default scene only after visual acceptance.

## Technical approach
- Three.js remains the renderer and interaction layer.
- Authored GLB/GLTF assets provide the building, furniture, and characters.
- Use shared materials, instancing, baked lighting, and texture compression where practical.
- Lazy-load room-specific props and non-visible character detail.
- Reduce or pause animation when Office view is not active.
- Never present demo agent states as real execution telemetry.

## Definition of done
The new scene is accepted only when the full building matches the visual master reference, rooms are individually recognizable, the AI Manager hub and one rigged character meet the approved quality, touch controls work, mobile performance is acceptable, and Lite fallback remains functional.
