---
name: rakit-agent
description: Continue a client website project from Rakit documents and dependency-ready tasks, implementing and verifying work while retaining project memory.
---

# Rakit agent

Use Rakit as project memory, not as proof that a client website is implemented.
Read the repository's instructions and current code before choosing an approach.

For an exported handoff, read AGENTS.md, docs/prd.md, architecture, design and
plan.json. For a connected instance, use the Rakit CLI from its checkout, with
RAKIT_URL and RAKIT_TOKEN in the environment. Never print a live token or key.

1. Read `npm run cli -- plan PROJECT_ID` for intent and current context.
2. Get `npm run cli -- next PROJECT_ID`. Resume the active task if present.
3. Start the task with `task PROJECT_ID TASK_ID start`.
4. Inspect relevant code, implement the task, verify observable acceptance
   criteria and handle similar defects within the authorized scope.
5. Complete with `task PROJECT_ID TASK_ID complete --note "actual checks/results/files"`.
   If blocked, use `fail --note "actual blocker and what was tried"` instead.
6. Get the next task. Continue the scope authorized by the user, updating local
   STATE.md at meaningful checkpoints. Do not silently redefine completion.

Failed tasks can be reset for a justified retry. Use new follow-up tasks for scope
changes to completed work. Do not reset a completed task merely to escape history;
reopening requires an explicit reason and preserves dependency constraints.

Repository context sync is optional and independent of implementation. Index
locally first, inspect .rakit/context.json, and only sync with --confirm when the
user's authorization covers sending that context to the configured Rakit server.
Raw snippets require --snippets; never bypass secret-file or ignore exclusions.

The user authorizes real deployments, purchases and external client communication.
Ordinary task/phase boundaries are progress checkpoints, not automatic permission
gates. Report precisely what was implemented and tested, plus remaining unknowns.
