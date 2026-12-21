-- Shipping times and the return window as numbers, not prose. Google Shopping
-- and product rich results read them from the page's structured data (Offer
-- shippingDetails and hasMerchantReturnPolicy); the existing `returnPolicy`
-- text stays as the customer-facing sentence.
ALTER TABLE "StoreSetting" ADD COLUMN "returnWindowDays" INTEGER;
ALTER TABLE "StoreSetting" ADD COLUMN "returnShippingFree" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreSetting" ADD COLUMN "madeToOrderReturnable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreSetting" ADD COLUMN "shippingHandlingDays" INTEGER;
ALTER TABLE "StoreSetting" ADD COLUMN "shippingTransitMinDays" INTEGER;
ALTER TABLE "StoreSetting" ADD COLUMN "shippingTransitMaxDays" INTEGER;
