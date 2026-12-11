# AI Virtual Office — Free-First Production Plan v1.0

## Operating principle

The Samsung Galaxy Note20 is the Owner Command Center only. It is used to open the Telegram Mini App, issue instructions, review work, and approve actions. It is not the primary 3D modeling, rendering, or AI compute machine.

All production work should use free/open-source software and free service quotas first. No paid API, cloud instance, storage tier, domain, or subscription may be activated without explicit Owner approval.

## Workstation roles

| Component | Role | Cost rule |
|---|---|---|
| Samsung Galaxy Note20 | Owner control interface | No compute-heavy workloads |
| GitHub repository | Source control, docs, version history | Free tier first |
| GitHub Pages | Static Mini App hosting | Free tier first |
| Blender | Modeling, rigging, animation, GLB export | Free / open source |
| Three.js | Interactive 3D runtime | Free / open source |
| Telegram Bot API | Owner command and notification channel | Free API use |
| Supabase | Optional early database/auth | Free tier only; monitor quotas |
| Cloud storage | Store approved model assets | Use repository for small assets first; evaluate free quota before moving |
| AI model access | Optional text/reasoning assistance | Free access only until Owner approves a paid budget |

## Production workflow

1. Use the approved reference image and Visual Asset Bible as the art direction.
2. Create a low-cost blockout in Blender to verify the ten-room layout and camera framing.
3. Produce the AI Manager Hub as the first finished vertical slice.
4. Create one final-quality AI Manager character with rig and animation clips.
5. Export optimized GLB files and preview them independently before app integration.
6. Add assets to the repository only after size and license checks.
7. Load assets lazily in Three.js; preserve the current Lite fallback.
8. Test the scene in a desktop browser and on the Note20 for control, loading, readability, and stability.
9. Only after the vertical slice passes review, repeat the asset process for the remaining rooms and characters.

## Asset and repository rules

- Use GLB/glTF 2.0 for runtime models.
- Keep source Blender files (.blend) alongside exported GLB for editable ownership.
- Use shared materials, mesh instancing, baked lighting, and appropriately sized textures.
- Do not commit large unoptimized source textures or duplicate exports.
- Record each asset's author/source, license, dimensions, triangle count, texture sizes, and version.
- Prefer CC0 or clearly permissive assets. Check each license individually; "free download" does not automatically mean free commercial use or redistribution.
- Do not use a generated still image as a substitute for an interactive 3D asset.
- Keep the old placeholder scene available until the new scene is reviewed and approved.

## Free-tier and cost guardrails

- Do not enter payment details or enable paid billing as part of setup without Owner approval.
- Do not configure automatic fallback to a paid AI model.
- Add usage limits and a manual approval gate before any paid provider call.
- Monitor free-tier storage, bandwidth, database, and function quotas.
- If a free quota is exhausted, pause that feature or use a local/open-source alternative; do not silently upgrade.
- Avoid always-on GPU cloud compute. Use local/offline modeling where possible and only consider temporary free compute if a legitimate free quota is available.

## First milestone: AI Manager Hub

Deliver:
- One polished room shell with glass partitions and warm materials.
- Curved command desk, chair, monitors, status wall, plants, and room sign.
- One rigged AI Manager chibi character.
- At minimum: idle, sit_work, type, think, talk, walk, approve clips.
- Optimized GLB assets and editable Blender source.
- Standalone preview and successful Three.js load.
- Mobile review on Note20.
- Owner approval before replacing the current placeholder scene.

## Definition of done

The vertical slice is complete only when the Owner can inspect the room on the Note20, select the AI Manager, see the room and character detail panels, and confirm the scene matches the approved reference at phone size without unacceptable loading delay or instability.
