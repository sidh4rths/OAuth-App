// Offline test of the agent loop. Starts a fake Messages API that streams a
// scripted conversation (server-side search -> client probe tool call -> dossier
// -> structured guide), points the SDK at it, and checks what generateGuide()
// does with it: runs the real probe, records it, overwrites model-written
// probes, flags unopened sources, and downgrades unbacked "tested" claims.
// It does NOT prove the real API accepts the request; only a live run does.
import http from "node:http";
import fs from "node:fs";

const sample = JSON.parse(fs.readFileSync(new URL("../data/guides/linear.json", import.meta.url)));
const fakeGuide = structuredClone(sample);
delete fakeGuide.meta;
fakeGuide.app.slug = "Mock App!!";
fakeGuide.evidence.probes = [{ kind: "made_up", target: "https://invented.example", result: "model-invented probe", ok: true }];
fakeGuide.evidence.sources = [
  { title: "Opened page", url: "https://linear.app/developers/oauth-2-0-authentication", official: true },
  { title: "Never opened", url: "https://nowhere.example/doc", official: false },
];

let call = 0;
const seenRequests = [];

function sse(res, events) {
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const e of events) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
  res.end();
}
const start = (stop_reason) => ({ type: "message_start", message: { id: `msg_${call}`, type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, usage: { input_tokens: 100, output_tokens: 0 } } });
const end = (stop_reason) => [
  { type: "message_delta", delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 50 } },
  { type: "message_stop" },
];
const textBlock = (index, text) => [
  { type: "content_block_start", index, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index, delta: { type: "text_delta", text } },
  { type: "content_block_stop", index },
];

const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const parsed = JSON.parse(body);
    seenRequests.push({ url: req.url, beta: req.headers["anthropic-beta"], body: parsed });
    call++;
    if (call === 1) {
      // server-side search + a client probe tool call
      sse(res, [
        start(),
        { type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "", signature: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Check Linear docs and probe the MCP server." } },
        { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "sig" } },
        { type: "content_block_stop", index: 0 },
        { type: "content_block_start", index: 1, content_block: { type: "server_tool_use", id: "srvtoolu_1", name: "web_fetch", input: {} } },
        { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: JSON.stringify({ url: "https://linear.app/developers/oauth-2-0-authentication" }) } },
        { type: "content_block_stop", index: 1 },
        { type: "content_block_start", index: 2, content_block: { type: "web_fetch_tool_result", tool_use_id: "srvtoolu_1", content: { type: "web_fetch_result", url: "https://linear.app/developers/oauth-2-0-authentication", content: { type: "document", source: { type: "text", media_type: "text/plain", data: "doc" } } } } },
        { type: "content_block_stop", index: 2 },
        { type: "content_block_start", index: 3, content_block: { type: "tool_use", id: "toolu_1", name: "check_oauth_metadata", input: {} } },
        { type: "content_block_delta", index: 3, delta: { type: "input_json_delta", partial_json: JSON.stringify({ url: "https://mcp.linear.app/mcp" }) } },
        { type: "content_block_stop", index: 3 },
        ...end("tool_use"),
      ]);
    } else if (call === 2) {
      const last = parsed.messages.at(-1);
      const ok = last.role === "user" && last.content[0].type === "tool_result" && last.content[0].tool_use_id === "toolu_1";
      sse(res, [start(), ...textBlock(0, ok ? "RESEARCH DOSSIER: Linear supports DCR at mcp.linear.app (probe:check_oauth_metadata)." : "BAD: no tool result"), ...end("end_turn")]);
    } else if (call === 3) {
      // first draft: fenced and missing a required key, to exercise the repair pass
      const { next_step, ...broken } = fakeGuide;
      sse(res, [start(), ...textBlock(0, "```json\n" + JSON.stringify(broken) + "\n```"), ...end("end_turn")]);
    } else {
      sse(res, [start(), ...textBlock(0, JSON.stringify(fakeGuide)), ...end("end_turn")]);
    }
  });
});

await new Promise((r) => server.listen(0, r));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.ANTHROPIC_API_KEY = "test-key-not-real";
const { generateGuide } = await import("../lib/agent.js");

const events = [];
const guide = await generateGuide("Mock App", (e) => events.push(e));
server.close();

const checks = [
  ["4 API calls (2 research turns + draft + repair)", call === 4],
  ["fallback beta header sent", (seenRequests[0].beta || "").includes("server-side-fallback-2026-07-01")],
  ["web tools declared", seenRequests[0].body.tools.some((t) => t.type === "web_search_20260209")],
  ["write prompt carries the schema (no strict grammar)", !seenRequests[2].body.output_config?.format && seenRequests[2].body.system.includes('"next_step"')],
  ["repair turn names the missing key", seenRequests[3].body.messages.at(-1).content.includes("$.next_step: missing")],
  ["probe tool result sent back", seenRequests[1].body.messages.at(-1).content[0].type === "tool_result"],
  ["dossier received by write call", seenRequests[2].body.messages[0].content.includes("RESEARCH DOSSIER")],
  ["real probe recorded (DCR found)", guide.evidence.probes.length === 1 && /registration endpoint: https:\/\/mcp\.linear\.app\/register/i.test(guide.evidence.probes[0].result)],
  ["model-invented probe discarded", !guide.evidence.probes.some((p) => p.kind === "made_up")],
  ["slug sanitized", guide.app.slug === "mock-app"],
  ["opened source marked", guide.evidence.sources[0].opened_by_agent === true],
  ["unopened source flagged", guide.evidence.sources[1].opened_by_agent === false && guide.meta.unopened_sources.length === 1],
  ["events streamed: fetch, probe, probe_result, thinking", ["fetch", "probe", "probe_result", "thinking"].every((t) => events.some((e) => e.type === t))],
];
let fail = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "✓" : "✕"} ${name}`);
  if (!ok) fail++;
}
process.exit(fail ? 1 : 0);
