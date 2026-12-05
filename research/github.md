GitHub OAuth research log (2026-12-04)

CHECKED (official docs, via WebFetch)
- docs.github.com: GitHub Apps vs OAuth apps differences; generating user access tokens for GitHub Apps; refreshing user access tokens; authorizing OAuth apps; OAuth app access restrictions; requesting a GitHub App from org owner; making a GitHub App public/private; Marketplace listing requirements; REST rate limits.
- GitHub changelog 2026-08-14 "Multiple redirect URIs and token refresh for OAuth apps".
- github/github-mcp-server docs/host-integration.md (DCR statement).
- Community: Claude Code / Cursor issues about "Incompatible auth server: does not support dynamic client registration".

PROBES (unauthenticated curl, raw outcome)
- GET /login/oauth/authorize?client_id=fake123&redirect_uri=https://example.com/cb -> 302 to /login?client_id=fake123&return_to=... (client_id not validated before login).
- GET github.com/.well-known/openid-configuration -> 404. GET /.well-known/oauth-authorization-server -> 404.
- GET github.com/.well-known/oauth-authorization-server/login/oauth -> 200. issuer https://github.com/login/oauth; grants authorization_code, refresh_token, device_code; code_challenge_methods_supported [S256]; device_authorization_endpoint; authorization_response_iss_parameter_supported true; scopes_supported [offline_access]; NO registration_endpoint.
- GET github.com/login/oauth/.well-known/openid-configuration -> 200, OIDC-like doc (jwks_uri, openid scope, RS256 id_token). Undocumented.
- POST /login/oauth/access_token, fake client_id + bogus code -> 404 {"error":"Not Found"} (JSON and form variants).
- POST /login/oauth/access_token, GitHub CLI's public client_id + bogus code -> HTTP 200 {"error":"incorrect_client_credentials","error_description":"The client_id and/or client_secret passed are incorrect.", error_uri ...}.
- POST /login/oauth/access_token refresh_token grant with fake Iv1 client -> 404 Not Found.
- POST /login/device/code fake client -> 404 {"error":"Not Found"}; with GitHub CLI public client_id -> 200 device_code/user_code, verification_uri https://github.com/login/device, expires_in 899, interval 5 (left unused).
- /settings/developers, /settings/apps/new, /settings/applications/new -> 302 to login.
- POST api.githubcopilot.com/mcp/ no token -> 401, WWW-Authenticate Bearer ... resource_metadata=".../.well-known/oauth-protected-resource/mcp/". That PRM -> 200, authorization_servers [https://github.com/login/oauth], classic scopes listed. api.githubcopilot.com/.well-known/oauth-authorization-server -> 404.
- api.github.com/rate_limit unauthenticated -> core 60, graphql 0; X-RateLimit-Limit 60.

SURPRISES / CORRECTIONS TO COMMON BELIEF
- "OAuth App tokens don't expire" is now outdated: since 2026-08-14 OAuth Apps can opt into 8h access + 6-month refresh tokens (offline_access scope or app setting), and new OAuth Apps have it on by default. Existing apps/tokens stay long-lived unless changed.
- OAuth Apps can now have up to 10 redirect URIs; pre-Aug-3-2026 single-callback apps have wildcard matching ON (security risk, turn off). Fragments in redirect URLs rejected from 2027-02-01.
- GitHub DOES publish RFC 8414 metadata, but only at the path-inserted URL (/.well-known/oauth-authorization-server/login/oauth); root well-known URLs 404. Tools probing root conclude "no metadata".
- PKCE S256 supported (plain not); client_secret still required for web-flow code exchange, so it's not a pure public-client flow (device flow is the public-client option).
- Token endpoint: unknown client_id -> 404; known client_id with bad secret -> 200 with error JSON.
- GitHub Apps avoid org OAuth-App restrictions but instead need org-owner installation; members can only request. So "GitHub App = no admin" is wrong; both paths need an org owner for org repos, just via different mechanisms.

COULD NOT VERIFY
- Exact API error for an unapproved OAuth App hitting an org with restrictions (needs creds).
- Whether the openid-configuration under /login/oauth is supported for third-party apps.
- Whether 6-month refresh lifetime is absolute or inactivity-based for OAuth Apps.
- MCP host-integration doc talks of "upcoming PKCE support", slightly at odds with docs/metadata showing S256 already supported.
