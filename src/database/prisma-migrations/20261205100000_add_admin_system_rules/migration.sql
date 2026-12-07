-- Keys exposed by the admin rules screen. Keep this idempotent for seeded databases.
INSERT INTO "system_rules" ("key", "value", "value_type", "description", "updated_at")
VALUES
  ('max_active_goals', '2'::jsonb, 'number', 'Maximum active goals per member', NOW()),
  ('interview_cooldown_days', '7'::jsonb, 'number', 'Cooldown after an unsuccessful interview (7-14 days)', NOW()),
  ('interview_retry_limit', '3'::jsonb, 'number', 'Maximum interview resubmissions per goal', NOW()),
  ('max_active_mentees_per_mentor', '5'::jsonb, 'number', 'Maximum active mentees per mentor', NOW()),
  ('attribute_validity_months', '12'::jsonb, 'number', 'Default attribute validity period (12-18 months)', NOW())
ON CONFLICT ("key") DO NOTHING;
