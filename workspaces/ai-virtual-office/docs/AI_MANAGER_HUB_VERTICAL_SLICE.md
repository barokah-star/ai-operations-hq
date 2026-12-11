# Vertical Slice Production Spec — AI Manager Hub v1.0

## Approval reference
The concept render produced for this milestone is a visual exploration only. It is not a 3D model and must not be presented as an integrated GLB asset. Use it together with `VISUAL_ASSET_BIBLE.md` and the owner-approved full-office reference.

## Room purpose
The AI Manager Hub is the visual and operational heart of AI Virtual Office. It should be immediately recognizable from the full-building isometric view and remain attractive when selected for a closer room view.

## Composition
- Central curved command desk with emerald illuminated front fascia.
- One main chibi AI Manager seated behind the desk.
- Three monitors on the desk, each with restrained emerald interface graphics.
- Large wall-mounted operations display behind the character.
- Symmetrical built-in shelving with books, small trophies, and warm shelf lighting.
- Glass partitions at the sides, opening toward the main lobby.
- Two visitor lounge chairs and a small round coffee table in the foreground.
- Several indoor plants distributed in corners and near glass.
- Light polished stone/tile floor; warm ivory architectural shell; oak wall and desk details.
- Emerald brand emblem integrated into the desk front and wall display.

## Character design direction: AI Manager
- Chibi anime-inspired proportions; large expressive head, compact torso and limbs.
- Young adult presentation, dark tousled hair, green eyes.
- Emerald-and-charcoal manager outfit with a small geometric company emblem.
- Headset detail is subtle and functional, not oversized.
- Face must remain readable at the scale used in the full office view.
- Character is seated naturally behind the curved command desk, not floating or intersecting the desk.

## Materials and lighting
- Main walls: warm ivory, slightly rough.
- Desk and shelves: medium warm oak.
- Metal trim: muted champagne / brushed brass.
- Glass: lightly tinted teal, transparent enough to preserve visibility.
- Brand accents: emerald, used selectively.
- Lighting: warm indirect cove and shelf lights, soft ambient fill, restrained emerald emissive accents.
- Avoid excessive bloom, saturated neon, and mirror-like over-reflections.

## Required 3D deliverables
1. `ai-manager-hub.glb`: room shell, architecture, built-in desk, shelving, lighting fixtures, glass partitions.
2. `ai-manager-character.glb`: separate rigged chibi character with named animation clips.
3. `ai-manager-props.glb`: reusable monitors, keyboard, books, plants, lounge chairs, coffee table.
4. Preview renders: front three-quarter, top isometric, and close character view.
5. `asset.json`: dimensions, origin, scale, triangle counts, texture sizes, animation names, source/license notes.

## Required animation clips
- `idle_seated`
- `type_short`
- `think`
- `talk`
- `stand_up`
- `walk_cycle`
- `sit_down`
- `approve`

## Integration and acceptance
- The room and character must be separate GLB files so the character can later be reused.
- Apply real scale and consistent origin/pivot conventions.
- Character feet, chair, desk, and arm positions must not intersect incorrectly.
- Test the exported GLB in a standalone viewer and in the Telegram Mini App.
- Check Note20 load time, frame rate, touch controls, and visual clarity.
- Do not mark the vertical slice complete until a real GLB is exported, loaded, and visually reviewed on device.
