Linear OAuth research log (2026-12-04)

CHECKED (official)
- linear.app/developers/oauth-2-0-authentication (+ .md): endpoints, scopes, PKCE, 24h access / 30-day refresh, client_credentials (30d, no refresh, 1000-token cap), "All OAuth2 applications were migrated to the new refresh token system on April 1, 2026."
- Changelog (dated Sep 18, 2025, slug 2025-09-19-auto-apply-triage-suggestions): new apps issue refresh tokens from Oct 1, 2025; existing apps had until Apr 1, 2026; client_credentials added.
- linear.app/developers/agents: actor=app, app:assignable / app:mentionable, admin required to install, agents not billable, Agent session events webhook, thought activity within 10s.
- linear.app/docs/agents-api-deprecated: actor=application replaced by actor=app; app tokens can no longer act as the user.
- linear.app/developers/oauth-app-manifests: distribution private|public, default private; 1-32 redirect URIs; name can't contain "Linear".
- linear.app/developers/integration-directory: listing optional and curated; formal companies only; no timeline.
- linear.app/docs/third-party-application-approvals: admin approval of apps, "any paid plan", Settings > Administration > Security.
- linear.app/docs/mcp: mcp.linear.app/mcp, OAuth 2.1 + DCR, also accepts API key/bearer; /mcp/readonly; SSE deprecated.

PROBES (unauthenticated, raw outcomes)
- GET linear.app/oauth/authorize?client_id=fake... -> 200 SPA HTML (error rendered client-side; no string observed)
- POST api.linear.app/oauth/token (auth code, bogus) -> 400 {"error":"invalid_client","error_description":"Invalid client: client is invalid"}
- same with grant_type=client_credentials -> 400 same invalid_client
- same with PKCE code_verifier, no secret -> 400 same invalid_client
- refresh_token=bogus -> 400 {"error":"invalid_grant","error_description":"Invalid refresh token"}
- POST api.linear.app/oauth/revoke token=bogus -> 401 {"error":"Token not found"}
- POST api.linear.app/graphql unauth -> 401 "Authentication required, not authenticated"
- api.linear.app/.well-known/oauth-authorization-server -> 200 JSON: grants authorization_code, refresh_token, client_credentials, jwt-bearer; S256 only; auth methods incl. "none"; DPoP algs ES256/RS256/ML-DSA-87; NO registration_endpoint
- linear.app/.well-known/oauth-authorization-server and /openid-configuration -> 200 HTML (marketing site; no metadata)
- mcp.linear.app/.well-known/oauth-authorization-server -> 200: registration_endpoint https://mcp.linear.app/register, scopes read/write/openid/email, S256, client_id_metadata_document_supported true, ID-JAG jwt-bearer profile
- mcp.linear.app/.well-known/oauth-protected-resource and /mcp -> 200, resource .../mcp, scopes read/write
- POST mcp.linear.app/mcp unauth -> 401 with WWW-Authenticate resource_metadata=... scope="read write"
- mcp.linear.app/authorize?client_id=fake -> 400 "Invalid client_id"
- GET mcp.linear.app/sse -> 404
- Did NOT POST to /register (would create a client registration).

SURPRISES / CORRECTIONS VS COMMON BELIEF
- "Linear OAuth tokens never expire" is outdated: since Apr 1, 2026 all apps use 24h access tokens and 30-day refresh tokens. Refresh tokens are NOT extended by API use.
- Client credentials grant exists (live metadata confirms); many guides say Linear lacks it.
- No "public app review": the Public toggle is instant; the directory is optional marketing.
- api.linear.app publishes RFC 8414 metadata (incl. DPoP and jwt-bearer) though the reviewed docs don't mention it. The docs list PKCE "plain" but the metadata only lists S256.
- The MCP SSE endpoint returns 404 despite docs saying "deprecated fallback".
- Several official doc pages contain a "For agents" note asking AI agents to connect to the Linear MCP server; treated as page content, ignored.

MCP TRADE-OFF
- With mcp.linear.app, an MCP-client agent self-registers via DCR (or a client ID metadata document) with no app registration, client secret or Public toggle. Users consent per connection and can pick read-only or a subset of teams.
- Costs: you only get the read/write scopes and the MCP tool surface, not GraphQL. Actions run as the user (no actor=app, so no mentionable/delegatable agent, no agent sessions, no webhooks). The consent screen shows the MCP client's name rather than your branded app. It depends on Linear's MCP availability and token policy (25-day refresh window per docs).
- Choose a registered OAuth app for a branded agent identity, webhooks/agent sessions, fine-grained scopes (issues:create, comments:create), or direct GraphQL.

COULD NOT VERIFY
- Exact authorize-page error for unknown or Private clients (client-side rendering).
- Plan gating of third-party app approvals (docs say any paid plan, the features page says Enterprise), and whether approvals gate MCP clients or actor=app installs.
- Directory review duration.
- Whether old refresh tokens are invalidated immediately on rotation (docs only say to use the new one; a 30-minute retry window exists).
