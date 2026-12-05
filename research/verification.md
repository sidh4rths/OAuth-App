# Independent verification of provider OAuth guides

Date: 2026-12-05. Verifier: independent fact-check agent. I did not edit the guide JSON files.

## 1. Method

- I read `verdict`, `time_estimate`, `review`, `auth`, `gotchas` and `evidence` in all six files under `data/guides/`. I picked 3 claims per guide (18 in total), favouring claims that set difficulty or timing, and dated or numeric claims (caps, review durations, token lifetimes, "can no longer be created" statements).
- I re-ran 7 of the guides' "tested" claims myself with curl (at least one per provider). All probes were unauthenticated and harmless: discovery metadata, token endpoints called with `code=bogus` and a fake client_id, and an authorize URL with `client_id=fake`. For GitHub's token endpoint I also used the GitHub CLI's publicly embedded client_id with a bogus code. I did not sign in, create accounts or submit forms.
- I checked documented claims against primary sources: official docs and changelogs, found through WebSearch or a direct WebFetch, plus `curl | grep` on docs.github.com to confirm exact sentences. I read `research/*.md` only after recording my verdicts (see section 5).
- Limits: developer.salesforce.com docs pages return HTTP 403 to automated fetches, so the Salesforce partner-controls claim rests on search-engine extracts of the official page plus a corroborating Salesforce architect blog. Every claim about the authorize UI or console sits behind a login, so I did not re-verify any of them.

## 2. Results

| # | Guide | Claim (short) | Guide label | My verdict | Source | Note |
|---|---|---|---|---|---|---|
| 1 | GitHub | RFC 8414 metadata only at the path-inserted URL `/.well-known/oauth-authorization-server/login/oauth`: S256, device endpoint, refresh grant, no registration_endpoint. Root URL returns 404. | tested | CONFIRMED | curl 2026-12-05 (200, fields match; root 404) | Label honest. |
| 2 | GitHub | Since the Aug 14, 2026 changelog, OAuth Apps can opt in to 8h/6-month expiring tokens (offline_access scope or app setting), on by default for new OAuth Apps | documented | CONFIRMED-WITH-NUANCE | blog.github.com/changelog/2026-08-14-multiple-redirect-uris-and-token-refresh-for-oauth-apps; docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps | Missing: docs say "Starting January 5, 2027, newly registered GitHub Apps and OAuth apps on GitHub.com will only support expiring user access tokens." The guide's "expiry can be disabled... but should not be" stops being possible for new apps in a month. The OAuth doc also says the refresh token expires after "six months without use" (inactivity), while the GitHub Apps doc gives a fixed `refresh_token_expires_in` = 15897600 s. |
| 3 | GitHub | Token endpoint: unknown client_id returns 404 `{"error":"Not Found"}`; a real client_id with a bad secret returns HTTP 200 `incorrect_client_credentials` | tested | CONFIRMED | curl 2026-12-05 | Reproduced exactly. Label honest. |
| 4 | Google | PKCE supports S256 and plain; no registration_endpoint (no DCR) | tested | CONFIRMED | curl accounts.google.com/.well-known/openid-configuration | `['plain','S256']`, no `registration_endpoint`. Token endpoint returns 401 invalid_client for a fake client, also reproduced. |
| 5 | Google | Unverified apps with sensitive or restricted scopes are capped at 100 new users over the project's lifetime; the cap can't be reset | documented | CONFIRMED | support.google.com/cloud/answer/13463817 | FAQ: "applies over the entire lifetime of the project, and it cannot be reset or changed." |
| 6 | Google | Review estimates: brand 2-3 business days, sensitive 10 business days, restricted 6 weeks (plus CASA) | documented | CONFIRMED | support.google.com/cloud/answer/13463817 | FAQ table matches and says the estimates are "not guaranteed". Google charges no assessment fee, also confirmed. |
| 7 | HubSpot | `/oauth/2026-09/token` rejects query-string params with `QUERY_PARAMETERS_UNSUPPORTED` | tested | CONFIRMED | curl 2026-12-05 | 400 with the exact message. The form-body call to 2026-09 and to v1 returns 400 BAD_AUTH_CODE, also reproduced. |
| 8 | HubSpot | Legacy public app creation ended May 26, 2026 (new accounts) and June 23, 2026 (older accounts); existing ones go unsupported, enforced Sept 2027 | documented | CONFIRMED-WITH-NUANCE | developers.hubspot.com/changelog/legacy-public-app-creation-sunset; .../legacy-apis-and-legacy-apps-whats-going-unsupported-and-when | Creation dates are exact. Missing: legacy public apps already became unsupported on Sept 15, 2026, and enforcement follows in Sept 2027. The guide reads as if "unsupported" is still in the future. |
| 9 | HubSpot | Unlisted marketplace-distribution apps on 2025.2+ are capped at 25 installs, excluding developer test accounts; enforced on new or migrated apps from Sept 22, 2025 | documented | CONFIRMED | changelog/new-marketplace-distribution-app-install-limits; docs .../manage-apps-in-hubspot | The docs give "up to 25 accounts (not including developer test accounts)". Private distribution is 10, and the AUP gate is also confirmed. |
| 10 | Linear | Live metadata: authorize/token/revoke endpoints, S256, `none` auth method (public clients), client_credentials grant | tested | CONFIRMED | curl api.linear.app/.well-known/oauth-authorization-server | Exact match, including jwt-bearer and DPoP algs. The fake-client token call returns 400 invalid_client, reproduced. |
| 11 | Linear | Access tokens last 24h; refresh tokens 30 days and API use doesn't extend them; all apps migrated Apr 1, 2026 | documented | CONFIRMED | linear.app/developers/oauth-2-0-authentication | Quotes: "Each refresh token expires 30 days after issuance"; "API requests do not extend either lifetime"; "migrated... on April 1, 2026". Side note: the docs call the 1,000 client-credentials token limit asynchronous cleanup per app *and workspace*, not a strict cap. |
| 12 | Linear | Any paid workspace can require admin approval of third-party apps | uncertain | CONFIRMED (label too cautious) | linear.app/docs/third-party-application-approvals | Docs: "Available to workspaces on any paid plan." The features page lists "App approvals" under a marketing heading, "Enterprise-grade security", not a plan table, so there is no real conflict. The label could be `documented`. |
| 13 | Salesforce | Unknown client_id returns HTTP 400 `invalid_client_id` / "client identifier invalid" at both authorize and token | tested | CONFIRMED | curl 2026-12-05 | Reproduced on both endpoints. Discovery still shows S256 only, registration_endpoint present, and the mcp_api/a2a_api scopes. |
| 14 | Salesforce | Spring '26 restricts new Connected App creation by default (UI and Metadata API) except through package install; re-enabling needs a Support request; ECAs recommended | documented | CONFIRMED | salesforce.com/blog/spring-26-release-architect-highlights/ | Exact quote matches. Salesforce docs (search extract) say existing Connected Apps keep working. |
| 15 | Salesforce | AppExchange partner apps in more than 2 customer production orgs had to enable PKCE, refresh token rotation, a 30-day idle refresh TTL and a refresh-token IP allowlist by May 11, 2026 | documented | CONFIRMED-WITH-NUANCE | ISVforce "Secure Your Connected Apps and External Client Apps" (search extracts; page returns 403) | The content matches across official extracts. Two details are missing from the guide: PKCE and rotation can't be disabled once enabled, and the IP allowlist is capped at 256 IPs in total. "documented" is a slight stretch because neither the guide's researcher nor I could read the page directly. |
| 16 | Slack | Non-Marketplace commercially distributed apps: conversations.history/replies limited to 1 req/min with limit 15, from May 29, 2025 for new apps and new installs; internal apps exempt | documented | CONFIRMED-WITH-NUANCE | docs.slack.dev/changelog/2025/05/29/...; api.slack.com/changelog/automation | The core claim is confirmed. On the conflict: the api.slack.com changelog says the limits apply to existing installs from March 3, 2026. Since that date has passed, guides should treat all unlisted installs as throttled now rather than presenting a live disagreement. |
| 17 | Slack | Marketplace submission needs 10+ installs on active workspaces (used in the past 28 days), kept up during review | documented | CONFIRMED | docs.slack.dev/slack-marketplace/slack-marketplace-review-guide; changelog/2026/09/01/slack-marketplace-install-requirement | The changelog says it took effect "As of July 2026", up from a "temporary lower threshold". The review durations (10 business days preliminary, 10 weeks / 6 weeks functional) are also confirmed. |
| 18 | Slack | mcp.slack.com AS metadata: v2_user authorize, oauth.v2.user.access, client_secret_post, S256, no registration_endpoint | tested | CONFIRMED | curl 2026-12-05; docs.slack.dev/ai/slack-mcp-server/ | Matches. The probe now lists 32 scopes (the guide's probe says 30) and also advertises the `id-jag` grant profile. The docs confirm no DCR, no SSE, and Marketplace or internal apps only. |

## 3. Totals

| Verdict | Count |
|---|---|
| CONFIRMED | 14 (#1, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 17, 18) |
| CONFIRMED-WITH-NUANCE | 4 (#2, 8, 15, 16) |
| WRONG | 0 |
| OUTDATED | 0 |
| UNVERIFIABLE | 0 |

I re-ran 7 tested claims, and all 7 reproduced. #12 is CONFIRMED, but its evidence label needs fixing.

Labels: 17 of 18 are honest. #12 is labelled `uncertain` but is plainly documented. #15 is labelled `documented` but rests on search extracts of a page that blocks fetches; it would be more accurate as `documented (via search extract)`.

## 4. Corrections to apply

1. `github.json` → `auth.token_notes`: replace "Expiry can be disabled in app settings ('Expire user authorization tokens') but should not be." with:
   "Expiry can currently be disabled in app settings ('Expire user authorization tokens'), but starting January 5, 2027, newly registered GitHub Apps and OAuth apps on GitHub.com will only support expiring user access tokens, so build refresh handling from day one."
2. `github.json` → `evidence.claims[5].note` (the Aug 14 2026 claim): append "Docs add that from January 5, 2027 newly registered GitHub Apps and OAuth apps support only expiring tokens. The OAuth doc says the refresh token expires after 'six months without use'."
3. `github.json` → `evidence.uncertainties[3]`: replace with "OAuth App doc says refresh tokens expire 'after six months without use'; the GitHub App refresh doc gives a fixed refresh_token_expires_in of 15897600 s (6 months). Treat it as 6 months from issuance, renewed on each refresh."
4. `hubspot.json` → `auth.app_types`: replace "and existing ones go unsupported (enforced September 2027)" with "existing legacy public apps keep working but became unsupported on September 15, 2026, with enforcement in September 2027".
5. `linear.json` → `evidence.claims[7]` (third-party approvals): set `status` to `documented`, and set `note` to "Docs: 'Available to workspaces on any paid plan.' The features page lists App approvals under an 'Enterprise-grade security' marketing heading, not a plan gate."
6. `linear.json` → `evidence.uncertainties[0]`: remove (resolved).
7. `slack.json` → `gotchas[0].detail`: replace the final sentence ("Slack's own pages disagree...") with "The api.slack.com changelog says these limits were applied to existing installations of unlisted apps on March 3, 2026, so assume every unlisted install is throttled now. (The older docs.slack.dev entry still says existing installs are unaffected.)"
8. `slack.json` → `evidence.claims[1]` (March 3, 2026): change `status` from `uncertain` to `documented`, and note that the date has passed.
9. `salesforce.json` → `auth.token_notes`: after "a refresh-token IP allowlist (refreshes only from your registered egress IPs)" add " (max 256 IPs across all ranges; PKCE and rotation can't be disabled once enabled)".
10. `linear.json` → `auth.token_notes`: replace "capped at 1,000 per app with cleanup of the least recently used" with "limited to about 1,000 per app and workspace, enforced by asynchronous cleanup that keeps the most recently used tokens (not a strict issuance ceiling)".
11. `slack.json` → `evidence.probes[8].result` (mcp.slack.com AS): "30 user scopes" becomes "32 user scopes (as of 2026-12-05); also advertises authorization_grant_profiles_supported [id-jag]".

## 5. Patterns

- **The live probes were solid.** All 7 tested claims I re-ran reproduced byte-for-byte or close to it. The agents' curl work is trustworthy, and the only drift was a scope count that changed.
- **The weak spot is time: forward-dated and already-passed dates.** Every nuance I found is a date problem, not a fact problem:
  - GitHub missed a near-future cutover (Jan 5, 2027) that sits on the same doc page the agent cited. The agent read the changelog but not the doc's note banner.
  - HubSpot cited the enforcement date (Sept 2027) but missed that "unsupported" status had already started on Sept 15, 2026.
  - Slack presented a March 2026 conflict as open, even though that date is now in the past.

  Agents tend to copy the date they found without asking "is this before or after today?"
- **Labels lean too cautious, not too confident.** Agents marked claims `uncertain` when a marketing page loosely seemed to contradict a docs page (Linear) or when two changelog pages disagreed (Slack). Docs pages should win over marketing pages.
- **Paraphrased caps lose qualifiers.** Examples: Linear's 1,000-token "cap" (it is actually asynchronous cleanup per app and workspace) and GitHub's "6 months" (actually "without use" in one doc).
- **What needed a login or real account:** every authorize-UI error string (HubSpot, Linear and Slack authorize pages are SPAs or sign-in walls), the GitHub org-restriction error text, Google's 7-day `invalid_grant` and unverified-app screen, the HubSpot install warnings, the Salesforce Local ECA cross-org error, and every console path. None of these can be verified unauthenticated, and the guides correctly marked most of them as reported or uncertain.
- **Bot-blocked docs:** developer.salesforce.com and admin.salesforce.com return 403, so Salesforce "documented" claims rest on search extracts. That is the provider most at risk of silent error in this set.
- **Compared with the research notes (read afterwards):** the GitHub notes never mention Jan 5, 2027. The HubSpot notes record the Sept 2027 enforcement but not the Sept 15, 2026 unsupported date. The Linear notes recorded "any paid plan" from the docs and then downgraded it because of the features page. The Slack notes captured both sides of the March 3 conflict correctly but didn't resolve it against today's date.

## Round 2: Outlook, Zoom, QuickBooks, Instagram (2026-12-05)

### Method

- I read `verdict`, `time_estimate`, `review`, `auth`, `gotchas` and `evidence` in `microsoft-outlook.json`, `zoom.json`, `quickbooks.json` and `instagram.json`. I picked 3 claims per guide (12 in total), favouring claims that set difficulty or timing: consent-policy rollouts, Beta and review windows, metering caps, token caps, and login-product retirements.
- I re-ran the guides' "tested" probes with curl on 2026-12-05. All probes were unauthenticated and harmless: discovery documents, RFC 8414 paths, token endpoints called with fake credentials and `code=bogus`, a POST to Zoom's `/oauth/register`, and bare Accounting API calls. Four tested claims are in the table, one per guide. I also reproduced these other tested items: Microsoft's 404 on `oauth-authorization-server`, Zoom's `invalid_client` and 404 register, QuickBooks' 401/003200 on both hosts, and the Instagram and Facebook token-endpoint errors. All of them matched.
- I checked documented claims against primary sources: Microsoft Learn, mc.merill.net Message Center mirrors, developers.zoom.us, Intuit's static docs mirror (`static.developer.intuit.com/output_html/qbo/docs/...`, because developer.intuit.com is a JS shell to fetchers), and developers.facebook.com. I read `research/*.md` only after recording my verdicts.
- Limits: Intuit's blog (blogs.intuit.com and the Medium mirror) returns 403, so the Feb 2027 and Oct 2028 first-expiry dates rest on search-engine extracts of Intuit's post. I did not verify anything behind a login (consoles, authorize UIs after sign-in, review dashboards).

### Results

| # | Guide | Claim (short) | Guide label | My verdict | Source | Note |
|---|---|---|---|---|---|---|
| 19 | Outlook | The Microsoft-managed default consent policy blocks user consent to Mail.*, Calendars.*, Chat.*, OnlineMeetings.*, MailboxSettings.*, Files/Sites.*.All "since the MC1163922 rollout (Oct-Nov 2025)". MC1304287 (June-July 2026) added Contacts.ReadWrite, Tasks.*, People.Read. Existing grants are kept, and verified publishers get no exemption. | documented | CONFIRMED-WITH-NUANCE | learn.microsoft.com/en-us/entra/identity/enterprise-apps/manage-app-consent-policies (updated 2026-11-19); mc.merill.net/message/MC1163922; /MC1304287; /MC1097272 | The Learn list matches exactly. The policy has no verified-publisher condition, and the six allowlisted mail clients match. The misattribution: Files.*.All and Sites.*.All came from **MC1097272** (published June 17, 2025, rollout mid-July to Aug 2025), not MC1163922, which covers only Exchange and Teams (Graph, EWS, EAS, POP, IMAP). Both dates have passed, so the practical effect is unchanged. |
| 20 | Outlook | OIDC discovery at /common, /organizations, /consumers: no registration_endpoint, no code_challenge_methods_supported, offline_access listed. RFC 8414 path returns 404. | tested | CONFIRMED | curl 2026-12-05 | Reproduced: templated `{tenantid}` issuer, consumers issuer `9188040d-...`, devicecode endpoint, four auth methods, and 404 on both `oauth-authorization-server` paths. Label honest. |
| 21 | Outlook | Partner Center verification takes 3-5 business days (official), sometimes weeks (community). Publisher verification is free and takes minutes once prerequisites are met. | reported | CONFIRMED | learn.microsoft.com/en-us/partner-center/enroll/understand-the-verification-process (updated 2026-07-28); .../publisher-verification-overview | Quote: "In most cases, the process takes three to five business days". Also: "can be verified in minutes", and Microsoft "doesn't charge developers". The cited `verification-responses` URL now redirects to the canonical page above. The label is conservative: the 3-5 day figure is documented, and only the "weeks" part is reported. |
| 22 | Zoom | A Beta authorization URL needs Zoom approval plus SSDLC docs, SAST/DAST output and privacy policy (plus 3 of 5 further artifacts). Valid 4 weeks plus two 4-week extensions. Response in 3-4 business days. Limited users, no publicity or Zoom branding. | documented | CONFIRMED | developers.zoom.us/docs/distribute/sharing-private-and-beta-apps/ | Exact match, including "no longer than 3-4 business days" and the private-app caps of 10 (account-level) and 100 (user-level). The page gives no numeric user cap, and the guide correctly says "limited number". |
| 23 | Zoom | RFC 8414 + OIDC metadata at zoom.us: S256, refresh_token, device code, no registration_endpoint | tested | CONFIRMED | curl 2026-12-05 | AS doc: grants authorization_code/refresh_token/client_credentials/jwt-bearer, `["S256"]`, client_secret_basic, no registration_endpoint. OIDC doc: devicecode endpoint, plain+S256, basic+post. Token endpoint returns 400 invalid_client, and `/oauth/register` returns 404, both reproduced. Small precision point: the device flow appears only in the OIDC doc (device_authorization_endpoint). The RFC 8414 doc's grant_types_supported doesn't list device_code. |
| 24 | Zoom | Access tokens last 1 h. General-app refresh tokens expire after 90 days and rotate. The docs don't say whether the 90 days count from issue or last use. | documented | CONFIRMED | developers.zoom.us/docs/integrations/oauth/ | Quotes: "Refresh tokens expire after 90 days"; "You should always use the latest refresh token". The page is silent on issue vs. last use, as the guide says. S2S is "for your own Zoom account", also confirmed. |
| 25 | QuickBooks | All production apps are on App Partner Program Builder "since metering began Nov 3, 2025". 500,000 CorePlus calls per calendar month "across the whole workspace", blocked above. Silver $300/mo with 1M credits, then $3.50/1k. Sandbox, OAuth, Payments, Desktop and Workforce are unmetered. | documented | CONFIRMED-WITH-NUANCE | static.developer.intuit.com/.../get-started/partner-faq.html ("Last updated: 2026-10-29") | Numbers confirmed: "will be blocked entirely", the $300 and 1,000,000 at $0 then $3.50/1000 example, the unmetered list, and the reset on the 1st. Nuances: (a) auto-enrolment dates from the US program launch on **July 28, 2025**. Nov 3, 2025 is when metering began and the program expanded to UK/AU/CA. (b) Usage "is metered at the app level and aggregated at the workspace level". The cap applies to the workspace total, so "across the whole workspace" is right in effect, but the wording should say so. |
| 26 | QuickBooks | A 5-year hard cap on refresh tokens that refreshing doesn't extend (blog Nov 12, 2025; release notes Feb and June 2026). First expiries: Feb 2027 for granular/restricted-scope tokens, Oct 2028 for accounting/payment tokens. | documented / reported | CONFIRMED | Intuit Authorization FAQ (static mirror): "maximum validity period of five years", "Refresh tokens have a hard limit of 5 years"; release notes entries "Changes to refresh token validity period" (Feb 2026) and "Maximum refresh token lifetime" (June 2026); search extracts of Intuit's blog | Release-note months are verified by position on the page. The FAQ still documents the 100-day rolling window alongside the cap. The Feb 2027 and Oct 2028 dates come only from search extracts, because the blog returns 403. The guide labels that sub-claim `reported`, which is honest. Feb 2027 is about 2 months away, and the guide flags it as upcoming. |
| 27 | QuickBooks | Discovery docs (prod and sandbox) give appcenter authorize and oauth.platform token endpoints, client_secret_post/basic only, no code_challenge_methods_supported. The Accounting API with no or bad token returns 401 AuthenticationFailed 003200. | tested | CONFIRMED | curl 2026-12-05 | Reproduced on both docs, which differ only in the userinfo host. Both the sandbox (no token) and prod (Bearer bogus) API calls return 401 with `errorCode=003200`. Label honest. |
| 28 | Instagram | Unified Login is the recommended setup for new integrations, and new features ship only there. Newly created apps can't set up Instagram API with Instagram Login (gotcha severity "blocker"). | documented / uncertain | CONFIRMED-WITH-NUANCE | developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login; .../instagram-api-with-instagram-login/migration-guide; .../create-an-instagram-app | Unified Login page: "the recommended setup for new integrations". Migration guide: "Newly created apps can't set up the Instagram API with Instagram Login" and "There is no end date yet." But create-an-instagram-app still says "API setup with Instagram login is automatically added to your app". The evidence label `uncertain` is honest. The gotcha, however, states the restriction as a flat blocker without the conflict, so it is more confident than its own evidence. |
| 29 | Instagram | Access Verification for Tech Providers was retired by Meta's Oct 9, 2026 post. Business Verification and App Review remain. | documented | CONFIRMED | developers.facebook.com/blog/post/2026/10/09/retiring-access-verification-for-tech-provider-apps/; .../development/release/access-verification | The post date matches. The docs page now opens with "Access Verification is no longer required" and keeps the old content as legacy. The post confirms Business Verification, App Review, DUC and DPA still apply. It gives no separate effective date, and the guide notes this. |
| 30 | Instagram | instagram.com OIDC discovery (issuer www.instagram.com, /oauth/dialog, code only, no registration endpoint). The legacy IG token endpoint returns 400 "Invalid platform app", and the FB token endpoint returns code 101. | tested | CONFIRMED | curl 2026-12-05 | Exact. The FB v27.0 call returned the "Cannot get application info due to a system error" variant of code 101, which the guide's probe already lists. Label honest. |

### Totals (round 2)

| Verdict | Count |
|---|---|
| CONFIRMED | 9 (#20, 21, 22, 23, 24, 26, 27, 29, 30) |
| CONFIRMED-WITH-NUANCE | 3 (#19, 25, 28) |
| WRONG | 0 |
| OUTDATED | 0 |
| UNVERIFIABLE | 0 |

I re-ran 4 tested claims in the table (and several more tested probes), and all reproduced. Labels: 12 of 12 are defensible. #21 is labelled `reported` although its headline figure is documented (too cautious). #28's evidence label `uncertain` is honest, but the gotcha built on it drops that uncertainty. Date check: every date cited (Oct-Nov 2025, June-July 2026, Nov 3 2025, Feb/June 2026, Oct 9 2026, Dec 4 2024) has passed and is described as past. Feb 2027 and Oct 2028 are correctly described as upcoming.

### Corrections to apply (round 2)

12. `microsoft-outlook.json` → `gotchas[0].detail`: replace "Since the MC1163922 rollout (Oct-Nov 2025), users can't consent to third-party apps for Mail.*, Calendars.*, Chat.*, OnlineMeetings.*, MailboxSettings.*, Files/Sites.*.All and similar scopes." with:
    "Since MC1097272 (July-Aug 2025: Files.Read(Write).All, Sites.Read(Write).All) and MC1163922 (Oct-Nov 2025: Mail.*, Calendars.*, Chat.*, OnlineMeetings.*, MailboxSettings.*, MailBoxFolder.* and Exchange EWS/EAS/IMAP/POP), users can't consent to third-party apps for these scopes."
13. `microsoft-outlook.json` → `evidence.claims[2].source_urls`: add "https://mc.merill.net/message/MC1097272".
14. `microsoft-outlook.json` → `evidence.claims[5].source_urls[0]`: replace with "https://learn.microsoft.com/en-us/partner-center/enroll/understand-the-verification-process", and set `note` to "Official: 'In most cases, the process takes three to five business days.' Only the multi-week waits are community-reported."
15. `quickbooks.json` → `gotchas[1].detail`: replace "Since metering began Nov 3, 2025 (past), all production apps are enrolled in the Intuit App Partner Program at Builder." with "All apps are auto-enrolled in the Intuit App Partner Program at the Builder tier (program launched in the US July 28, 2025; CorePlus metering began Nov 3, 2025; both past)." Also replace "capped at 500,000 per calendar month across the whole workspace" with "metered per app but aggregated per workspace, with the workspace total capped at 500,000 per calendar month (resets on the 1st)".
16. `instagram.json` → `gotchas[0].detail`: append "Caveat: Meta's older 'Create an app' page still says 'API setup with Instagram login is automatically added to your app', so the two official pages conflict. Confirm in the App Dashboard when you create the app, and build on Unified Login either way."
17. `zoom.json` → `evidence.claims[0].claim`: replace "S256 PKCE, refresh_token, device code grants; no registration_endpoint" with "S256 PKCE and refresh_token grant (RFC 8414 doc); device_authorization_endpoint and plain PKCE listed only in the OIDC doc; no registration_endpoint in either".

### Patterns (round 2)

- **Probes stay reliable.** As in round 1, every tested claim reproduced. Across both rounds, 11 of 11 tested claims held up.
- **Fewer date errors this round.** These agents consistently tagged dates as "(past)" or "(upcoming, about 2 months from today)". Round 1's main weakness (no "before or after today?" check) mostly did not recur.
- **The new weakness is compression across sources.** In all three nuance items, the research notes had the right detail, and it was flattened when the guide was written:
  - The Outlook notes cite MC1097272, but the guide folds Files/Sites into MC1163922.
  - The QuickBooks notes record both July 28 and Nov 3, 2025, but the guide merges them into "since metering began Nov 3".
  - The Instagram notes and evidence flag the conflict between official pages, but the gotcha drops it and says "blocker".
- **Gotchas run more confident than evidence.** When `evidence` says `uncertain`, the matching `gotchas` and `verdict` text should carry the hedge too.
- **Labels again lean cautious, not overconfident.** Microsoft's 3-5 days is marked `reported`, although it is documented. No label overclaimed.
- **Bot-blocked sources:** developer.intuit.com is a JS shell, but Intuit's static mirror works and gave the FAQ, the partner FAQ and the release notes verbatim. Intuit's blog and its Medium copy return 403, so the 2027/2028 first-expiry dates are the least-verified claims in this round. Meta's docs and blog fetched cleanly.

## Round 3: live agent output, Notion (2026-12-05)

This round checks a guide the live agent wrote on its own, not a curated one. The agent ran against the real Claude API from the app's search box in 206 seconds (12 searches, 11 page reads, 7 probes). Its unedited output is kept at `research/notion-agent-raw.json`; the served guide (`data/generated/notion.json`) has the corrections below applied and records them in `meta.review`.

### Method

- A separate fact-check agent, which had not seen the dossier, picked 17 claims: the verdict, time estimates, settings that can't be changed, token behaviour, the hosted MCP server, every "tested" claim, plus gotchas and blockers.
- It checked documented claims against the live `.md` versions of developers.notion.com pages and re-ran all three "tested" claims with harmless curl requests (discovery metadata, a token call with a fake client, an authorize URL with `client_id=fake`). It did not sign in, register a client or POST to `/register`.
- I re-checked the one WRONG verdict and two relabels myself with curl against the same pages before applying anything.

### Results

| # | Claim (short) | Agent's label | Verdict | Note |
|---|---|---|---|---|
| 1 | No review for production OAuth; any workspace can install immediately | documented | CONFIRMED | Authorization guide: Marketplace review "is not required". |
| 2 | Marketplace review 5-10 business days | documented | CONFIRMED | Marketplace-listing FAQ. |
| 3 | Install scope and dev workspace fixed at creation | documented | CONFIRMED | Public-connections overview. |
| 4 | Security review before listing | documented | NUANCE | True, but cited to a URL that now redirects to a page without it. Re-cited. |
| 5 | Docs conflict on when the Authorization URL appears | documented | WRONG | The caption it relied on is gone; the page now says the flow works "as soon as you configure" credentials. Re-checked by hand. |
| 6 | REST refresh returns new access and refresh tokens | documented | CONFIRMED | |
| 7 | Hosted MCP supports DCR at `/register`, S256 only | tested | CONFIRMED | Reproduced. |
| 8 | REST token endpoint: 401 `invalid_client` for a bogus client | tested | CONFIRMED | Same 401 with no credentials at all. |
| 9 | REST authorize sends users to login before validating client_id | tested | NUANCE | The probe saw a 302 to a JS page; "validation after sign-in" was not observed. |
| 10 | MCP authorize: 400 `Invalid client_id` | tested | CONFIRMED | Exact string. |
| 11 | MCP tokens ~8 h; refresh tokens capped at 180 days | documented | NUANCE | Dropped "a grant can end sooner". |
| 12 | Replaying an old MCP refresh token revokes the grant | reported | NUANCE | Official, not community; also missed the one-step window and grace period. |
| 13 | "Any workspace" connections exempt from the block limit | inferred | CONFIRMED | Stated explicitly on an official page the agent didn't open. |
| 14 | Rate limit ~3 req/s | reported | NUANCE | Official, and tiered: 180/min, or 600/min on Business and Enterprise. |
| 15 | invalid_grant on code exchange = redirect_uri mismatch | documented | CONFIRMED | Docs are stricter: sending it otherwise "is not allowed". |
| 16 | Re-registering a DCR client orphans earlier grants | documented | CONFIRMED | |
| 17 | MCP refresh tokens lapse after 30 idle days | uncertain | UNVERIFIABLE | Not on the official page; the agent's "uncertain" label was honest. |

### Totals (round 3)

- 10 confirmed, 5 confirmed with missing detail, 1 wrong, 1 unverifiable.
- All 3 "tested" claims reproduced; one went slightly beyond what its probe saw.
- 3 labels undersold the evidence (community or inferred where an official page exists). None oversold a documented claim.
- The 2 sources code flagged as never opened both exist and support what they were cited for.
- Missed: the legacy MCP `/sse` endpoint shuts down on Feb 23, 2027 (now added as a gotcha).

### Corrections applied (round 3)

Ten edits to `data/generated/notion.json`: removed the stale "conflicting docs" gotcha and uncertainty; re-cited the security review; relabelled the refresh-replay, block-limit and rate-limit claims as documented with official sources and the full detail; added "a grant can end sooner"; narrowed the authorize-probe claim to what was observed; tightened the redirect_uri blocker; added the SSE shutdown gotcha.

### Patterns (round 3)

- **Stale page copies.** The worst error came from a caption that no longer exists, and from a URL that now redirects elsewhere. The agent doesn't confirm the final URL or the current text.
- **Stops searching early.** When a fact wasn't on the 5-6 pages it opened, it fell back to community sources or inference instead of looking for the obvious official reference page. This makes it too cautious, not too confident.
- **Dropped qualifiers** again ("can end sooner", plan tiers, "not allowed" softened to "omit"), the same pattern as round 2.
- **Tested claims stretched slightly** past what the probe recorded.

Compared with the curated guides, the agent's output was about as accurate, but it labelled evidence more cautiously than needed. Its labels erred toward "less certain", which is the safer direction for a developer reading the guide.
