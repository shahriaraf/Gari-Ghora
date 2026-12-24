ALTER TABLE "offers"
  ADD CONSTRAINT "offers_counter_higher" CHECK ("counter_amount" IS NULL OR "counter_amount" > "amount"),
  ADD CONSTRAINT "offers_countered_has_amount" CHECK ("status" <> 'COUNTERED' OR "counter_amount" IS NOT NULL),
  ADD CONSTRAINT "offers_accepted_has_fare" CHECK (("status" = 'ACCEPTED') = ("agreed_fare" IS NOT NULL)),
  ADD CONSTRAINT "offers_fare_matches" CHECK ("agreed_fare" IS NULL OR "agreed_fare" = "amount" OR "agreed_fare" = COALESCE("counter_amount", "amount"));
