HubSpot OAuth for AI agents: research log (2026-12-04)
=====================================================

CHECKED (official docs, developers.hubspot.com)
- create-an-app: hs project create, distribution/auth options, app-hsmeta.json (requiredScopes / optionalScopes / conditionallyRequiredScopes, redirectUrls). The doc says CLI v7.6.0+; the latest on npm is 8.20.0.
- manage-apps-in-hubspot: install limits (static 1 account + 10 test; private OAuth 10; marketplace 25 before listing, unlimited after). The AUP must be signed before installing outside developer test accounts.
- changelog "new marketplace distribution app install limits": 25 cap; platform 2025.2 launched Sep 3, 2025; enforced Sep 22, 2025. Private OAuth: 10 accounts, or 100 for Solution Partners.
- changelog "legacy public app creation sunset": creation disabled May 26, 2026 (new accounts) / Jun 23, 2026 (older accounts).
- changelog "legacy APIs and legacy apps unsupported": 2025.2 is unsupported in Mar 2027, v4 APIs end Mar 30, 2027, enforcement for v1-v3 APIs and legacy apps is Sep 2027.
- changelog "listing and certification updates May 2026": versioned OAuth endpoints (/oauth/2026-03/token...) are required for listings; v1 is deprecated; testing credentials are no longer required after Mar 31, 2026 (demo video instead); a token security questionnaire is required for certification; from Nov 2, 2026, legacy apps and Projects 2023.2/2025.1 are rejected for new listings.
- listing requirements: 3 active unaffiliated installs (30-day activity), initial review within 10 business days, total feedback cycle at most 60 days, one app in review at a time, OAuth-only, no unused scopes. AI connectors must be isUserLevel or built with the HubSpot MCP server.
- certification requirements: 60 active installs, 6 months listed, recertification every 2 years, >95% success rate, uninstall endpoint.
- scopes doc; user-level-apps doc (CLI 8.15.0, platformVersion 2026.09; can't convert from account-level; no webhooks, app cards, etc.); manage-oauth-tokens 2026-09 (30-min tokens, body-only params); working-with-oauth (https except localhost, no IPs); account types (10 test accounts, 90-day expiry without API calls).
- MCP: create-a-custom-mcp-connector (Development > MCP Connectors, PKCE required, manual client, scopes derived from tools, limit of 100 apps + service keys + connectors per account); remote MCP server overview.

PROBES (curl, unauthenticated, no accounts)
- GET app.hubspot.com/oauth/authorize?client_id=fake...: 200 SPA shell ("oauth-ui"), no server redirect or error. Errors are client-side, so I couldn't capture the UI error text.
- POST api.hubapi.com/oauth/v1/token, /v3/token, /2026-03/token, /2026-09/token (also api.hubspot.com/2026-09) with a bogus code: all 400 {"status":"BAD_AUTH_CODE","message":"missing or unknown auth code","error":"invalid_request",...}
- 2026-09 with query params: 400 QUERY_PARAMETERS_UNSUPPORTED "Query parameters are not supported for this endpoint. Please remove them and try again."
- bogus refresh token: 400 BAD_REFRESH_TOKEN "missing or invalid refresh token". client_credentials with a fake id: 400 BAD_CLIENT_ID.
- /oauth/2026-03/token/introspect with a bogus token: 200 {"active":false}. /revoke: 200 with an empty body.
- app.hubspot.com/.well-known/oauth-authorization-server: 200. authorize at app.hubspot.com, token at api.hubapi.com/oauth/v1/token (still v1!), S256 PKCE advertised, no registration_endpoint.
- openid-configuration on all three hosts: 404 (no OIDC discovery).
- mcp.hubspot.com and api.hubapi.com /.well-known/oauth-authorization-server: identical. Issuer mcp.hubspot.com, authorize /oauth/authorize/user, token /oauth/v3/token, client_secret_post only, S256, grants include client_credentials and jwt-bearer, no registration_endpoint.
- oauth-protected-resource on mcp.hubspot.com and api.hubapi.com: resource https://mcp.hubspot.com.
- POST mcp.hubspot.com/ (initialize): 401, WWW-Authenticate: Bearer resource_metadata=".../oauth-protected-resource".
- POST /oauth/register and /register on mcp.hubspot.com and api.hubapi.com: all 404. No DCR.
- GET api.hubapi.com/crm/v3/objects/contacts: 401 "Authentication credentials not found..." category INVALID_AUTHENTICATION.
- npm @hubspot/cli latest = 8.20.0. @hubspot/mcp-server 0.4.0 is the *developer* MCP server (private app token), not the remote one.
- app.hubspot.com/developer-projects: 404. The /l/developer-projects shortlink redirects to login (any /l/ path does), so the destination is unverified.

SURPRISES / CORRECTIONS TO COMMON BELIEF
- The 25-install cap is CONFIRMED (official), but it applies to marketplace-distribution apps on the Projects platform, excludes developer test accounts, and is lifted only by listing. Private distribution is capped lower (10).
- Legacy public apps can no longer be created at all, so the "legacy vs projects" choice is moot for new builders. Use Projects with 2026.09.
- The OAuth token endpoint is now date-versioned (/oauth/2026-09/token) and rejects query params. Many tutorials still show /oauth/v1/token, which still works, but listings now require versioned endpoints. The AS metadata itself still advertises v1.
- The AI-specific listing rule (isUserLevel or MCP server) is a big design constraint for agent builders, and it is irreversible per app.
- api.hubapi.com serves the MCP authorization-server metadata (issuer mcp.hubspot.com), not app.hubspot.com's. Odd but harmless.
- DCR is NOT supported, even for MCP. PKCE is required for MCP and advertised generally.

COULD NOT VERIFY
- Whether the 25-install cap applies to MCP connectors, and whether user-level installs count per user or per portal. No staff answer in the community thread.
- Refresh token lifetime (the blog says no expiry "for now"; the reference docs are silent) and whether refresh rotates the token.
- Whether PKCE is enforced for standard app authorize/token when it is sent.
- The exact UI error strings on the authorize page, and the exact unverified-app warning text (community reports: type "I accept the risk").
- Real-world review turnaround beyond the documented 10 business days.
