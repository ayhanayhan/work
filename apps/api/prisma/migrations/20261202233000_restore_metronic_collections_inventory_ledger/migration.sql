-- Additive schema only. No legacy data is deleted or rewritten.
CREATE TYPE "CollectionMode" AS ENUM ('MANUAL', 'AUTOMATED');

CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "mode" "CollectionMode" NOT NULL DEFAULT 'MANUAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Collection_storeId_slug_key" ON "Collection"("storeId","slug");
CREATE INDEX "Collection_storeId_isActive_sortOrder_idx" ON "Collection"("storeId","isActive","sortOrder");
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CollectionProduct" (
    "collectionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "CollectionProduct_pkey" PRIMARY KEY ("collectionId","productId")
);
CREATE INDEX "CollectionProduct_productId_idx" ON "CollectionProduct"("productId");
ALTER TABLE "CollectionProduct" ADD CONSTRAINT "CollectionProduct_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionProduct" ADD CONSTRAINT "CollectionProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CollectionRule" (
    "id" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "CollectionRule_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CollectionRule_collectionId_position_idx" ON "CollectionRule"("collectionId","position");
ALTER TABLE "CollectionRule" ADD CONSTRAINT "CollectionRule_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InventoryLedgerEntry" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "movementType" TEXT NOT NULL,
    "deltaOnHand" INTEGER NOT NULL DEFAULT 0,
    "deltaReserved" INTEGER NOT NULL DEFAULT 0,
    "deltaCommitted" INTEGER NOT NULL DEFAULT 0,
    "deltaIncoming" INTEGER NOT NULL DEFAULT 0,
    "deltaDamaged" INTEGER NOT NULL DEFAULT 0,
    "balanceOnHand" INTEGER NOT NULL,
    "balanceReserved" INTEGER NOT NULL,
    "balanceCommitted" INTEGER NOT NULL,
    "balanceIncoming" INTEGER NOT NULL,
    "balanceDamaged" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "actorId" TEXT,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InventoryLedgerEntry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "InventoryLedgerEntry_storeId_createdAt_idx" ON "InventoryLedgerEntry"("storeId","createdAt");
CREATE INDEX "InventoryLedgerEntry_warehouseId_variantId_createdAt_idx" ON "InventoryLedgerEntry"("warehouseId","variantId","createdAt");
CREATE INDEX "InventoryLedgerEntry_referenceType_referenceId_idx" ON "InventoryLedgerEntry"("referenceType","referenceId");
CREATE INDEX "InventoryLedgerEntry_movementType_createdAt_idx" ON "InventoryLedgerEntry"("movementType","createdAt");
