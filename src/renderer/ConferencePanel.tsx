// Event Horizon Code - Conference Room panel
// A round table, not a chat: the operator convenes bounded rounds over one
// topic, each participant speaks in turn (one model call at a time - minimal
// footprint), a chair writes the brief, and the transcript is on disk for
// review (GET /api/conference/:id). Text only; no tools; no side effects.

import { createSignal, onMount, onCleanup, For, Show } from "solid-js";
import { apiJson, apiFetch } from "./api";

type ConferenceListItem = { id: string; topic: string; initiator: string; startedAt: string; endedAt?: string; participants: number };
type ConferenceRecord = {
  id: string; topic: string; initiator: string; startedAt: string; endedAt?: string;
  participants: Array<{ label: string; model: string; lane: string }>;
  transcript: Array<{ round: number; speaker: string; kind: string; text: string; at: string }>;
  brief?: string; error?: string;
};
type Participant = { label: string; model: string; lane: "engine" | "ollama" | "byok"; provider?: string; persona?: string };

export default function ConferencePanel() {
  const [past, setPast] = createSignal<ConferenceListItem[]>([]);
  const [topic, setTopic] = createSignal("");
  const [context, setContext] = createSignal("");
  const [participants, setParticipants] = createSignal<Participant[]>([
    { label: "architect", model: "gemma-4-E4B-it-Q4_K_M.gguf", lane: "engine" },
    { label: "reviewer", model: "gemma-4-E4B-it-Q4_K_M.gguf", lane: "engine", persona: "You are a skeptical senior reviewer: hunt for risks, missing tests and hidden coupling." },
  ]);
  const [rounds, setRounds] = createSignal(1);
  const [running, setRunning] = createSignal(false);
  const [record, setRecord] = createSignal<ConferenceRecord | null>(null);
  const [error, setError] = createSignal("");

  const refresh = async (): Promise<void> => {
    try {
      const d = (await apiJson("/api/conference")) as { conferences?: ConferenceListItem[] };
      setPast(d.conferences ?? []);
    } catch { /* runtime offline - stated on convene */ }
  };
  onMount(() => { void refresh(); });
  onCleanup(() => { /* nothing long-lived here */ });

  const setP = (i: number, patch: Partial<Participant>): void => {
    setParticipants((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  };

  const convene = async (): Promise<void> => {
    if (!topic().trim() || running()) return;
    setRunning(true); setError("");
    try {
      const res = await apiFetch("/api/conference/convene", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ topic: topic(), participants: participants(), rounds: rounds(), initiator: "user", context: context() || undefined }),
        timeoutMs: 15 * 60_000,
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; conference?: ConferenceRecord; error?: string };
      if (!res.ok || !d.conference) setError(d.error ?? `the runtime answered ${res.status}`);
      else setRecord(d.conference);
      void refresh();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally { setRunning(false); }
  };

  const open = async (id: string): Promise<void> => {
    try {
      const d = (await apiJson(`/api/conference/${encodeURIComponent(id)}`)) as ConferenceRecord;
      setRecord(d);
    } catch (e) { setError(String((e as Error).message ?? e)); }
  };

  return (
    <div class="panel-body" style={{ padding: "10px", "overflow-y": "auto", height: "100%", "box-sizing": "border-box" }}>
      <div style={{ display: "flex", gap: "8px", "align-items": "center", "margin-bottom": "8px" }}>
        <strong style={{ color: "#22d3ee" }}>Conference Room</strong>
        <span style={{ color: "#8f8f9c", "font-size": "11px" }}>bounded rounds · logged · text only</span>
      </div>

      <textarea
        value={topic()}
        onInput={(e) => setTopic(e.currentTarget.value)}
        placeholder="Topic: what should the table discuss?"
        rows={2}
        style={{ width: "100%", "box-sizing": "border-box", background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "6px", padding: "6px", font: "12px system-ui" }}
      />
      <textarea
        value={context()}
        onInput={(e) => setContext(e.currentTarget.value)}
        placeholder="Optional briefing data (paths, constraints, error text) - treated as untrusted project data"
        rows={2}
        style={{ width: "100%", "box-sizing": "border-box", background: "#0b0b10", color: "#8f8f9c", border: "1px solid #26262e", "border-radius": "6px", padding: "6px", font: "12px system-ui", "margin-top": "6px" }}
      />

      <For each={participants()}>
        {(p, i) => (
          <div style={{ display: "flex", gap: "4px", "margin-top": "6px", "align-items": "center" }}>
            <input value={p.label} onInput={(e) => setP(i(), { label: e.currentTarget.value })} placeholder="name" style={{ width: "90px", background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "4px", padding: "3px", font: "11px system-ui" }} />
            <input value={p.model} onInput={(e) => setP(i(), { model: e.currentTarget.value })} placeholder="model" style={{ flex: "1", background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "4px", padding: "3px", font: "11px system-ui" }} />
            <select value={p.lane} onChange={(e) => setP(i(), { lane: e.currentTarget.value as Participant["lane"] })} style={{ background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "4px", padding: "3px", font: "11px system-ui" }}>
              <option value="engine">engine</option>
              <option value="ollama">ollama</option>
              <option value="byok">byok</option>
            </select>
            <Show when={p.lane === "byok"}>
              <input value={p.provider ?? ""} onInput={(e) => setP(i(), { provider: e.currentTarget.value })} placeholder="provider" style={{ width: "70px", background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "4px", padding: "3px", font: "11px system-ui" }} />
            </Show>
            <button onClick={() => setParticipants((ps) => ps.filter((_, j) => j !== i()))} style={{ background: "transparent", color: "#8f8f9c", border: "none", cursor: "pointer" }}>×</button>
          </div>
        )}
      </For>
      <div style={{ display: "flex", gap: "8px", "margin-top": "6px", "align-items": "center" }}>
        <button onClick={() => setParticipants((ps) => [...ps, { label: `seat ${ps.length + 1}`, model: "gemma-4-E4B-it-Q4_K_M.gguf", lane: "engine" }])} style={{ background: "#14141c", color: "#22d3ee", border: "1px solid #26262e", "border-radius": "4px", padding: "3px 8px", cursor: "pointer", font: "11px system-ui" }}>+ seat</button>
        <label style={{ color: "#8f8f9c", "font-size": "11px" }}>
          challenge rounds
          <input type="number" min="0" max="3" value={rounds()} onInput={(e) => setRounds(Math.max(0, Math.min(3, Number(e.currentTarget.value) || 0)))} style={{ width: "40px", "margin-left": "4px", background: "#0b0b10", color: "#d6d6de", border: "1px solid #26262e", "border-radius": "4px", padding: "2px" }} />
        </label>
        <button
          disabled={running() || !topic().trim()}
          onClick={() => void convene()}
          style={{ background: running() ? "#14141c" : "#0e3a44", color: "#22d3ee", border: "1px solid #155e6b", "border-radius": "4px", padding: "4px 14px", cursor: running() ? "wait" : "pointer", font: "12px system-ui", "margin-left": "auto" }}
        >
          {running() ? "in session…" : "convene"}
        </button>
      </div>
      <Show when={error()}><div style={{ color: "#f85149", "font-size": "11px", "margin-top": "6px" }}>{error()}</div></Show>

      <Show when={record()}>
        {(r) => (
          <div style={{ "margin-top": "10px" }}>
            <div style={{ color: "#8f8f9c", "font-size": "11px", "margin-bottom": "4px" }}>
              {r().id} · {r().participants.length} seats · {r().initiator}{r().endedAt ? " · ended" : " · in session"}
            </div>
            <For each={r().transcript}>
              {(t) => (
                <div style={{ "margin-bottom": "8px", padding: "6px", background: t.kind === "synthesis" ? "#0e2430" : "#101018", "border-radius": "6px", border: "1px solid #1c1c24" }}>
                  <div style={{ color: t.kind === "synthesis" ? "#22d3ee" : "#8f8f9c", "font-size": "10px", "margin-bottom": "3px" }}>
                    R{t.round} · {t.speaker} ({t.kind})
                  </div>
                  <div style={{ color: "#d6d6de", "font-size": "12px", "white-space": "pre-wrap" }}>{t.text}</div>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>

      <div style={{ "margin-top": "12px" }}>
        <div style={{ color: "#8f8f9c", "font-size": "11px", "margin-bottom": "4px" }}>past tables</div>
        <For each={past()}>
          {(c) => (
            <div onClick={() => void open(c.id)} style={{ color: "#22d3ee", "font-size": "11px", cursor: "pointer", "margin-bottom": "3px", "text-decoration": "underline" }}>
              {new Date(c.startedAt).toLocaleString()} · {c.topic.slice(0, 60)}
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
