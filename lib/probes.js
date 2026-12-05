// Live, unauthenticated probes the research agent can run against a provider.
// They never log in, never submit forms, and never send credentials: they only
// read public metadata and observe how endpoints respond to a deliberately
// invalid client. Results are recorded by this code (not written by the model),
// so a guide's "tested" evidence is traceable to an actual HTTP exchange.

import dns from "node:dns/promises";
import net from "node:net";

const UA = "oauth-guide-probe/0.1 (+research bot; read-only)";
const TIMEOUT_MS = 9000;
const MAX_BODY = 300_000;
const MAX_REDIRECTS = 5;

export const FAKE_CLIENT_ID = "probe-invalid-client-id";
export const PROBE_REDIRECT = "https://example.com/oauth/callback";

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
}

async function assertPublicUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`not a valid URL: ${raw}`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("only http(s) URLs can be probed");
  if (u.username || u.password) throw new Error("URLs with credentials are not allowed");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("private host");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("host resolves to a private address");
  return u;
}

async function readLimited(res) {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  while (size < MAX_BODY) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

// Fetch with manual redirects so every hop is checked against the SSRF guard
// and recorded (where a provider sends an invalid client is itself evidence).
async function request(url, { method = "GET", body, headers = {} } = {}) {
  const hops = [];
  let current = url;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const u = await assertPublicUrl(current);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(u, {
        method: i === 0 ? method : "GET",
        body: i === 0 ? body : undefined,
        headers: { "user-agent": UA, accept: "text/html,application/json;q=0.9,*/*;q=0.8", ...headers },
        redirect: "manual",
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(t);
    }
    const loc = res.headers.get("location");
    hops.push({ url: u.toString(), status: res.status, location: loc || null });
    if (res.status >= 300 && res.status < 400 && loc) {
      res.body?.cancel().catch(() => {});
      current = new URL(loc, u).toString();
      continue;
    }
    const text = await readLimited(res);
    return { hops, final: res, text, contentType: res.headers.get("content-type") || "" };
  }
  return { hops, final: null, text: "", contentType: "" };
}

function pageSummary(text, contentType) {
  if (/json/.test(contentType) || /^\s*[{[]/.test(text)) {
    return { kind: "json", snippet: text.slice(0, 600) };
  }
  const title = (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.replace(/\s+/g, " ").trim() || "";
  const plain = text
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  const errHits = [];
  const re = /(invalid[_ ]client[^.]{0,80}|client[_ ]id[^.]{0,80}|redirect[_ ]uri[^.]{0,80}|error[^.]{0,100}|not (?:found|valid|registered)[^.]{0,80}|doesn.t exist[^.]{0,60}|unauthori[sz]ed[^.]{0,60})/gi;
  let m;
  while ((m = re.exec(plain)) && errHits.length < 4) errHits.push(m[0].trim());
  return { kind: "html", title, snippet: plain.slice(0, 400), error_phrases: errHits };
}

function looksLikeLogin(url) {
  return /login|signin|sign-in|sign_in|auth|session|account/i.test(url);
}

function redactQuery(u) {
  try {
    const x = new URL(u);
    return x.origin + x.pathname + (x.search ? "?" + [...x.searchParams.keys()].map((k) => `${k}=…`).join("&") : "");
  } catch {
    return u;
  }
}

// ---------- probe 1: OAuth / OIDC discovery metadata ----------
export async function checkOAuthMetadata({ url }) {
  const base = await assertPublicUrl(url);
  const origin = base.origin;
  const path = base.pathname.replace(/\/$/, "");
  const candidates = [
    `${origin}/.well-known/oauth-authorization-server`,
    `${origin}/.well-known/openid-configuration`,
    `${origin}/.well-known/oauth-protected-resource`,
  ];
  if (path && path !== "/") {
    candidates.push(`${origin}/.well-known/oauth-authorization-server${path}`);
    candidates.push(`${origin}${path}/.well-known/openid-configuration`);
    candidates.push(`${origin}/.well-known/oauth-protected-resource${path}`);
  }
  const found = [];
  const misses = [];
  for (const c of candidates) {
    try {
      const r = await request(c, { headers: { accept: "application/json" } });
      const status = r.final?.status ?? 0;
      let json = null;
      try {
        json = JSON.parse(r.text);
      } catch {}
      if (status === 200 && json && typeof json === "object") {
        found.push({
          url: c,
          issuer: json.issuer ?? null,
          authorization_endpoint: json.authorization_endpoint ?? null,
          token_endpoint: json.token_endpoint ?? null,
          registration_endpoint: json.registration_endpoint ?? null,
          code_challenge_methods_supported: json.code_challenge_methods_supported ?? null,
          grant_types_supported: json.grant_types_supported ?? null,
          token_endpoint_auth_methods_supported: json.token_endpoint_auth_methods_supported ?? null,
          scopes_supported: Array.isArray(json.scopes_supported) ? json.scopes_supported.slice(0, 40) : null,
          authorization_servers: json.authorization_servers ?? null,
          resource: json.resource ?? null,
        });
      } else {
        misses.push(`${c} -> ${status}${r.final ? "" : " (redirect loop)"}`);
      }
    } catch (e) {
      misses.push(`${c} -> error: ${e.message}`);
    }
  }
  const dcr = found.find((f) => f.registration_endpoint);
  const pkce = found.find((f) => Array.isArray(f.code_challenge_methods_supported));
  const summary = found.length
    ? `Found ${found.length} metadata document(s). Dynamic client registration endpoint: ${dcr ? dcr.registration_endpoint : "none advertised"}. PKCE methods: ${pkce ? pkce.code_challenge_methods_supported.join(", ") : "not advertised"}.`
    : `No OAuth/OIDC discovery metadata at ${origin}.`;
  return { ok: found.length > 0, summary, found, misses };
}

// ---------- probe 2: authorize endpoint with an invalid client ----------
export async function probeAuthorizeEndpoint({ authorize_url, scope, extra_params }) {
  const u = await assertPublicUrl(authorize_url);
  const p = u.searchParams;
  if (!p.has("client_id")) p.set("client_id", FAKE_CLIENT_ID);
  if (!p.has("redirect_uri")) p.set("redirect_uri", PROBE_REDIRECT);
  if (!p.has("response_type")) p.set("response_type", "code");
  if (!p.has("state")) p.set("state", "probe123");
  if (scope && !p.has("scope")) p.set("scope", scope);
  if (extra_params && typeof extra_params === "object") {
    for (const [k, v] of Object.entries(extra_params)) if (typeof v === "string") p.set(k, v);
  }
  const r = await request(u.toString());
  const status = r.final?.status ?? 0;
  const page = pageSummary(r.text, r.contentType);
  const finalUrl = r.hops.at(-1)?.url || u.toString();
  const redirectedToCallback = r.hops.some((h) => h.location && h.location.startsWith(PROBE_REDIRECT));
  const callbackHop = r.hops.find((h) => h.location && h.location.startsWith(PROBE_REDIRECT));
  let callbackError = null;
  if (callbackHop) {
    const cb = new URL(callbackHop.location);
    callbackError = { error: cb.searchParams.get("error"), error_description: cb.searchParams.get("error_description") };
  }
  let interpretation;
  if (redirectedToCallback) {
    interpretation = "Endpoint is live but redirected an unregistered client back to an unregistered redirect_uri with an error (unusual; note it).";
  } else if (status >= 500 || status === 0) {
    interpretation = "Endpoint did not respond normally.";
  } else if (r.hops.length > 1 && new URL(finalUrl).pathname !== u.pathname && /login|signin|sign-in|sign_in|session/i.test(new URL(finalUrl).pathname + new URL(finalUrl).hostname) && !(page.error_phrases || []).some((e) => /client/i.test(e))) {
    interpretation = "Endpoint is live and sends the user to a login page before validating the client (the invalid client_id is only rejected after sign-in).";
  } else if (page.error_phrases?.length || /error|invalid/i.test(page.snippet || "")) {
    interpretation = "Endpoint is live and rejects an unknown client_id with an error page (expected for a correct authorize URL).";
  } else if (looksLikeLogin(finalUrl)) {
    interpretation = "Endpoint is live and sends the user to a login page before validating the client (validation happens after sign-in).";
  } else {
    interpretation = "Endpoint responded; no explicit client error was visible.";
  }
  return {
    ok: status > 0 && status < 500,
    summary: `${interpretation} Final status ${status}.`,
    hops: r.hops.map((h) => ({ status: h.status, url: redactQuery(h.url), location: h.location ? redactQuery(h.location) : null })),
    callback_error: callbackError,
    page,
  };
}

// ---------- probe 3: token endpoint with a bogus code ----------
export async function probeTokenEndpoint({ token_url }) {
  await assertPublicUrl(token_url);
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: "probe-invalid-code",
    client_id: FAKE_CLIENT_ID,
    client_secret: "probe-invalid-secret",
    redirect_uri: PROBE_REDIRECT,
  });
  const r = await request(token_url, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
  });
  const status = r.final?.status ?? 0;
  const page = pageSummary(r.text, r.contentType);
  return {
    ok: status > 0 && status < 500,
    summary: `Token endpoint answered ${status} to a bogus code (${page.kind}). ${page.kind === "json" ? "Error body: " + page.snippet.slice(0, 200) : page.title || ""}`,
    status,
    page,
  };
}

// ---------- probe 4: does a URL resolve, and is it behind a login? ----------
export async function checkUrl({ url }) {
  const r = await request(url);
  const status = r.final?.status ?? 0;
  const finalUrl = r.hops.at(-1)?.url || url;
  const page = pageSummary(r.text, r.contentType);
  const login = r.hops.length > 1 && looksLikeLogin(finalUrl) && !looksLikeLogin(url);
  return {
    ok: status >= 200 && status < 400,
    summary: `${status}${r.hops.length > 1 ? ` after ${r.hops.length - 1} redirect(s) to ${redactQuery(finalUrl)}` : ""}${login ? " (behind a login)" : ""}${page.title ? ` — "${page.title.slice(0, 90)}"` : ""}`,
    status,
    final_url: redactQuery(finalUrl),
    behind_login: login,
    page: { title: page.title, snippet: (page.snippet || "").slice(0, 300) },
  };
}

export const PROBE_TOOLS = {
  check_oauth_metadata: {
    fn: checkOAuthMetadata,
    kind: "oauth_metadata",
    target: (i) => i.url,
    def: {
      name: "check_oauth_metadata",
      description:
        "Fetch OAuth 2.0 / OpenID Connect discovery documents (RFC 8414 /.well-known/oauth-authorization-server, /.well-known/openid-configuration, RFC 9728 /.well-known/oauth-protected-resource) from a host. Reveals authorize/token endpoints, whether PKCE is advertised, and whether dynamic client registration (registration_endpoint) exists. Try it on the provider's auth host, API host, and any official MCP server URL.",
      input_schema: {
        type: "object",
        properties: { url: { type: "string", description: "Any URL on the host to check, e.g. https://login.example.com or https://mcp.example.com/mcp" } },
        required: ["url"],
        additionalProperties: false,
      },
    },
  },
  probe_authorize_endpoint: {
    fn: probeAuthorizeEndpoint,
    kind: "authorize_endpoint",
    target: (i) => i.authorize_url,
    def: {
      name: "probe_authorize_endpoint",
      description:
        "Send a browser-style GET to an OAuth authorize URL using a deliberately invalid client_id and redirect_uri, without logging in. Shows whether the endpoint is live, where it redirects, and the exact error text a developer would see for a misconfigured client. Use it to confirm the authorize URL from the docs.",
      input_schema: {
        type: "object",
        properties: {
          authorize_url: { type: "string", description: "The authorization endpoint, e.g. https://example.com/oauth/authorize" },
          scope: { type: "string", description: "Optional scope string to include" },
        },
        required: ["authorize_url"],
        additionalProperties: false,
      },
    },
  },
  probe_token_endpoint: {
    fn: probeTokenEndpoint,
    kind: "token_endpoint",
    target: (i) => i.token_url,
    def: {
      name: "probe_token_endpoint",
      description:
        "POST a bogus authorization code with a fake client to a token endpoint to confirm it is live and see its error format (e.g. invalid_client / invalid_grant). Never sends real credentials.",
      input_schema: {
        type: "object",
        properties: { token_url: { type: "string" } },
        required: ["token_url"],
        additionalProperties: false,
      },
    },
  },
  check_url: {
    fn: checkUrl,
    kind: "url_check",
    target: (i) => i.url,
    def: {
      name: "check_url",
      description:
        "Check that a URL (developer console, app-creation page, docs page) resolves, where it redirects, and whether it sits behind a login. Use it to confirm the links you will put in the guide.",
      input_schema: {
        type: "object",
        properties: { url: { type: "string" } },
        required: ["url"],
        additionalProperties: false,
      },
    },
  },
};

export async function runProbe(name, input) {
  const tool = PROBE_TOOLS[name];
  if (!tool) throw new Error(`unknown probe ${name}`);
  return tool.fn(input);
}
