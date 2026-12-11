# AI Virtual Office — Asset Manifest v1.0

Status values: PLANNED, REFERENCE_READY, MODEL_REQUIRED, INTEGRATED, QA_PENDING.

## Environment and architecture

| Asset ID | Asset | Format | Status | Notes |
|---|---|---|---|---|
| ENV-001 | Complete HQ cutaway building | GLB | PLANNED | One coherent building, follows Visual Asset Bible |
| ARC-001 | Main floor and entrance | GLB | PLANNED | Light polished stone, front entry and central lobby |
| ARC-002 | Exterior and interior walls | GLB | PLANNED | Modular wall sections with cutaway camera visibility |
| ARC-003 | Glass partitions and doors | GLB | PLANNED | Teal-tinted glass, slim dark/emerald frames |
| ARC-004 | Windows and exterior facade | GLB | PLANNED | Large windows, warm interior visible from isometric view |
| ENV-002 | Central lobby emblem | GLB | PLANNED | Emerald company mark and subtle floor lighting |

## Room kits

| Asset ID | Room | Required kit |
|---|---|---|
| ROOM-001 | Owner Office | Executive desk, laptop, executive chair, shelves, trophy, lamp, plants, emblem wall |
| ROOM-002 | Research Room | Bookcases, research board, globe, desk, reading lamp |
| ROOM-003 | Creative Studio | Large display, drawing tablet, concept boards, art props, storage |
| ROOM-004 | Technical Room | Server racks, multi-monitor desk, keyboard, headset, cable details |
| ROOM-005 | Main Office | Shared desks, ergonomic chairs, monitors, task lights, team props |
| ROOM-006 | AI Manager | Curved command desk, multi-monitor array, status wall, central emblem |
| ROOM-007 | Operations Room | Planning board, shelves, laptop desk, filing/storage |
| ROOM-008 | Meeting Room | Conference table, chairs, wall display, plants |
| ROOM-009 | PRB Division | PRB brand wall, workstation, business dashboard, barber-business props |
| ROOM-010 | Nara Quiet Studio | Purple/emerald mood, editing screens, illustration props, shelves, ambient lamps |

## Characters

| Asset ID | Character | Format | Status | Distinguishing design |
|---|---|---|---|---|
| CHAR-001 | Owner | GLB + rig | REFERENCE_READY | Dark emerald tailored jacket, ivory shirt, gold trim, triangular HQ pin |
| CHAR-002 | AI Manager | GLB + rig | MODEL_REQUIRED | Emerald formal outfit, command role, distinctive manager accessory |
| CHAR-003 | Reno | GLB + rig | MODEL_REQUIRED | Research identity, glasses, blue accent |
| CHAR-004 | Luna | GLB + rig | MODEL_REQUIRED | Creative identity, pink/purple accent |
| CHAR-005 | Kaito | GLB + rig | MODEL_REQUIRED | Technical identity, headset, blue/teal accent |
| CHAR-006 | Mira | GLB + rig | MODEL_REQUIRED | Operations identity, green accent |
| CHAR-007 | Raka | GLB + rig | MODEL_REQUIRED | Finance/analysis identity, purple accent |

Owner is the first character reference to approve. Do not treat the generated turnaround reference as a rigged or production-ready model.

## Animation clips

| Clip ID | Clip | Required characters | Priority |
|---|---|---|---|
| ANIM-001 | Idle standing | All | P1 |
| ANIM-002 | Idle seated | All | P1 |
| ANIM-003 | Typing | Desk workers | P1 |
| ANIM-004 | Thinking | All | P2 |
| ANIM-005 | Talking | All | P2 |
| ANIM-006 | Walk | All | P2 |
| ANIM-007 | Celebrate / completed | All | P3 |
| ANIM-008 | Waiting | All | P2 |

## Technical integration

- Load GLB assets through a dedicated asset registry and GLTFLoader.
- Use consistent scale: character height target approximately 1.0 scene unit.
- Use named animation clips and AnimationMixer.
- Use shared materials and compressed textures where supported.
- Keep asset loading asynchronous; show progress and fallback state.
- Do not load every high-detail asset at initial page load. Prioritize the visible scene and lazy-load optional details.
- Keep existing Lite and Dashboard modes available.

## Acceptance gates

1. Owner character reference approved.
2. One production-quality room kit approved.
3. One rigged character with at least idle and typing clips.
4. Full building composition approved against the reference image.
5. Mobile performance checked on Samsung Galaxy Note20.
6. Only then replace the current primitive placeholder scene.
