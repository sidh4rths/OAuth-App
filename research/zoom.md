# Zoom research log (2026-12-05)

## Checked (official)
- developers.zoom.us/docs/integrations/oauth/ : access 1h; General-app refresh tokens "expire after 90 days"; always use latest refresh token (rotation); S2S = own account only (account_credentials); PKCE via public client ID; Multi-Auth needs Support; deauth POST when a user removes a *production* app, app must delete data; revoke endpoint.
- build-flow/basic-info/app-mgmt: admin-managed (admin installs, account APIs) vs user-managed (each user authorizes, own content); cannot combine.
- build-flow/basic-info/app-credentials: dev creds for testing and update review; prod creds for initial publish ("Create") request; old secret valid 30 days after regen.
- build-flow/local-test: share with "other users on your account".
- distribute/sharing-private-and-beta-apps: private apps own account only (caps 10 account-level / 100 user-level adds); Beta URL needs Zoom approval, 3-4 business day response, 4 weeks + two 4-week extensions, "limited number of users", no publicity; prerequisites SSDLC, SAST+DAST (scanner output only), privacy policy, 3 of 5 security artifacts, TLS 1.2+.
- distribute/app-review-process: Ops phase (completeness/branding, functionality, usability, compliance) then Security (technical design, scope minimization, OWASP Top 10). No SLA. Continuous monitoring, no annual review mentioned.
- distribute/app-submission/common-rejection-issues: per-scope justification + test steps or scope denied; test plan every submission; 2 test logins; legal/docs URLs on company domain (no Drive/Dropbox); docs must cover add/use/remove; custom removal must handle deauth event + call revoke; demo video optional; 2-3 images 1200x780.
- build-flow/publish: auto vs manual activation after approval; Update requests; scope change emails users.
- mcp/servers/connect-to-zoom-mcp-servers: manual client registration only, no DCR or CIMD; General app; PKCE code_verifier required.
- Zoom blog "how long does app review take": response within 5 business days, FCFS, weekdays.

## Probes (curl, unauthenticated)
- zoom.us/.well-known/oauth-authorization-server: 200, S256 only, client_secret_basic, grants incl client_credentials + jwt-bearer, no registration_endpoint.
- zoom.us/.well-known/openid-configuration: 200, device code, revoke, userinfo, PKCE plain+S256, no registration_endpoint. Same doc served on api.zoom.us.
- zoom.us/.well-known/oauth-protected-resource: 404.
- /oauth/authorize fake client: 302 to /oauth/signin, which returns JSON {"status":false,"errorCode":4702,"errorMessage":"Invalid client_id: fakeclient123"} (validated before login).
- /oauth/token bogus code: 400 {"reason":"Invalid client_id or client_secret","error":"invalid_client"} (also refresh grant, also client_id-in-body).
- /oauth/register: 404.
- mcp.zoom.us/mcp/zoom/streamable POST initialize: 401 -32003 "Access token is required", WWW-Authenticate resource_metadata -> zoom.us/.well-known/oauth-protected-resource/mcp/zoom/streamable (200, AS zoom.us, 22 scopes incl my_notes:read:content, meeting:read:search, cloud_recording:read:content, docs/hub/workflow/agentic_search). GET = 405. mcp.zoom.us/ redirects to zoom.com.
- marketplace.zoom.us/develop/create: 200 SPA shell.

## Surprises / corrections to common belief
- Zoom DOES publish standard discovery metadata (OAuth AS + OIDC) and supports device flow; many guides say Zoom has no discovery.
- Zoom has an official remote MCP server (mcp.zoom.us) but explicitly no DCR/CIMD; you bring your own General app, so the own-account limit applies to MCP use too.
- "Beta tester" sharing is no longer a casual shareable link: it needs Zoom approval plus SAST/DAST/SSDLC evidence and is time-boxed (4 weeks x up to 3).
- AI Companion summaries/transcripts are host-scoped for user-level tokens; attendee access not available (forum, mid-2026, unanswered by Zoom).
- No dedicated restricted-scope tier found for transcripts; it's the general least-privilege scope review.

## Community (reported)
- Forum: security review ~2 weeks "expected", many 6-10+ week reports in 2025-2026; Sept 2025 app confirmed approved only in Dec 2025 reply.
- Forum: external users of unpublished app see "App cannot be installed outside the developer's account" / "You cannot authorize the app".
- Granular scopes for new apps since ~March 2024 (forum); classic remain on old apps.

## Not verified
- 90-day refresh expiry: from issue vs inactivity (docs ambiguous).
- Beta user cap number; annual re-review; exact current external-user error string; user:read:user exact name (scope page too large, partially read).
