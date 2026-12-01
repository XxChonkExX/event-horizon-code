# PLAN-MODE — research & planning mode (v1)

OpenCode-style: a turn where the model may investigate but not act. The
answer is a written plan.

## Mechanics (server-enforced)

- `POST /api/acp/session/prompt {params: {plan: true, ...}}` or the composer's
  **`/plan`** prefix.
- The toolset is filtered to read-only + research: `read, ls, grep, glob,
  engram_search, calc_verify, code_complete, tool_search, todo, websearch,
  webfetch`. Everything else — edit, write, bash, run_js, verify, screenshot,
  remember, mcp_*, sensor/camera tools — **is not advertised**, so no approval
  grant can reach it: the tools are absent, not denied.
- The system prompt states the mode and requires the final answer to be a
  concrete ordered PLAN (steps, files touched, risks, open questions).
- Audited: `acp.session.prompt` notes `:plan` on the turn.

## Why not just "ask me first"

Plan mode is cheaper and safer than approval-gated everything: the model
cannot even propose a mutation through a tool in this mode, and the operator
reads a plan instead of a pile of approval cards. Approve-then-execute stays
available for the work itself: take the plan into a normal turn.
