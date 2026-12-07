ALTER TABLE "member_attributes"
ADD COLUMN "mentor_invitation_status" TEXT NOT NULL DEFAULT 'NOT_INVITED',
ADD COLUMN "mentor_status_reason" TEXT;

UPDATE "member_attributes"
SET "mentor_invitation_status" = 'ACCEPTED'
WHERE "is_accepting_mentees" IS TRUE;

ALTER TABLE "member_attributes"
ADD CONSTRAINT "member_attributes_mentor_invitation_status_check"
CHECK ("mentor_invitation_status" IN ('NOT_INVITED', 'INVITED', 'ACCEPTED', 'DECLINED', 'REVOKED'));
