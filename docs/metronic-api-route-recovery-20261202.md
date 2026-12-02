# Metronic API endpoint eksikleri — kurtarma envanteri (2026-12-02)

## Neden
`main` içindeki Admin UI, recovery dalındaki bazı API route'larını kullanıyor; `apps/api/src/merchant/merchant.controller.ts` içinde 148, recovery dalında 239 HTTP route var (**91 eksik**). `storefront.controller.ts` içinde 32'ye karşı 54 var (**22 eksik**). Bu sayılar yalnızca iki controller'ın birebir route karşılaştırmasıdır; tüm API için kapsamlı test değildir.

## Kullanıcı tarafından doğrulanan 404 endpoint'leri

| Öncelik | Method | Eksik yol | Frontend etkisi | Recovery referansı |
|---|---|---|---|---|
| P0 | GET | /v1/admin/commerce/products | Ürün listesi | `MerchantService.commerceProducts` |
| P0 | GET | /v1/admin/commerce/orders | Sipariş listesi | `MerchantService.commerceOrders` |
| P0 | GET | /v1/admin/collections | Koleksiyon listesi | `MerchantService.collections` |
| P0 | GET | /v1/admin/inventory-ledger | Stok hareketleri | `MerchantService.inventoryLedger` |
| P0 | GET | /v1/storefront/:storeSlug/theme/render | Mağaza tema render/önizleme | `StorefrontService` recovery |

## Geri getirirken gerekli kontroller
- `main` ve `recovery/metronic-rollback-20261112` Prisma şemaları çok farklı (yaklaşık 66 kB / 170 kB). Eski API/şema doğrudan kopyalanmaz.
- Endpoint'in çağırdığı servis metotları, Prisma modelleri, ilişkiler, izinler, tenant izolasyonu ve response shape kontrol edilir.
- Kullanıcının açtığı tüm ek eksikler aynı listede tutulur.
- Değişiklik yalnızca yeni `fix/metronic-api-route-recovery-20261202` dalında hazırlanır; `main`, PR #5 ve canlı yayın ayrı kalır.
- Önce P0 route'lar, sonra Admin'in diğer route'larının tüketim envanteri ve regression testi yapılır.
- Doğrulanmış veriyi sahte boş listeyle dolduran route eklenmez.

## Kontrol checklist
- [ ] Commerce product list pagination/filter/search
- [ ] Commerce order list pagination/filter/search
- [ ] Collections list + CRUD
- [ ] Inventory ledger pagination/filter
- [ ] Theme render GET/POST + preview token access checks
- [ ] Relevant auth/permission guard checks
- [ ] Prisma generate + API build
- [ ] Admin build and live API response smoke tests
- [ ] Staging test, then authorized deployment

## R1 implemented in this branch (not yet build-verified)
- `GET /v1/admin/commerce/products`: tenant-scoped pagination, search, brand/category/status/stock filters and summary using current Prisma schema.
- `GET /v1/admin/commerce/orders`: tenant-scoped pagination, status/payment/fulfillment/source filters and summary using current Prisma schema.
- `GET/POST/PATCH/DELETE /v1/admin/collections`: persistent manually/automated collections with translations, product links and rules.
- `GET /v1/admin/inventory-ledger`: reads real persisted ledger entries only; does **not** invent past stock movements.
- Additive Prisma models and migration for Collection/CollectionProduct/CollectionRule/InventoryLedgerEntry. Database migration not executed.

## Explicit limitations
- `/v1/storefront/:storeSlug/theme/render` is still missing: legacy route depends on a full LiquidThemeService and cannot be safely stubbed.
- Inventory movement writing/stock-mutating operation integration has not been ported. A newly created empty event table does **not** mean historical movements are recovered.
- Sales channel and risk-level filters depend on models absent from `main`; API returns an explicit BadRequest instead of silently ignoring such filters.
- Admin bulk product/order operations and other recovery routes remain unported.
- Avoid deploying this branch before the Prisma migration and API/DB compatibility checks in a staged environment.


## R2 — billing account source recovery (2026-12-03; draft only)
Production was briefly routed to 00900-yir, health returned 200 but billing/account returned 404. User rolled traffic back to 00898-xif. No further deploy or database change is authorized by this commit.
The uploaded local API snapshot TICARTI_API_SOURCE_RECOVERY_20261203-004423.zip contains the separate billing-account service and restriction policy. It has 244 Prisma models, while the pre-R2 PR schema has 104. The snapshot is not proven identical to production image 00898.
- Restore GET admin/billing/account using the current MerchantAuthGuard, TenantGuard and settings.read permission, the original account response, and the existing restriction calculation. No modification to iyzico checkout or callbacks.
- Account queries remain scoped to the authenticated tenant. Payment and invoice selects only retrieve returned fields, not payment tokens or raw provider payloads.
- Add the BillingInvoice read model and three PlanPayment fields (subtotal, discountTotal, couponCode) to the PR schema as in the local snapshot. Existing PlanPayment uniqueness/index constraints are intentionally unchanged pending database comparison.
- Preserve original restriction policy (including unknown / PAST_DUE behavior); review those cases and the ability of non-settings.read users to use the Admin gate separately, without relaxing permissions in this patch.
- **No billing migration applied or finalized.** Actual database DDL must be compared first. Read-only inspection: docs/metronic-schema-preflight-20261203.sql.
- Local Collection / InventoryLedgerEntry structures already exist in the snapshot, but differ from PR #6's proposed models. Do not run the existing R1 migration or Prisma db push on production; reconcile real tables and migrations first.
- Focused mock contract test: npx tsx apps/api/scripts/check-billing-account-recovery.ts. This is not an authenticated HTTP or database integration test. Build and runtime tests still required.
- Other local changes (payments, media, Master operations, schema, marketing) are not fully incorporated. Liquid runtime remains missing from the snapshot and this PR. Do not merge or deploy this branch solely because billing code is restored.
