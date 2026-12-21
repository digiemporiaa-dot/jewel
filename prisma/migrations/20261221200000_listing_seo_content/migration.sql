-- Text that explains a category or collection, and its common questions, shown
-- under the product grid. Listing pages were 30-150 words of product names,
-- too thin for search to tell what they are about.
ALTER TABLE "Category" ADD COLUMN "seoContent" TEXT;
ALTER TABLE "Category" ADD COLUMN "faqs" TEXT;
ALTER TABLE "Collection" ADD COLUMN "seoContent" TEXT;
ALTER TABLE "Collection" ADD COLUMN "faqs" TEXT;
