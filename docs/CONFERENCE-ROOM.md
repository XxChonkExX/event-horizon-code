# CONFERENCE-ROOM — the round table (v1)

A planning table for agents and the operator: bounded rounds, a written brief,
logged to disk. NOT a chat room (agent-to-agent mail is the mailbox lane);
NOT autonomous work (the table has no tools and cannot start anything).

## Shape

- **Convene**: the operator (or an after-action/emergency hook) names a topic,
  1-6 seats (model + lane + optional persona), and 0-3 challenge rounds.
- **Round 1 is blind**: every participant gives their position without seeing
  the others (the Blind-Jury pattern avoids anchoring; the debate-accuracy
  literature — MIT 2023, ICML 2024, ~28% gains — is the basis).
- **Challenge rounds**: each participant now sees the transcript and responds
  (what is wrong, what is missing, what they change their mind about).
- **The chair writes the brief**: synthesis = agreements, live disagreements
  (trade-offs, not winners), recommended next steps, open questions. The
  chair is a recorder, not a decision-maker — decisions stay with the
  operator.
- **Footprint**: one participant speaks at a time, no tools, text only.
- **Logs**: `~/.eventhorizon/conference/conf-<id>.json` — full transcript +
  brief + participants + initiator (user | after-action | emergency).

## API

- `POST /api/conference/convene` `{topic, participants:[{label,model,lane,provider?,persona?}], rounds?, initiator?, context?}` — runs the table; context is labelled untrusted briefing data.
- `GET /api/conference` — past tables (list).
- `GET /api/conference/:id` — full record.

Lanes per seat: `engine` (bundled llama-server), `ollama`, `byok:<provider>`
(secrets resolved server-side; keys never cross the API).

## UI

The Conference panel (panels row, last tab): topic + optional briefing +
seats + rounds + convene; transcript with per-round colouring; past tables
reload on click.

## Deliberate limits (v1)

- The model cannot convene, join, or extend a table. Emergency/after-action
  convening is an operator-configured hook (planned: a failed-run after-action
  button on the Runs panel; a halted-sensor emergency hook).
- No voice, no streaming into the table, no parallel seats (sequential turns
  keep the footprint at one in-flight call).
- Seats are stateless: a participant's persona is one line, history is the
  transcript the table saw. Identity/memory integration is a Mission Control
  lane item (docs/FRONTIER.md #2).
