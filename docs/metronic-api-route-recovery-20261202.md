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
