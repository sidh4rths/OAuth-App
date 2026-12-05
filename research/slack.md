Slack research log (2026-12-04)

CHECKED (official docs, fetched today)
- docs.slack.dev/authentication/installing-with-oauth: authorize https://slack.com/oauth/v2/authorize, token oauth.v2.access. Bot scopes go in scope=, user scopes in user_scope=. redirect_uri "must use HTTPS". Codes expire in 10 min. Error codes documented: bad_redirect_uri, invalid_team_for_non_distributed_app, invalid_scope, scope_not_allowed_on_enterprise, unapproved_scope. Org installs: team=E... is only a hint; on org installs team is null and is_enterprise_install=true.
- docs.slack.dev/app-management/distribution: "Activate Public Distribution" requires completing the dashboard checklist (items not listed in the docs), OAuth and SSL. Unlisted apps are described as fit for a pilot, but commercial apps "should be" listed in the Marketplace.
- Rate-limit changelog (docs.slack.dev/changelog/2025/05/29/...): conversations.history and conversations.replies go from Tier 3 to Tier 1, which means 1 req/min and limit max/default 15, for commercially distributed non-Marketplace apps. Effective May 29, 2025 for new apps and new installs. Internal customer-built apps are exempt (clarified June 3, 2025). New API ToS applied June 30, 2025 for older apps.
- Marketplace review guide and guidelines: 10+ active-workspace installs are required to submit and must be held during the review (changelog 2026-09-01, "as of July 2026"). Low-usage (<10 active workspaces and <20 MAU) apps are unsuitable. Review times: preliminary up to 10 business days, functional up to 10 weeks (6 for updates). Requirements: demo video, test account, public landing, support and privacy pages, and support response within 2 business days. Disallowed: admin.*, identity.*, search:read, training LLMs on Slack data, and apps that only provide an MCP server.
- Token rotation: optional and irreversible. Access tokens last 43,200 s, refresh tokens are single-use, max 2 active tokens. oauth.v2.exchange migrates a long-lived token once.
- PKCE (changelog 2026-03-30): S256 only, opt-in through pkce_enabled. It makes the app a public client one-way, PKCE refresh tokens last 30 days, and desktop or custom-scheme redirects can't request bot scopes.
- Slack MCP server (docs.slack.dev/ai/slack-mcp-server): mcp.slack.com/mcp over Streamable HTTP. No DCR, no SSE. Confidential OAuth with client_id/secret, or PKCE for desktop. "Only directory-published apps or internal apps may use MCP"; "unlisted apps are prohibited".
- Help Center app approval: off by default. Owners turn on "Require approved apps", and an org app-management policy turns it on automatically.
- Manifest reference: settings.token_rotation_enabled, settings.org_deploy_enabled, oauth_config.pkce_enabled, settings.is_mcp_enabled, bot_optional/user_optional.

PROBES (curl, unauthenticated)
- GET /oauth/v2/authorize with fake client_id: HTTP 200 JS tracking page that redirects to &tracked=1, then to /workspace-signin?redir=... (403 to curl). There's no client_id or redirect validation before login, and an http:// redirect_uri behaves identically, so HTTPS enforcement can't be observed without signing in.
- POST oauth.v2.access code=bogus: {"ok":false,"error":"invalid_code"} (also with code_verifier). grant_type=refresh_token with a bogus token: invalid_refresh_token. oauth.v2.exchange: invalid_client_id. oauth.v2.user.access: invalid_code. auth.test and apps.manifest.validate without a token: not_authed. Every error came back as HTTP 200 with ok:false.
- slack.com/.well-known/openid-configuration: OIDC JSON for Sign in with Slack only, with no PKCE methods and no registration_endpoint. slack.com/.well-known/oauth-authorization-server returns HTML, not metadata.
- mcp.slack.com/.well-known/oauth-authorization-server: JSON with S256 PKCE, the v2_user authorize endpoint, oauth.v2.user.access, client_secret_post, grants authorization_code/refresh_token/jwt-bearer (ID-JAG profile), and no registration_endpoint, which confirms no DCR. The protected-resource metadata is present. mcp.slack.com/mcp returns 401 missing_authorization_header.

SURPRISES / CONTRADICTIONS
- Two official Slack pages conflict on existing installs. The api.slack.com/changelog/automation listing says the throttle applies "to existing installations of unlisted, distributed applications ... on March 3, 2026". The docs.slack.dev changelog entry (same day) still says existing installs are not impacted. The method reference page still shows Tier 3 with no carve-out. Marked uncertain.
- The Marketplace minimum is back to 10 active installs (it was temporarily 5 in 2024). Older blog posts that cite 5 are stale.
- Slack now supports PKCE (since March 2026), contrary to the common belief that Slack has no PKCE. It is irreversible per app, though.
- An unlisted distributed agent can't use Slack's hosted MCP server at all, and the Marketplace rejects "MCP-server-only" apps.
- Common belief says Marketplace review takes about 2-4 weeks. The documented upper bounds are 10 business days plus up to 10 weeks.

COULD NOT VERIFY
- Exact checklist items for Activate Public Distribution (needs login). "Remove hard-coded information" comes from common developer experience.
- Authorize-page error text for an invalid client_id or non-HTTPS redirect (needs sign-in).
- Whether Enterprise Grid orgs default to requiring app approval.
- Whether Slack would approve an agent whose core is reading history (reviewer judgment).
- The assistant:write scope details weren't re-fetched.
