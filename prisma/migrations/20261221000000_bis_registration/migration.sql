-- The jeweller's BIS hallmarking registration, one per metal ("HM/C-9590145725").
-- It is the shop's licence to sell hallmarked jewellery, not a per-piece HUID,
-- so it lives with the store settings and is printed on the footer, the product
-- page next to the hallmark, and the invoice.
ALTER TABLE "StoreSetting" ADD COLUMN "bisRegistrationGold" TEXT;
ALTER TABLE "StoreSetting" ADD COLUMN "bisRegistrationSilver" TEXT;
