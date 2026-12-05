# OAuth App Guides

**Live demo:** https://oauth-app-t90y.onrender.com (free Render instance: the first visit after it has been idle can take 30–60 seconds to wake up). Browsing the library is open; starting a live generation asks for an access code, which is shared with reviewers separately so the API key can't be spent by strangers.

Look up an app and find out what it takes to get a production OAuth app for it: whether you can start today, how much hands-on work and waiting to expect, what triggers a review, what will block you, and which steps an agent can do for you. If the app isn't in the library, a research agent investigates it live and writes a shareable guide.

- **Library:** 10 curated guides, chosen because each sets up a different challenge (below), plus one guide the live agent wrote (Notion), fact-checked and corrected.
- **Live generation:** submit a name or website. The agent searches, reads the provider's docs, probes the provider's OAuth endpoints, and writes a guide in 2–4 minutes. You can watch the activity feed while it works.
- **Every guide** has a verdict, separate hands-on and approval-wait times, a step-by-step path you can tick off (each step marked *agent can do* / *you* / *wait on provider*), gotchas, "if you're blocked" fixes, scopes, requirements, a copyable prompt for your coding agent, Markdown export, and an evidence section that labels each claim *tested live*, *official docs*, *community reports* or *uncertain*.

## Setup

Requires Node 22.9+ (for `--env-file-if-exists`).

```bash
npm install
cp .env.example .env        # add ANTHROPIC_API_KEY to enable live generation
npm start                   # http://localhost:3000
```

The library works without a key. Without one, live generation is switched off and the UI says so.

Other commands:

```bash
npm test                                   # schema-check all guides + offline agent-loop test (mock API, no key needed)
npm run generate -- "Notion" "zoom.us"     # run the agent from the CLI, saves to data/generated/
```

**Deploying:** the repo includes a `Dockerfile` and a `render.yaml`. Set `ANTHROPIC_API_KEY`, and set `DEMO_TOKEN` too so strangers can't spend your credits: the UI asks for that code before it starts a live generation. Generated guides are written to `data/generated/`, so give the service a persistent disk (or set `GENERATED_DIR`) if you want them to survive restarts. The demo above runs on Render's free plan with no disk, so guides generated there disappear on restart; the curated guides and the Notion guide ship with the repo and always stay.

## The problem, as I understood it

A developer's agent integration has three layers:

1. **The provider OAuth app:** one client registration per developer, with a client ID/secret, redirect URIs, scopes and the branding users see on the consent screen.
2. **The integration:** the developer's code that runs the OAuth flow and stores tokens.
3. **Connections:** one grant per end user against that app.

Managed-auth platforms let you borrow a shared app while prototyping. For production you usually want your own app, so users see your brand on the consent screen and you control rate limits and approvals. That's where developers get stuck.

Researching ten providers showed that what makes this hard is rarely the OAuth protocol itself. It's the things around it:

- **Who has to say yes, and when.** Sometimes nobody (GitHub, Linear). Sometimes the provider, triggered by scope choice (Google), by public distribution (Slack, HubSpot), or by packaging (Salesforce). Sometimes each customer's admin (GitHub org approval, Salesforce installs, Linear app approvals).
- **Soft limits that make an unapproved app unusable before you hit any hard wall.** Examples: Google's 100-user lifetime cap and 7-day refresh tokens in Testing, HubSpot's 25-install cap for unlisted apps, Slack's 1 request/minute history limit for apps outside the Marketplace.
- **Recent rule changes** that make most blog posts wrong. Examples: Salesforce blocking new Connected Apps, HubSpot retiring legacy public apps, Linear and GitHub OAuth tokens starting to expire.
- **Dynamic client registration through an official MCP server.** Where it exists (Linear), an MCP-based agent may not need to register an app at all. That's worth knowing before you start.

So each guide leads with a verdict, separates hands-on time from waiting time, and spells out the gates, the soft limits and the date-sensitive facts with evidence.

## Key decisions

- **Scope: depth over breadth.** I wrote ten deep, checked guides that cover the main patterns instead of 100 shallow ones. The live agent covers everything else, and the schema keeps every guide the same shape.

| App | Pattern |
|---|---|
| GitHub | Easy and self-serve. Pick GitHub App vs OAuth App up front. Blocker: org admin approval. |
| Linear | Easy. Tokens now expire. MCP server with dynamic client registration (no app needed). |
| HubSpot | Moderate. Platform migration (CLI projects). 25-install cap until you're listed on the Marketplace. |
| Slack | Hard for agents. Rate-limited outside the Marketplace. Needs 10 installs before review. Review takes up to about 12 weeks. |
| Salesforce | Hard. External Client Apps, managed packaging, per-org install, AppExchange security review. |
| Google (Gmail) | Hard. Restricted scopes mean verification plus an annual paid CASA security assessment. |
| Microsoft Outlook (Graph) | Moderate. Self-serve Entra registration and publisher verification, but since late 2025 most work tenants need admin consent for mail scopes by default. |
| Zoom | Hard. Unpublished apps only work in your own account; reaching anyone else needs a two-phase review (or a time-boxed Beta URL). |
| QuickBooks Online | Moderate. Production keys need Intuit to approve a compliance questionnaire; data reads are metered under the App Partner Program; refresh tokens now have a 5-year hard cap. |
| Instagram (Meta) | Hard. Business accounts only, App Review per permission with screencasts, Business Verification, and only app-role users can connect until approved. |

- **"Attempt the setup" means probes, not signups.** Creating accounts and apps needs logins, terms acceptance and sometimes payment, which a developer has to do. So agents attempt everything up to the login wall:
  - fetch OAuth/OIDC discovery metadata, which shows PKCE support and dynamic client registration;
  - call the authorize and token endpoints with a deliberately invalid client, which confirms the URLs and captures the real error format;
  - check that console links resolve.

  This turned up facts the docs don't make obvious. For example, GitHub publishes OAuth metadata only at a path-suffixed URL, and HubSpot's token endpoint is now date-versioned and rejects query-string parameters.
- **Evidence is recorded by code, not claimed by the model.** In live guides the probe log comes from the server's own HTTP log, and anything the model wrote there is thrown away. Sources the agent cited but never opened are flagged, and "tested" claims are downgraded when no probe succeeded. `npm test` checks each of these behaviours.
- **Two-phase agent.** Phase 1 is an investigation loop on the Messages API: server-side web search and web fetch, plus four client-side probe tools that my server runs. Phase 2 turns the dossier into JSON matching `lib/guide-schema.json`. I first used strict structured outputs for this, but the first real run showed the API rejects the schema as too large to compile into a grammar. Phase 2 now puts the schema in the prompt, validates the reply in code (`lib/validate.js`, the same check `npm test` runs on every guide file), and sends any errors back for up to two repairs, so the UI can still always render the result.

  I used the Messages API rather than a hosted agent runtime because the probes run on my server and the UI streams every search, fetch and probe live. Model: Claude Opus 5.5, with adaptive thinking (summaries are streamed to the UI) and server-side fallback on refusals.
- **Managed auth as a first step.** `data/composio-managed.json` holds the 139 apps in [Composio's managed-auth directory](https://docs.composio.dev/toolkits/managed-auth) (checked 2026-12-05). When a guide's app is in it, the guide shows a "Prototype first" panel: users can connect through the shared app today while you work through registration and review. It also explains when you'll need your own app (branding on the consent screen, scopes outside the shared set, dedicated rate limits). All 10 library apps have a managed app. The four newest guides (Outlook, Zoom, QuickBooks, Instagram) also include a gotcha on when that provider forces you onto your own app.
- **Shareable.** Every guide has a permanent URL. Markdown export lets you paste a guide into a ticket or doc, and the print stylesheet gives you a PDF. Step progress is saved per browser.
- **Agent/human split on every step**, plus a ready-made prompt that hands the agent-doable steps (manifest, callback handler, policy drafts, scope justifications) to a coding agent.

## How the guidance was checked

1. **Research agents** (one per app) used official docs first and community sources for timelines, ran live probes, and labelled every claim. Their notes are in `research/<app>.md`: what they checked, what surprised them, and what they couldn't verify.
2. **An independent fact-checker agent** that never saw those notes picked 30 high-impact claims (3 per guide, across two rounds), found primary sources itself, and re-ran the "tested" probes. Results: `research/verification.md`. Summary below.
3. **The live agent's own output** was checked the same way (round 3): 17 claims from the Notion guide it generated from the search box.

**Results:**

| Verdict | Count |
|---|---|
| Confirmed (round 1, first 6 guides) | 14 of 18 |
| Confirmed, but missing a qualifier | 4 |
| Wrong, outdated or unverifiable | 0 |

All 7 "tested" probes the fact-checker re-ran gave the same results. All 11 corrections it listed are applied to the guides.

**The four nuance fixes:**
- **GitHub:** from January 5, 2027, new apps will only support expiring tokens, so the "you can disable expiry" advice has a deadline. The refresh token lasts 6 months *without use*.
- **HubSpot:** legacy public apps already became unsupported on September 15, 2026. The guide made this sound like a future event.
- **Slack:** the March 3, 2026 date for throttling existing unlisted installs has passed. The guide had treated it as an open conflict between Slack's pages; it now says every unlisted install is throttled.
- **Salesforce:** PKCE and refresh-token rotation can't be turned off once enabled, and the IP allowlist is capped at 256 IPs.

Two evidence labels were also wrong. Linear's "any paid plan can require app approval" was marked uncertain but is plainly documented. Several Salesforce "documented" claims rest on search-result excerpts, because developer.salesforce.com returns 403 to automated fetches.

**Round 2 (Outlook, Zoom, QuickBooks, Instagram):** 9 of 12 claims were confirmed as written and 3 were missing detail; none were wrong. All 4 "tested" probes the fact-checker re-ran gave the same results, and every date was correctly described as past or upcoming, so the date problem from round 1 mostly didn't recur. The new problem was condensing: the research notes had the right detail, but some of it was lost when the guide was written. Examples: a Microsoft change attributed to the wrong rollout notice, QuickBooks metering described as per workspace when it's per app (with the cap counted per workspace), and two official Meta pages that disagree with each other, with only one of them cited. The corrections are applied, and the live agent's writing step now has a rule to keep dates, qualifiers and conflicting sources.

**Round 3 (live agent output, Notion):** the agent wrote the guide on its own in 206 seconds (12 searches, 11 page reads, 7 probes). Of 17 claims checked, 10 were confirmed, 5 were missing detail, 1 was wrong and 1 was unverifiable. I re-checked the wrong one and two relabels by hand before changing anything. All 3 "tested" claims reproduced, though one said slightly more than its probe showed. The wrong claim was a "conflict between Notion's pages" based on a caption that no longer exists. The agent's labels erred toward caution: three facts it called community reports or inferences are on official pages it never opened. The 10 corrections are applied to the served guide, which says so at the top. The agent's unedited output is kept at `research/notion-agent-raw.json` for comparison. Two lessons went into the agent's prompts: search once for the provider's own reference page before falling back to a community source or an inference, and limit "tested" to what the probe recorded.

**What this taught me about the agents:**
- **Probes are reliable.**
- **Dates are the main failure.** Agents copied deadlines without comparing them to today, so passed cutovers read as pending and near-future ones were missed. The live agent's prompt now includes today's date and requires that check.
- **Paraphrase drops qualifiers** such as "without use" or "per app and workspace".
- **Agents call a fact uncertain** when a marketing page seems to contradict the docs.
- **The live agent stops searching early.** When a fact isn't on the few pages it opened, it falls back to weaker labels rather than inventing certainty. That's the safer failure, but it undersells real evidence.
- **Some things need a real account:** every authorize-page error string, console paths, Google's 7-day `invalid_grant`, HubSpot's install warnings, and GitHub's org-restriction error. Those claims stay labelled as documented or reported, never tested.

### What the research corrected (vs. common belief)

- **GitHub:** OAuth App tokens can now expire too (8h access, 6-month refresh), on by default for new apps. GitHub has no dynamic client registration, including for its MCP server. Org third-party access restrictions block unapproved OAuth Apps by default.
- **Google:** `gmail.compose` and `gmail.metadata` are restricted, not "lighter" scopes. Only `gmail.send` is merely sensitive. There's also a new "Personal" audience with no user cap or 7-day expiry, usable only by the account that created the app.
- **Slack:** Slack supports PKCE since 2026, but enabling it makes the app a public client permanently. Marketplace review takes up to about 12 weeks, not 2–4, and needs 10 active installs (the old minimum of 5 is outdated).
- **Salesforce:** new Connected Apps are blocked by default, so use External Client Apps. Since September 2025, users can't authorize apps that aren't installed in their org. Dynamic client registration exists but needs an admin-issued token.
- **HubSpot:** legacy public apps can no longer be created. Unlisted apps are capped at 25 installs. AI connectors must use user-level access to be listed.
- **Microsoft:** "Mail.Read needs no admin consent" is now misleading for work accounts. Microsoft's default consent policy blocks user consent to third-party apps for mail and calendar scopes (rolled out Oct–Nov 2025). Refresh tokens expire after 90 days of *inactivity*, except 24 hours for single-page apps.
- **Zoom:** Beta sharing is no longer a casual shareable link. It needs security artifacts and lasts 4 weeks per window. Server-to-Server OAuth only works on your own account, so it can't serve a multi-tenant agent product.
- **QuickBooks:** refresh tokens are no longer "forever if used every 100 days" (there's a 5-year hard cap). The API isn't free for read-heavy agents: the free tier blocks reads above 500,000 a month per workspace.
- **Instagram:** Meta now recommends "Unified Login" (Facebook Login for Business) for new integrations, and Access Verification was retired on Oct 9, 2026. Personal accounts can't be connected through any current API.
- **Linear:** every app's access tokens now expire after 24 hours, with 30-day refresh tokens. The `client_credentials` grant is supported. The MCP server supports dynamic client registration.

### What remains uncertain

Each guide's "Still uncertain" list has the details. The main ones:

- **Can't be observed without a real account:** behaviour after login (consent screens, admin-approval errors, Slack's public-distribution checklist).
- **Only community reports:** costs such as CASA assessor fees, and the Salesforce security review fee (doc versions disagree).
- **Providers contradict themselves:** for example, whether Slack's history rate limit applies to existing installs, and which Linear plans can require app approval.

## Limitations

- **The live agent has one fact-checked real run (Notion).** That's evidence it works, not a measure of quality across apps. The offline test (`scripts/mock-test.js`) covers the tool round-trips, probes, event stream, the validate-and-repair step and evidence post-processing, but not output quality. The prompt rules added after round 3 haven't been tried in a live run yet. If the API rejects the fallback beta, set `AGENT_FALLBACKS=off`.
- **Live guides aren't reviewed automatically.** Only the Notion guide has been fact-checked. Any other guide the agent writes is shown as agent output with its evidence labels, and nothing more.
- **The curated guides were researched by agents and reviewed, not tested by completing real setups.** Nobody created real provider apps or went through a review. Review durations come from provider docs and community reports and are labelled that way.
- **Guides go stale.** Every guide is dated, and several facts in this library changed during 2025–2026. A production version would re-run the agent on a schedule and diff the results against the stored guide.
- **Live generation costs money and takes 2–4 minutes.** The Notion run used about 445,000 input and 20,000 output tokens, mostly from fetched pages carried through the research loop. Lowering `AGENT_EFFORT` or the fetch limits in `lib/agent.js` would cut that. There's a concurrency cap and an optional access code, but no per-user rate limiting or auth.
- **Storage is flat JSON files.** That's fine for a demo but not for many writers.
- **Pages the agent reads are untrusted.** Linear's docs, for example, contain a note addressed to AI agents. The research prompt treats fetched content as data, the probe tools are read-only with an SSRF guard (public hosts only, every redirect hop checked), and the agent has no tools that write anywhere.

## Layout

```
server.js                 Express app: library API, generation jobs, SSE stream
lib/agent.js              research agent (investigate loop + validated write with repair)
lib/validate.js           guide schema check, shared by the agent and npm test
lib/probes.js             live probes: discovery metadata, authorize, token, URL check
lib/guide-schema.json     the guide format
lib/store.js              JSON-file storage for curated + generated guides
public/                   single-page UI (no build step)
data/guides/              curated guides
data/generated/           guides written by the live agent
research/                 per-app research logs, independent fact-check, raw Notion agent output
scripts/                  schema check, offline agent test, CLI generator
```
