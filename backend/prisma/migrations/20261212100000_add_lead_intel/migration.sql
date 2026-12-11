-- Phase 9: store intel for enriched leads (tech stack, catalog,
-- traffic/revenue estimate, decision makers). All columns are optional.

ALTER TABLE "lead_enrichments" ADD COLUMN "techStack" JSONB;
ALTER TABLE "lead_enrichments" ADD COLUMN "catalog" JSONB;
ALTER TABLE "lead_enrichments" ADD COLUMN "traffic" JSONB;
ALTER TABLE "lead_enrichments" ADD COLUMN "contacts" JSONB;