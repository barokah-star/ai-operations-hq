# Project Workspace Specification

## Purpose

Project Workspace gives each canonical workspace a structured place to organize projects, participating Agents, related tasks, and resource metadata.

Canonical workspace IDs remain unchanged:
- `HQ`: shared AI Operations HQ infrastructure and coordination.
- `PRB`: PRB AI Company.
- `NARA`: Nara Quiet Studio.

The workspace registry is a directory of these existing boundaries, not a replacement for the current `tasks.workspace`, `agents.workspaces`, Skills, Memory, or Workflow models.

## Data model

- `workspace_registry`: canonical HQ/PRB/NARA directory.
- `projects`: project identity, workspace, slug, description, and lifecycle.
- `project_members`: explicit Agent participation and role within a project.
- `project_tasks`: links existing tasks to a project without duplicating task records.
- `project_resources`: metadata for documents, images, video, audio, datasets, links, and other resources.
- `project_events`: append-only project audit ledger.

Project resources may reference existing tasks, Agents, Skills, Memory records, and task artifacts. References are checked against the owning project's workspace where applicable. Existing task and Agent records remain canonical.

## Isolation rules

1. A project belongs to exactly one of HQ, PRB, or NARA.
2. Project workspace and slug are immutable after creation. Create a new project to move work between workspaces.
3. An Agent may join a project only when the Agent is ACTIVE and its existing `agents.workspaces` JSON allow-list contains the project's workspace.
4. A task may be linked only when `tasks.workspace` matches the project workspace.
5. A Memory or task-artifact reference must resolve to the same workspace as the project.
6. Resource records default to `WORKSPACE_ONLY`; `OWNER_ONLY` is available for restricted metadata.
7. Members and resources are revoked/archived rather than deleted. Project events are append-only.

## Resource storage boundary

This release stores resource metadata and optional external URLs only. It does not upload, download, proxy, or store binary content. `METADATA_ONLY` is the default locator type; `EXTERNAL_URL` records a link supplied by an authorized actor.

No Cloudflare R2 bucket, storage binding, signed URL, upload endpoint, external connector, or storage spend is introduced. Future object storage must be separately designed with access controls, size/type limits, malware handling, retention, and Owner approval.

## Lifecycle and audit

Projects use PLANNING, ACTIVE, ON_HOLD, COMPLETED, and ARCHIVED states. Resource metadata uses DRAFT, READY, and ARCHIVED. Agent memberships use ACTIVE, PAUSED, and REVOKED.

The schema provides an append-only event ledger for project, membership, task-link, and resource changes. Runtime commands and dashboard CRUD are not part of this foundation; events are written by a future authorized application layer.

## Explicitly out of scope

- No automatic project creation or Agent assignment.
- No task duplication or changes to existing task execution.
- No Memory retrieval or mutation.
- No file upload, binary storage, R2 configuration, or paid storage.
- No public sharing or external publishing.
- No production D1 migration, Worker deployment, or data migration.
- No merge of this stacked pull request without Owner approval.
