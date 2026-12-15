# Visual Character ↔ AI Employee Specialization Map

Status: Canonical identity and role mapping v1.0  
Applies to: PRB AI Company × Nara Quiet Studio × AI Virtual Office

## Core principle

The five approved named characters are the stable visual identities of the workforce. Their character designs are not decorative avatars and must not be replaced by seven unrelated new characters. The seven recently added employee profiles are work specializations assigned to these existing characters.

The AI Manager is the central coordinator and remains a separate leadership identity. The office scene is a visual representation of real system records: selected character, assigned specialization, current task, and verified status. A character must never be shown as working on a task unless the backend confirms the assignment or run state.

## Canonical character assignments

| Character | Visual identity from the approved asset bible | Assigned specialist profiles | Responsibility |
|---|---|---|---|
| Reno | Glasses, blue accent | Research Analyst; PRB Customer Insight | Research, evidence gathering, audience/customer patterns, feedback analysis |
| Luna | Pink/purple accent | Nara Creative; Nara Story & Scriptwriter; PRB Growth & Marketing | Creative direction, story/script development, campaign concepts, content messaging |
| Kaito | Headset, blue/teal accent | Platform Engineer; Nara Visual Production | Technical systems, production workflow, storyboard/visual prompts, asset continuity handoff |
| Mira | Green accent | PRB Operations; Nara Distribution Analyst | Operational coordination, workflow discipline, publishing packages, distribution/performance handoff |
| Raka | Purple accent | Finance & Performance Analyst; PRB Product & Affiliate | Revenue/cost analysis, product validation, affiliate economics, margin and performance reporting |

AI Manager:
- Visual identity: dark hair, emerald headset, forest-green outfit, small gold/emerald insignia.
- System identity: HQ Orchestrator.
- Responsibility: receives Owner instructions, plans and routes work, monitors dependencies, consolidates results, escalates blockers. It does not replace the Owner's approval authority.

## How specializations work

- A character may hold multiple specializations. These are separate task profiles, not separate visual people.
- The task router selects a specialization/profile. The virtual office renders its assigned character identity.
- The task record and run history remain the source of truth for activity/status.
- The UI may show the character's specialization(s), current task, workspace, and status.
- If a task is unassigned, show the character as available/idle. Never invent activity.
- A character may not execute outside the permission scope of the selected profile.
- Shared roles may support both PRB and Nara only where the profile's workspace scope permits it.

## Visual development boundary

Visual asset development is intentionally deferred while operational functionality is stabilized. Preserve the approved character designs and visual rules in:
- `VISUAL_ASSET_BIBLE.md`
- `ASSET_MANIFEST.md`
- `AI_MANAGER_VISUAL_LOCK.md`

Do not generate substitute character identities or extend the primitive placeholder scene as if it were final art. The current office remains a functional dashboard/placeholder until authored character and room assets pass the visual and mobile QA gates.

## Acceptance checks

1. Exactly five named specialist characters remain: Reno, Luna, Kaito, Mira, and Raka.
2. Each of the seven specialist profiles maps to one of those five character IDs.
3. AI Manager maps to the HQ Orchestrator.
4. Dashboard/API profile data exposes character identity alongside the specialist role.
5. Task assignment and task status are reflected from backend records, not visual simulation guesses.
6. Future GLB assets reuse these character IDs and preserve the approved distinguishing features.
