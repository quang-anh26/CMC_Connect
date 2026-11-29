-- Add threaded replies and likes without rewriting existing forum data.
ALTER TABLE forum_replies
    ADD COLUMN IF NOT EXISTS parent_reply_id BIGINT REFERENCES forum_replies(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS forum_reply_reactions (
    id BIGSERIAL PRIMARY KEY,
    reply_id BIGINT NOT NULL REFERENCES forum_replies(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(user_id),
    created_at TIMESTAMP,
    CONSTRAINT uq_forum_reply_reaction_user UNIQUE (reply_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_forum_reply_reactions_reply ON forum_reply_reactions(reply_id);
