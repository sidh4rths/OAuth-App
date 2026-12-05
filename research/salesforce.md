Salesforce OAuth for AI agents - research log (2026-12-04)
=========================================================

WHAT I CHECKED
- Official sources: the Spring '26 architect highlights blog (salesforce.com); the ISVforce "Secure Your Connected Apps and External Client Apps" page; Trailhead ECA Basics module (use-ECAs and package-and-distribute units); REST API supported editions; "API Access in Group and Professional Editions"; security review fee and how-it-works pages (multiple doc versions); connected_app_manage_oauth (refresh token policy).
- Community/vendor: SalesforceBen (Sept 2025 uninstalled-app restriction), Composio Salesforce guide (error strings, ECA setup), Veeam/Conga (10-minute propagation), CData (30-day idle refresh), Nango/Oracle (5-approval cap), Trailblazer Community (DE org expiry, DCR initial access token).
- Access problem: developer.salesforce.com, admin.salesforce.com and the developer signup page return 403 / "Oops" to WebFetch and curl with a custom UA (bot protection). The docs pages are also JS-rendered. So several "documented" claims rest on search-engine extracts of official pages, not full reads.

LIVE PROBES (unauthenticated, no accounts)
1. GET login.salesforce.com/.well-known/openid-configuration -> 200.
   registration_endpoint=/services/oauth2/register, code_challenge_methods_supported=["S256"],
   grant_types_supported=[authorization_code, refresh_token], response_types=[code, token, token id_token],
   revocation + introspection endpoints present. scopes_supported includes api, refresh_token,
   offline_access, full, openid, mcp_api, a2a_api, einstein_gpt_api, cdp_*.
2. test.salesforce.com discovery -> same shape, issuer test.salesforce.com, S256 only.
3. GET /.well-known/oauth-authorization-server -> HTML "URL No Longer Exists" (no RFC 8414 doc).
4. GET /services/oauth2/authorize?response_type=code&client_id=fake&redirect_uri=https://example.com/cb
   -> HTTP 400, body "error=invalid_client_id&error_description=client%20identifier%20invalid", no redirect.
   Same with PKCE params, and the same on test.salesforce.com.
5. POST /services/oauth2/token (authorization_code, bogus code, client_id=fake) -> 400
   {"error":"invalid_client_id","error_description":"client identifier invalid"}. The refresh_token grant gives the same.
6. POST /services/oauth2/register with no auth -> 401 {"error":"invalid_client","error_description":"invalid client credentials"}.
   GET gives the same. DCR exists but needs an admin-generated Initial Access Token in a specific org.
7. POST /services/oauth2/revoke token=bogus -> 400 error=unsupported_token_type.
8. Random My Domain host (nonexistent-org-xyz123.my.salesforce.com) -> no response (000), DNS does not resolve.

SURPRISES / CORRECTIONS TO COMMON BELIEF
- "Create a Connected App in App Manager" (nearly every tutorial) is outdated. Spring '26 blocks new Connected App
  creation by default (UI + Metadata API, except via package install). Use External Client Apps.
- "Create one connected app and any Salesforce user anywhere can OAuth in" is no longer true. Since early Sept 2025,
  users without "Approve Uninstalled Connected Apps" / "Use Any API Client" can't authorize uninstalled apps.
  Device-flow uninstalled apps are blocked outright. Also, Local ECAs are single-org by design.
  The multi-tenant path is now a 2GP managed package containing a Packaged ECA, installed by each customer admin.
- AppExchange partner apps (>2 customer prod orgs) had to enable PKCE (irreversible), refresh token rotation,
  a 30-day idle refresh TTL and a refresh-token IP allowlist by 11 May 2026. The IP allowlist is a real problem for
  serverless agent backends, which need static egress IPs.
- Salesforce does advertise a DCR endpoint, but it isn't open (401 without an initial access token). It doesn't
  give MCP-style self-registration across orgs. The schema field is set to "supported", with heavy caveats.
- Discovery lists mcp_api / a2a_api scopes, so Salesforce has first-party hosted MCP support.
- Security review isn't required to distribute a managed package privately. It's required for an AppExchange
  listing and for API access into Professional/Group Edition orgs that lack the API add-on.

COULD NOT VERIFY
- How Connected App creation gets re-enabled: a Support request (official blog) or an "Allow creation of Connected Apps"
  toggle in External Client App Settings (Composio guide).
- Whether "Require PKCE" is pre-checked in the ECA creation UI.
- The exact error a Local ECA returns for a user from another org. The "app must be installed into org" and
  OAUTH_APP_ACCESS_DENIED strings come from vendor docs, not my probes.
- The current paid security review fee ($999 vs $2,550 across doc versions) and resubmission charges.
- The Developer Edition inactivity window (15 / 45 / 180 days in conflicting sources; 45 is the most-cited official figure).
- Propagation delay: only vendor docs ("up to 10 minutes"); no current official number found.
- Whether the May 2026 partner OAuth controls bind non-partner private distributors.
- I didn't trigger redirect_uri_mismatch live, because client_id validation comes first and I had no real app.
