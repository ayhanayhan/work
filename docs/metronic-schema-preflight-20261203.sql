-- READ ONLY. Run in an authorized session against the intended database.
-- Do not run prisma db push or migrate deploy based on this report.
BEGIN READ ONLY;
SELECT current_database(), current_schema();
SELECT table_schema,table_name,column_name,data_type,is_nullable,column_default,numeric_precision,numeric_scale
FROM information_schema.columns
WHERE table_schema=current_schema()
  AND table_name IN ('Tenant','Subscription','Plan','PlanPayment','BillingInvoice','PlatformSetting','Collection','CollectionProduct','CollectionRule','InventoryLedgerEntry')
ORDER BY table_name,ordinal_position;
SELECT schemaname,tablename,indexname,indexdef
FROM pg_indexes
WHERE schemaname=current_schema()
  AND tablename IN ('PlanPayment','BillingInvoice','Collection','CollectionProduct','CollectionRule','InventoryLedgerEntry')
ORDER BY tablename,indexname;
SELECT table_name,constraint_name,constraint_type
FROM information_schema.table_constraints
WHERE table_schema=current_schema()
  AND table_name IN ('PlanPayment','BillingInvoice','Collection','CollectionProduct','CollectionRule','InventoryLedgerEntry')
ORDER BY table_name,constraint_name;
ROLLBACK;
