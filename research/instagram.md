Instagram (Meta) research log (2026-12-05)

CHECKED (official docs, fetched today as .md from developers.facebook.com/documentation/instagram-platform/...)
- llms.txt index lists a new "Instagram API with Unified Login" section (get-started, authentication, permissions, eligibility, migration, business onboarding).
- Unified Login: recommended for new integrations, and "New Instagram API features are released only for this setup." It's built on Facebook Login for Business: login URL https://www.facebook.com/dialog/oauth?client_id&config_id&redirect_uri&response_type=code[&prompt=login]. Code exchange is GET graph.facebook.com/v27.0/oauth/access_token with the Meta app ID/secret. The token is a Business Integration System User Access Token owned by the client business portfolio, with expiry set per configuration (FLB says system-user tokens default to never expire; set_token_expires_in_60_days is an option). Requirements: app owned by a business portfolio, admin role, HTTPS redirect plus webhook, and an IG professional test account (test users not supported). The default configuration includes ads_management/ads_read.
- The Instagram Login migration guide says: "Newly created apps can't set up the Instagram API with Instagram Login." No end date for existing apps. Unified Login doesn't support (at launch) Handover Protocol, personal->pro switching during login, login via the Instagram app, or the API integration helper.
- Business Login for Instagram (legacy): authorize www.instagram.com/oauth/authorize, POST api.instagram.com/oauth/access_token, code valid 1h single-use, ig_exchange_token -> 60-day token, ig_refresh_token needs a token at least 24h old, unexpired, with instagram_business_basic. business_* scope values deprecated Jan 27, 2025 (passed).
- Overview: Standard vs Advanced Access. BUC rate limit is 4800 x impressions/24h. Messaging limits: Send 100/s text, 10/s media, Conversations 2/s, private replies 750/h.
- App Review page: per-permission description, screencast, allowed-usage agreement, dependent permissions, at least one successful call. Required settings: 1024 icon, privacy URL, category, business email. Instagram Login is web only.
- Meta App Review: if reviewers can't access the app, the whole submission is rejected. Caps are 3 in progress and 15/30 days per developer (30 per portfolio).
- Business Verification is required for Advanced Access (since Feb 1, 2023) and for other businesses' data. App modes: dev mode lets only role users authorize.
- Access Verification page and blog (Oct 9, 2026): no longer required. BV, App Review, DUC and DPA are still required.
- DUC is annual and required before Live with Advanced Access. DPA gives 60 days. Data deletion callback returns {url, confirmation_code}.
- Messaging: user-initiated only. 24h window (up to 7 days after a CTD ad). Human Agent gives 7 days. Bot disclosure where legally required.
- Changelog: Basic Display shut down Dec 4, 2024 (passed). Latest entry July 30, 2026 (media_url omitted for copyrighted video). Unified Login isn't mentioned in the changelog at all.

PROBES (curl, unauthenticated; one browser render of the IG authorize URL)
- www.instagram.com/.well-known/openid-configuration: 200 OIDC JSON (issuer www.instagram.com, authorization_endpoint /oauth/dialog, code only, no token or registration endpoint). This surprised me: Instagram publishes discovery.
- www.instagram.com/.well-known/oauth-authorization-server: 200 HTML shell (not metadata). api.instagram.com well-knowns: 404. www.facebook.com openid-configuration: 200 (id_token flows only). oauth-authorization-server: 404.
- IG authorize with fake client_id: 302 to /oauth/authorize/third_party/ (injects enable_fb_login=1, force_reauth=0), and the browser lands on the login page with platform_app_id. No pre-login validation.
- FB /v23.0../v26.0/dialog/oauth with fake client_id: 302 /oauth/error/?error_code=PLATFORM__INVALID_APP_ID. Unversioned dialog with config_id: 200 JS page.
- POST api.instagram.com/oauth/access_token bogus: 400 "Invalid platform app". graph.facebook.com/v27.0/oauth/access_token bogus: 400 code 101 "Invalid Client ID". graph.instagram.com refresh/exchange with bogus token: 190 "Cannot parse access token".
- graph.facebook.com/vNN/me: v21-v27 accepted (2500, token required), v99 rejected, so v27.0 is current.
- developers.facebook.com/apps/: 400 "Error" page to curl.

SURPRISES / CONTRADICTIONS
- Common belief (and most tutorials) says to use "Instagram API with Instagram Login" for agents. As of now Meta steers new apps to Unified Login and says new apps can't set up Instagram Login. The older "Create an app" page still says Instagram Login is added automatically, so the two official pages conflict (marked uncertain).
- Unified Login uses instagram_* (Facebook-Login-family) permissions, not instagram_business_*. It also gives non-expiring, business-owned tokens instead of 60-day refreshable user tokens.
- Access Verification, often cited as a tech-provider hurdle, was retired in Oct 2026.
- Instagram's legacy flow injects enable_fb_login=1 by default. The changelog shows this parameter was deprecated in June 2025 and then re-added in Feb 2026.

COULD NOT VERIFY
- Unified Login launch date. PKCE support on either path (not documented). Official review and BV SLAs (community: 10-20 days per review round, BV up to 14 business days). Post-login error text for an invalid IG client_id. Human Agent use by AI replies (wording implies human-only).
