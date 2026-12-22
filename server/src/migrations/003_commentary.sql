
CREATE TABLE IF NOT EXISTS commentaries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    match_id BIGINT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    innings_id BIGINT NOT NULL,

    ball_seq BIGINT NOT NULL,

    commentary TEXT NOT NULL
        CHECK (char_length(commentary) BETWEEN 1 AND 500),

    commentary_type VARCHAR(30) NOT NULL DEFAULT 'general'
        CHECK (
            commentary_type IN (
                'boundary',
                'wicket',
                'milestone',
                'general',
                'extra'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_commentary_innings
        FOREIGN KEY (innings_id, match_id)
        REFERENCES innings(id, match_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_commentary_ball
        UNIQUE (match_id, ball_seq)
);

CREATE INDEX IF NOT EXISTS idx_commentaries_match_seq
ON commentaries(match_id, ball_seq);
