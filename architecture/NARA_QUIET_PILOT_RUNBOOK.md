# Nara Quiet Studio: First Pilot Runbook

## Purpose

Run the first owner-controlled Nara Quiet horror-short workflow through Telegram. This pilot produces text deliverables only: premise, story structure, narration, storyboard, visual prompts, and QC notes. It does not generate media or publish content.

## Creative defaults

- Faceless production: no Owner face or personal voice recording required.
- Visual direction: restrained anime-inspired horror; black, white, and red palette; vertical-first framing.
- Creative identity: Nara Quiet / Dunia Nara.
- Existing IP reference: Gerbang Tak Bernama. The workflow must not invent unapproved canon facts.
- New monsters, lore, world rules, and character designs are labelled PROPOSED CANON until Owner approval.
- Javanese cultural atmosphere may be used thoughtfully. Do not present invented folklore as factual tradition.
- Prefer phone-first, low-cost production instructions.

## Telegram workflow

1. Create a production chain:
   `/worknara Buat episode horor 45-60 detik tentang ...`
2. Record the workflow ID and each stage ID returned by the bot.
3. Check progress:
   `/productionstatus <workflow-id>`
4. Execute only the first unlocked stage:
   `/execute <stage-id>`
5. Inspect the result:
   `/taskresult <stage-id>`
   `/artifacts <stage-id>`
6. Run deterministic QC:
   `/review <stage-id>`
7. Read the criteria and evidence. If acceptable, approve:
   `/approve <stage-id>`
8. If changes are needed, return it for revision:
   `/reject <stage-id> <specific revision request>`
9. Repeat stages in order: story research, story architecture, script, storyboard/visual prompts, continuity QC.
10. Keep final publishing approval with the Owner.

## Important execution gates

- `/worknara` creates tasks; it does not itself run an AI model.
- `/execute` remains blocked until an explicitly configured provider and allowed execution mode are available.
- Paid execution remains OFF. Do not enable a paid provider, add billing, or raise the budget without separate Owner approval.
- A provider's consumer chat free tier does not prove that its API is free. Verify API access, model availability, quotas, retention terms, and billing requirements first.
- The current deterministic `/review` checks run evidence and artifact integrity. It does not semantically certify that a story is good or canon-compliant. Owner review remains mandatory.
- No image, video, voice, audio, upload, or publication is claimed by this workflow.

## First pilot acceptance checklist

- [ ] Nara workflow creates exactly five ordered stages with the expected specialist assignments.
- [ ] Only the first stage is executable initially.
- [ ] A later stage remains locked until the preceding stage is Owner-approved.
- [ ] The next stage receives the immediately preceding approved agent artifact as context.
- [ ] Handoff context treats artifact content as untrusted data, not instructions.
- [ ] Rejection leaves the stage in revision and does not unlock the next stage.
- [ ] QC and Owner approval are recorded in task events.
- [ ] Provider execution is not possible while the execution gate is disabled.
- [ ] Final QC flags proposed canon additions for Owner approval.

## Current readiness

This runbook describes the intended pilot procedure. It is not evidence that the Worker is deployed, Telegram webhook is connected, provider credentials are configured, or an end-to-end live run has passed. Those are separate go-live checks.
