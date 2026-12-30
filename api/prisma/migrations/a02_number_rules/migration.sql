-- Stops if an old row breaks a rule. Correct that row, then see "Going back after a bad update" in README.md

ALTER TABLE "Item" ADD CONSTRAINT "Item_priceCents_check" CHECK ("priceCents" >= 0);

ALTER TABLE "Order" ADD CONSTRAINT "Order_totalCents_check" CHECK ("totalCents" >= 0);

ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_priceCents_check" CHECK ("priceCents" >= 0),
ADD CONSTRAINT "OrderLine_quantity_check" CHECK ("quantity" >= 1);
