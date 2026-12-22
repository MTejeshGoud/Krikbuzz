
ALTER TABLE chat_messages
ADD COLUMN IF NOT EXISTS moderation_reason TEXT;

ALTER TABLE chat_messages
ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ;
