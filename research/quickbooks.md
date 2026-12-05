QuickBooks Online (Intuit) research log, 2026-12-05
===================================================

Method notes
- developer.intuit.com docs are a JS SPA, so WebFetch returns only the shell. The static mirror
  https://static.developer.intuit.com/output_html/qbo/docs/<path>.html serves the full HTML.
  I read these pages there: auth FAQ, oauth-2.0, partner-faq (last updated 2026-10-29), publish-app,
  get-client-id-and-client-secret, what-to-expect-during-the-review, list-on-the-app-store,
  security-requirements, platform-requirements, learn/scopes, manage-your-sandboxes, start-developing,
  general-release-notes. Some paths returned 403 (app-assessment pages, develop/.../scopes).
- The Intuit developer blog (blogs.intuit.com) now 301s to medium.com/intuitdev, which returned 403
  to both WebFetch and curl. Refresh-token cap dates come from search excerpts of that blog plus Apideck.
- help.developer.intuit.com (Salesforce community) didn't render ("CSS Error").

Live probes (curl, unauthenticated)
1. GET https://developer.api.intuit.com/.well-known/openid_configuration -> 200 JSON.
   issuer https://oauth.platform.intuit.com/op/v1
   authorization_endpoint https://appcenter.intuit.com/connect/oauth2
   token_endpoint https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer
   userinfo https://accounts.platform.intuit.com/v1/openid_connect/userinfo
   revocation https://developer.api.intuit.com/v2/oauth2/tokens/revoke
   jwks https://oauth.platform.intuit.com/op/v1/jwks (200, 687 B)
   scopes_supported: openid, email, profile, address, phone (QBO scopes not listed)
   token_endpoint_auth_methods: client_secret_post, client_secret_basic. No code_challenge_methods_supported.
2. .../openid_sandbox_configuration -> 200. Identical except userinfo is on sandbox-accounts.platform.intuit.com.
3. https://oauth.platform.intuit.com/.well-known/openid-configuration -> 404;
   https://appcenter.intuit.com/.well-known/oauth-authorization-server -> 403 nginx.
4. Authorize with fake client_id -> 301 to /app/connect/oauth2 -> 302 to accounts.intuit.com/app/sign-in
   (app_group=QBO). No client/redirect validation before login.
5. Token endpoint, bogus code with fake Basic creds -> 401 {"error":"invalid_client"}, WWW-Authenticate: Basic realm="Intuit".
   Same with no auth and with grant_type=refresh_token. GET -> 405.
6. Revoke with fake creds -> 401 {"error":"invalid_client","error_description":"The token could not be revoked."}
7. Accounting API, sandbox (no token) and prod (Bearer bogus) -> 401
   fault: "message=AuthenticationFailed; errorCode=003200; statusCode=401", code "3200".
8. userinfo with bogus bearer -> 401 {"code":"AuthenticationFailed","type":"INPUT",...}
9. developer.intuit.com/app/developer/dashboard -> 200 SPA; playground -> 302 to sign-in.
10. mcp.api.intuit.com/.well-known/oauth-authorization-server -> 403. No hosted MCP auth found.

Key findings
- Production keys: the Show Credentials toggle appears only after the App Assessment Questionnaire is
  approved. It's mandatory for private/unlisted apps too. App Details need EULA and privacy URLs, host domain,
  launch, disconnect and connect/reconnect URLs (reconnect field added Feb 2026), categories, regulated
  industries and hosting regions. Intuit says ~30 min each. No published approval SLA.
- Token policy: access 3600 s; refresh 100 days rolling; value rotates every 24 h; 5-year hard cap
  (release notes: Feb 2026 "Changes to refresh token validity period", June 2026 "Maximum refresh token
  lifetime"). Opt-in header x-include-refresh-token-hard-expires-in: true returns
  x_refresh_token_hard_expires_in (157680000 in the example). JS SDK 4.2.4 added it. A .NET SDK collaborator confirmed
  on 2026-11-23 that refreshing doesn't extend the cap. First expiries per Intuit's blog (search excerpt):
  Feb 2027 for granular/restricted scopes and Oct 2028 for accounting/payment. Both are upcoming.
- App Partner Program (FAQ updated 2026-10-29): launched in the US July 28, 2025, and in UK/AU/CA (excl. Quebec)
  Nov 3, 2025. CorePlus metering began Nov 3, 2025 (past). All apps are auto-enrolled at Builder with no opt-out.
  Builder: free, 500k CorePlus/calendar month per workspace, hard-blocked above that, resets on the 1st. Silver: $300/month US
  (GBP 225, CAD 425), 1M credits, overage $3.50/1k (GBP 2.60, CAD 4.85). The block lifts within 1 h of subscribing.
  Gold/Platinum need review. Prices only from Apideck ($1,700 / $4,500). Unmetered: Payments, Desktop,
  Workforce, all OAuth endpoints, all sandbox. Only successful production calls are metered, and free-trial
  companies count. Core = mostly writes (free), CorePlus = mostly reads/reports.
- App Store: optional. Technical review (10 business days after readiness), security review (up to 30 business days
  from scan start, third-party vendor), marketing review (5 business days). Updated July 2026. Vendor blog cites
  forum reports of 6 weeks to 6+ months. Listed apps and apps with over 500 connections get annual reviews.
- Redirect URIs: HTTPS only, no IPs, no query params. Sandbox accepts http://localhost (per Intuit's
  MCP server README). Production rejects localhost.
- Sandboxes: up to 10, region-specific, valid 2 years.
- Oct 2026 release note: "Intuit Developer Plugin" / Intuit Developer MCP, an AI-assisted workspace/app
  setup tool. Intuit's official QuickBooks MCP server is local and open source and needs your own app keys.

Surprises and corrections to common belief
- "Refresh tokens last forever if used within 100 days" is no longer true: there's a 5-year hard cap, and the first
  expiries arrive Feb 2027.
- "QuickBooks API is free" is no longer true: reads are metered, and the free tier hard-blocks at 500k/month. Listing in the
  App Store effectively requires a paid tier (the FAQ says Builder listings are subject to removal).
- "Production keys are instant" isn't quite right: they're gated on questionnaire approval (often quick, no SLA).
- The authorize endpoint doesn't validate client_id before login, so a bad config isn't visible until after sign-in.
- Discovery documents don't use standard /.well-known paths (underscore names on developer.api.intuit.com).
- The Intuit blog writes the scope as "com.quickbooks.payments", but the real scope is com.intuit.quickbooks.payment.

Couldn't verify
- Questionnaire approval turnaround; PKCE support (no evidence of it); Gold/Platinum official pricing;
  the exact cap dates (blog blocked); whether listing needs Silver or Gold+ (FAQ is ambiguous); whether the
  questionnaire recurs annually; the exact live text of the redirect_uri error page (it appears after sign-in).
