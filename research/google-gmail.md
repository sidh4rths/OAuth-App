Google (Gmail) OAuth research log - 2026-12-04

WHAT I CHECKED (official)
- Gmail scopes table (developers.google.com/workspace/gmail/api/auth/scopes): restricted = mail.google.com, gmail.readonly, .compose, .insert, .modify, .metadata, .settings.basic, .settings.sharing. Sensitive = gmail.send, addons.current.message.metadata/readonly. Non-sensitive = gmail.labels, addons.current.action.compose, addons.current.message.action.
- Restricted scope verification page: security assessment required if restricted data is stored on or transmitted through servers. CASA via Google-empanelled assessors. Re-assess every 12 months from LOA date. Demo video as unlisted YouTube showing the client ID in the address bar. Brand verification must be published first.
- Verification FAQ (support 13463817): Google charges no fee and you pay the assessor. Estimates: brand 2-3 business days, sensitive 10 business days, restricted 6 weeks + assessment. Lifetime 100-new-user cap on unverified apps, not resettable. FAQ still says Tier 2 apps get a "free assessment" by self-scanning.
- Security Assessment page (13465431): AL1/AL2 assurance levels, annual revalidation. Nothing on cost.
- Audience page (15549945): Testing = up to 100 test users, authorizations expire 7 days after consent. Unverified cap = 100 new users. NEW "Personal" user type: creator-only, no verification, no cap, no 7-day expiry, can't change later, other accounts get client_user_mismatch.
- Production readiness overview: Internal apps "Verification is not required". A Workspace admin marking an app Trusted overrides the 100-test-user cap and 7-day expiry.
- oauth2 overview: 7-day refresh token in Testing, 100 refresh tokens per account per client, 6-month inactivity.
- Brand verification: Search Console domain verification of top private domain by Owner/Editor. Passing result valid 7 days before you must publish.
- Workspace API user data policy: no using data to create/train/improve AI/ML models (except per-user personalized). Affirmative Limited Use statement required.
- Drive scopes: drive.file non-sensitive (recommended); drive, drive.readonly, metadata, and activity are restricted.
- ADA authorized labs: Bishop Fox, DEKRA, Eydle, Leviathan, NCC Group, NetSentries, NowSecure (mobile), Prescient, TAC Security, ValueMentor.

PROBES (curl, unauthenticated, 2026-12-04)
- GET accounts.google.com/.well-known/openid-configuration: 200. code_challenge_methods_supported [plain, S256]. No registration_endpoint. Grant types: authorization_code, refresh_token, device_code, jwt-bearer.
- GET /o/oauth2/v2/auth with fake client: 302 to /signin/oauth/error?authError=<protobuf>. Decoded: "invalid_client", "The OAuth client was not found.", 401. Rendered page: "Access blocked: Authorization Error ... Error 401: invalid_client".
- POST oauth2.googleapis.com/token with bogus code or refresh token and fake client: HTTP 401 {"error":"invalid_client","error_description":"The OAuth client was not found."}. The client is checked before the grant, so invalid_grant can't be observed without a real client.
- POST oauth2.googleapis.com/register: 404 (no DCR).
- GET gmail.googleapis.com/gmail/v1/users/me/profile: 401 UNAUTHENTICATED.
- console.cloud.google.com/auth/overview: 302 to login (exists).

SURPRISES / CORRECTIONS TO COMMON BELIEF
- gmail.compose and gmail.metadata are RESTRICTED (people assume they're lighter). Only gmail.send is sensitive.
- The "Personal" audience type is new and little known. It's a legitimate no-verification path for a single-user agent.
- Google's FAQ still advertises a free Tier 2 self-scan, but a Google OAuth team message relayed on Google Groups (May 2024) said "Tier 2 self scan is no longer an option". This conflicts and is unresolved.
- Google officially says it charges nothing for CASA. The cost is entirely the lab's fee.
- The OAuth error on the authorize endpoint is shown on Google's page, not redirected to the redirect_uri, so the agent's callback never sees it.

COULD NOT VERIFY
- CASA cost/duration (community only: ~$540-$720/yr TAC Tier 2, 2-6 weeks).
- Calendar scope sensitivity (official Calendar page has no classification column; "sensitive" is reported).
- Live 7-day invalid_grant, unverified-app screen, and access_denied screen (would require creating a project/account; not done).
- Real-world total timeline beyond Google's estimates.
