Microsoft Outlook (Graph / Entra ID) OAuth research log (2026-12-05)

CHECKED (official docs, via WebFetch)
- learn.microsoft.com: quickstart-register-app (new account-type labels: "Single tenant only", "Multiple Entra ID tenants", "Any Entra ID Tenant + Personal Microsoft accounts", "Personal accounts only"); v2-oauth2-auth-code-flow; refresh-tokens; configurable-token-lifetimes; publisher-verification-overview; configure-user-consent; manage-app-consent-policies; configure-admin-consent-workflow; application-consent-experience; reference-breaking-changes; reference-error-codes; graph/throttling-limits; how-to-add-credentials; M365 Developer Program FAQ (updated 2026-11-23); M365 App Compliance overview; Partner Center verification responses.
- Message Center mirrors (mc.merill.net): MC1163922 (Oct 2025) and MC1304287 (May 2026). Office365ITPros on MC1097272 (Jun 2025).
- Composio Outlook toolkit docs (managed OAuth available, 12 default scopes).

PROBES (unauthenticated curl, raw outcome)
- GET /common/v2.0/.well-known/openid-configuration -> 200. issuer https://login.microsoftonline.com/{tenantid}/v2.0. Endpoints authorize/token/devicecode/logout. auth methods client_secret_post, private_key_jwt, client_secret_basic, self_signed_tls_client_auth. scopes openid, profile, email, offline_access. NO registration_endpoint, NO code_challenge_methods_supported.
- /organizations variant: 200, templated issuer. /consumers variant: 200, issuer tenant 9188040d-6c67-4c5b-b112-36a304b66dad.
- /common/.well-known/oauth-authorization-server -> 404. /common/v2.0/.well-known/oauth-authorization-server -> 404.
- authorize, client_id=00000000-0000-0000-0000-000000000000 -> 200 error page "AADSTS700038: 00000000-0000-0000-0000-000000000000 is not a valid application identifier."
- authorize, random GUID or "fake123" on /common -> 200 "Sign in to your account" (page config sErrorCode 50059). The same random GUID on the microsoft.com tenant -> sign-in page (sErrorCode 50058). The client_id isn't validated until after sign-in, so AADSTS700016 wasn't observed.
- authorize on /consumers -> 302 to login.live.com/oauth20_authorize.srf ... tenant=consumers.
- token /common, grant_type=authorization_code, code=bogus (fake GUID, fake123, Azure CLI public client with code_verifier), and refresh_token=bogus -> all HTTP 400 invalid_grant "AADSTS9002313: Invalid request. Request is malformed or invalid." (format checked before client).
- token /consumers code=bogus -> 400 invalid_grant "AADSTS7000012: The grant was obtained for a different tenant."
- devicecode /common random client -> 400 invalid_request AADSTS50059 (no tenant-identifying info).
- token at the microsoft.com tenant, client_credentials with a fake client -> 400 "AADSTS53003: Access has been blocked by Conditional Access policies" (that tenant's CA fires before client validation; an artefact of probing Microsoft's own tenant).
- graph.microsoft.com/v1.0/me/messages no token -> 401 InvalidAuthenticationToken "Access token is empty."; WWW-Authenticate gives authorization_uri v1 /common/oauth2/authorize and the Graph client_id 00000003-0000-0000-c000-000000000000. graph /.well-known/oauth-protected-resource -> 401.
- mcp.svc.cloud.microsoft/enterprise -> 401 with resource_metadata. The PRM gives authorization_servers organizations/v2.0 and "MCP Server for Enterprise" (directory data, not mail). No DCR.
- entra.microsoft.com, portal.azure.com App registrations -> 403 with curl UA, 200 with browser UA (login-gated SPA). developer.microsoft.com dev-program -> 200.

SURPRISES / CORRECTIONS TO COMMON BELIEF
- BIGGEST: "Mail.Read is delegated and needs no admin consent" is now misleading for work/school accounts. The default "Let Microsoft manage your consent settings" policy (default for new tenants) blocks user consent to third-party apps for Mail.*, Calendars.*, MailboxSettings.*, Chat.*, OnlineMeetings.*, Files/Sites.*.All. Rolled out Oct to late Nov 2025 (MC1163922). Contacts.ReadWrite, Tasks.* and People.Read were added June to early July 2026 (MC1304287). Both have passed. Only six mail clients are allowlisted. Verified publishers are NOT exempt. Existing grants are kept. Tenants on the legacy "Allow user consent for apps" or custom policies are unaffected. Mail.Send is not on the excluded list.
- "Since Nov 2020 unverified multitenant apps can't get user consent" is conditional. Docs say it applies only where risk-based step-up consent is enabled (apps registered after Nov 8, 2020, scopes beyond basic profile). The "verified publishers, for selected permissions" policy (microsoft-user-default-low) is a separate admin choice, not the default.
- The default is no longer "allow user consent for apps from verified publishers"; it's the Microsoft-managed policy.
- Since June 2024 you can't register an app against a personal MSA alone; it must be in a directory.
- M365 Developer Program E5 sandbox is NOT open to everyone. It is limited to VS Pro/Enterprise subscribers, eligible partner tiers, and Premier/Unified customers, lasts about 90 days, and since 2026 needs an MCA billing account linked.
- Refresh tokens: there is no hard 90-day cap. It's a 90-day MaxInactiveTime with max age "until-revoked". SPA ("spa" redirect) RTs have a hard 24h limit.
- PKCE: docs say both S256 and plain are supported, but discovery doesn't advertise code_challenge_methods_supported. Strict MCP/OAuth clients that check metadata may wrongly conclude there's no PKCE.
- Auth codes are documented as lasting "about 1 minute" (older lore says 10 minutes).
- The token endpoint returns AADSTS9002313 for any garbage code before checking the client, so you can't use it to test whether a client_id exists.

COULD NOT VERIFY
- The live "Need admin approval" screen and AADSTS90094/65001 (they need sign-in).
- Whether Microsoft 365 Certified apps get any carve-out from the managed-policy exclusions (no doc says so).
- The share of tenants on the Microsoft-managed default vs legacy/custom policies.
- Whether a new Entra tenant can be created with no payment method at all in late 2026.
- Real Partner Center verification durations beyond the official 3-5 business days (forum reports describe weeks).
