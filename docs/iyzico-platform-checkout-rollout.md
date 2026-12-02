# Ticarti platform billing / iyzico — rollout checklist

## Implemented in this branch
- Master: `/settings/iyzico` read-only connection diagnostics; credentials are never sent to browser.
- Admin: `/checkout?type=plan&id=...&period=MONTHLY|YEARLY`, `/checkout?type=theme&id=...`.
- Registration onboarding: progressive store profile, address, branding, optional social accounts, optional theme, optional demo data and pay-now/pay-later choice.
- Existing plan and theme catalog actions lead to the unified checkout page.
- Existing iyzico Checkout Form endpoints reused (never collect card PAN/CVV in Ticarti).
- Callback processing strengthened with attempt token binding, conversation ID matching and PENDING status claim to prevent duplicate grant. Same-plan renewals preserve positive remaining time.

## Must complete before production
1. Verify Net Promoter Flow? Not applicable; verify registration -> onboarding requirement -> checkout from a clean user.
2. Authenticate all new Superadmin/Admin routes; test API in sandbox.
3. Map Master `CHECKOUT_*` contract content keys to actual published legal content and display links/text plus separate acceptance records. Existing checkbox is not sufficient by itself.
4. Activate iyzico **Subscription** on the merchant account and integrate subscription pricing-plan reference, hosted subscription checkout, card update, renew/cancel and authoritative webhook reconciliation. The current one-time Checkout Form is **not** automatic recurring billing.
5. Activate iyzico **Card Storage** and integrate token storage, consent, add/list/delete and provider token usage. Never store raw card data.
6. Extend shared checkout to paid apps and credit packs with server-priced intents, inventory/entitlement fulfillment and idempotent callbacks. Existing app-install checkout remains unchanged until then.
7. Configure Cloud Run Secret Manager / environment keys via authorized operations, not via browser or plaintext database values.
8. Enforce purchase authorization, expiration, rate limits, fraud status, correct currency and callbacks; verify redirects to deployed Admin hostname.
9. Full end-to-end testing for purchase, failed and repeated callbacks, cancellation, refunds, refunds/entitlements, demo products and trial.
10. Build API, Admin and Master against the **same** branch and compare the preview with production before merging. Deploy API first without traffic, then Admin/Master; no live deploy with test credentials.

## Existing APIs reused
- `POST /v1/admin/billing/iyzico/checkout`
- `POST /v1/admin/billing/iyzico/theme-checkout`
- `POST /v1/billing/iyzico/callback`
- `POST /v1/billing/iyzico/theme-callback`

## Status
**Implementation branch only. Not ready to deploy or charge production cards.**
