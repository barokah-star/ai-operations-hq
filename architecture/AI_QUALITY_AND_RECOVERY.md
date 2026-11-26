# AI Quality & Recovery System

**Status:** Architecture specification  
**Version:** 1.0  
**Date:** 2026-11-25  
**Scope:** Shared HQ capability for PRB AI Company, Nara Quiet Studio, and future workspaces.

## 1. Purpose

AI Quality & Recovery (AQR) is the shared quality-control, error-analysis, repair, and verification capability of AI Operations HQ.

Its purpose is to ensure that work is not marked complete merely because an agent produced an output. Outputs must be checked against explicit acceptance criteria. When defects are found, the system should diagnose them, attempt bounded repairs when permitted, and verify the repaired result.

AQR is a coordination capability. It may use the same model for multiple roles or different models, depending on task complexity, cost, availability, and permissions.

## 2. Core pipeline

```text
OWNER REQUEST
    |
TASK ANALYSIS
    |
EXECUTION
    |
QUALITY CHECK
    |
  PASS? ---------------------- YES ---> COMPLETION REPORT
    |
    NO
    |
ERROR CLASSIFICATION
    |
ROOT-CAUSE ANALYSIS
    |
REPAIR PLAN
    |
PERMISSION / RISK CHECK
    |
REPAIR ATTEMPT
    |
VERIFICATION TEST
    |
  PASS? ---------------------- YES ---> QUALITY CHECK ---> COMPLETION
    |
    NO
    |
RETRY BUDGET REMAINS?
    | YES                         | NO
    v                             v
NEXT REPAIR ATTEMPT          ESCALATE TO OWNER
```

## 3. Components and responsibilities

### 3.1 Task Analyzer
- Converts the Owner's request into a clear task brief.
- Identifies workspace, inputs, dependencies, expected outputs, and acceptance criteria.
- Flags missing information before execution when it materially blocks the task.

### 3.2 Execution Agent
- Performs the assigned task within its tool and workspace permissions.
- Records relevant actions, output references, and execution logs.
- Does not self-certify a task as complete without the required checks.

### 3.3 Quality Control (QC) Agent
- Checks output against the task's acceptance criteria.
- Uses deterministic tests where possible, such as unit tests, schema validation, file checks, duration checks, or link checks.
- Uses model-based review for qualitative criteria where deterministic tests are insufficient.
- Returns PASS, FAIL, or NEEDS_OWNER_REVIEW with evidence.

### 3.4 Error Analyzer
- Classifies the defect: instruction misunderstanding, missing input, logic/code defect, integration/configuration failure, content-quality issue, tool failure, or environment issue.
- Distinguishes symptoms from likely root causes.
- Cites logs, test output, or the exact artifact section supporting the diagnosis.
- Marks uncertainty rather than inventing a cause.

### 3.5 Repair Agent
- Proposes the smallest safe change that addresses the diagnosed cause.
- Works on a branch or versioned artifact where practical.
- Must not silently overwrite approved outputs.
- Must respect workspace boundaries and tool permissions.

### 3.6 Verification Agent
- Runs the relevant tests after a repair.
- Confirms that the original defect is resolved.
- Checks for regressions in related behavior.
- Reports test names, outcomes, and remaining limitations.

### 3.7 Learning Registry
- Stores reusable incident records: symptom, root cause, affected component, repair, verification evidence, and prevention rule.
- Does not automatically rewrite agent policies or production prompts.
- Proposed policy changes require review and approval.

## 4. Defect and result states

AQR uses these review outcomes:
- `PASS`: acceptance criteria met with sufficient evidence.
- `FAIL`: one or more criteria failed.
- `NEEDS_OWNER_REVIEW`: ambiguity, risk, missing access, or subjective decision requires the Owner.
- `BLOCKED`: execution or verification cannot continue due to a dependency or environment issue.

Task status remains managed by the Task & Workflow Engine. AQR review outcomes are recorded separately from task lifecycle status.

## 5. Bounded repair policy

Initial defaults:
- Maximum 3 automated repair attempts per task stage.
- Each attempt must have a distinct diagnosis or explain why the prior attempt was adjusted.
- No infinite retry loops.
- Stop and escalate when the same failure repeats, evidence is insufficient, or the repair would broaden scope.
- Record every attempt and its result.

The retry limit is configurable by task class, but increasing it requires an explicit policy change.

## 6. Approval and safety boundaries

AQR may autonomously perform low-risk internal checks and reversible repairs within granted permissions.

Owner approval is required before:
- Publishing or sending external content.
- Spending money or starting paid compute beyond an approved budget.
- Deleting or irreversibly changing important data.
- Modifying production secrets, access controls, or security settings.
- Making major infrastructure changes.
- Changing approved creative canon or final business decisions.
- Applying a repair whose impact is unclear or crosses workspace boundaries.

When a repair is risky, the system should prepare a proposed patch and evidence, then wait.

## 7. Evidence and audit record

Each QC/recovery cycle should record:
- Task ID and attempt number.
- Artifact or code version examined.
- Acceptance criteria checked.
- Test or review method.
- Findings and severity.
- Error classification and root-cause confidence.
- Proposed and applied repair.
- Approval identity and timestamp, when applicable.
- Verification results.
- Final outcome.

Secrets and sensitive values must never be copied into logs or learning records.

## 8. Workspace-specific examples

### PRB AI Company
Possible checks include:
- Video aspect ratio and export dimensions.
- Duration and audio presence.
- Subtitle spelling and synchronization.
- Brand/logo placement against approved references.
- Caption completeness and platform format.
- Owner approval before publishing.

### Nara Quiet Studio
Possible checks include:
- Script structure and requested duration.
- Character and world continuity against approved canon.
- Visual consistency across scenes.
- Audio levels and missing tracks.
- Export integrity and aspect ratio.
- Owner approval before canon changes or distribution.

### Software and infrastructure
Possible checks include:
- Syntax and build.
- Unit and integration tests.
- API response contracts.
- Database migration status.
- Deployment health endpoint.
- Rollback readiness for risky changes.

## 9. Integration with HQ Core

AQR integrates with:
- Task & Workflow Engine for task state and retry coordination.
- Agent Registry for role and permission lookup.
- Shared Memory for relevant approved knowledge.
- Tool Registry for available test and repair tools.
- Logging and Monitoring for evidence.
- Approval Manager for owner decisions.
- Cost Controller for bounded model/tool usage.

AQR is not a substitute for these systems; it coordinates quality and recovery across them.

## 10. Implementation sequence

1. Add acceptance criteria and review outcome fields to the task model.
2. Implement deterministic validation and test-result recording.
3. Add structured error classification and incident records.
4. Add bounded repair orchestration with a three-attempt default.
5. Add verification and regression checks.
6. Add Owner approval requests through Telegram.
7. Add workspace-specific QC rules.
8. Add learning registry search and reviewed prevention rules.

## 11. Acceptance criteria for the first AQR release

- Every task can carry explicit acceptance criteria.
- QC can record PASS, FAIL, NEEDS_OWNER_REVIEW, or BLOCKED.
- Failed checks include evidence.
- Repair attempts are bounded and auditable.
- A repair cannot be marked successful without verification.
- Risky actions pause for Owner approval.
- Incidents can be searched and reused as reference.
- No secrets are stored in QC logs or learning records.

## 12. Non-goals for the first release

- Unrestricted self-modification.
- Autonomous changes to production security settings.
- Unlimited retry loops.
- Automatic rewriting of system policies from individual mistakes.
- Autonomous publishing or spending without approval.
- Claiming that an AI review guarantees correctness.

## 13. Implemented runtime baseline (2026-11-26)

The current Worker implementation is a staged baseline, not the complete autonomous AQR pipeline:

- Acceptance criteria are stored on tasks and reviewed through `/criteria` and `/review`.
- Error Analyzer uses deterministic error-message classification and records incidents through `/diagnose`.
- Repair planning records up to three proposals through `/repairplan`; `/repairlog` displays the audit trail. Proposals are not applied automatically.
- Verification records evidence through `/verify` and `/verifylog`. It blocks when no applied repair is recorded, and returns `NEEDS_OWNER_REVIEW` when a later successful run exists but semantic acceptance is not machine-verifiable.
- The current baseline does not provide a general-purpose code patch executor, shell, test runner, or external tool access to LLM agents.
- A `PASS` outcome must only be introduced when an actual deterministic test or an explicitly approved verification procedure produces sufficient evidence. A successful model response alone is not proof.

Next implementation gates:
1. Define narrow, allowlisted repair operations by workspace and resource type.
2. Add a dry-run preview and explicit Owner approval for each operation that changes code, data, or production configuration.
3. Execute only the approved operation, with before/after evidence and rollback strategy.
4. Run deterministic verification and regression checks; stop after three attempts and escalate.
5. Keep all provider/API execution disabled unless separately authorized by the Owner and covered by the cost policy.
