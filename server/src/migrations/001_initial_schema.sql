
-- ==========================================
-- KRIKBUZZ LIVE
-- Migration 001: Initial Database Schema
-- ==========================================

BEGIN;

-- ==========================================
-- 1. USERS
-- ==========================================

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    username VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,

    role VARCHAR(10) NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'admin')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==========================================
-- 2. MATCHES
-- ==========================================

CREATE TABLE matches (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    external_id VARCHAR(100) UNIQUE,

    team_a VARCHAR(100) NOT NULL,
    team_b VARCHAR(100) NOT NULL,

    venue VARCHAR(255),

    match_type VARCHAR(20) NOT NULL DEFAULT 'T20'
        CHECK (match_type IN ('T20', 'ODI', 'TEST', 'OTHER')),

    status VARCHAR(20) NOT NULL DEFAULT 'upcoming'
        CHECK (status IN ('upcoming', 'live', 'completed', 'abandoned')),

    winner VARCHAR(100),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    CHECK (team_a <> team_b)
);


-- ==========================================
-- 3. INNINGS
-- ==========================================

CREATE TABLE innings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    match_id BIGINT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    innings_number SMALLINT NOT NULL
        CHECK (innings_number BETWEEN 1 AND 4),

    batting_team VARCHAR(100) NOT NULL,

    total_runs INTEGER NOT NULL DEFAULT 0
        CHECK (total_runs >= 0),

    wickets INTEGER NOT NULL DEFAULT 0
        CHECK (wickets BETWEEN 0 AND 10),

    legal_balls INTEGER NOT NULL DEFAULT 0
        CHECK (legal_balls >= 0),

    extras INTEGER NOT NULL DEFAULT 0
        CHECK (extras >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (match_id, innings_number),

    -- Allows balls to reference an innings and
    -- guarantee that its match_id also matches.
    UNIQUE (id, match_id)
);


-- ==========================================
-- 4. BALLS
-- ==========================================

CREATE TABLE balls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    match_id BIGINT NOT NULL,
    innings_id BIGINT NOT NULL,

    -- Strictly increasing sequence within a match.
    seq BIGINT NOT NULL CHECK (seq > 0),

    -- Zero-based over number:
    -- 0 = first over, 1 = second over.
    over_number INTEGER NOT NULL CHECK (over_number >= 0),

    -- Event number within the over.
    -- Can exceed 6 because of wides/no-balls.
    delivery_number SMALLINT NOT NULL
        CHECK (delivery_number > 0),

    batter VARCHAR(100) NOT NULL,
    bowler VARCHAR(100) NOT NULL,

    batter_runs SMALLINT NOT NULL DEFAULT 0
        CHECK (batter_runs BETWEEN 0 AND 6),

    extra_runs SMALLINT NOT NULL DEFAULT 0
        CHECK (extra_runs >= 0),

    total_runs SMALLINT NOT NULL
        CHECK (total_runs >= 0),

    extra_type VARCHAR(20)
        CHECK (
            extra_type IN (
                'wide',
                'no_ball',
                'bye',
                'leg_bye',
                'penalty'
            )
        ),

    legal_ball BOOLEAN NOT NULL DEFAULT TRUE,

    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,

    wicket_type VARCHAR(30),

    dismissed_player VARCHAR(100),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (innings_id, match_id)
        REFERENCES innings(id, match_id)
        ON DELETE CASCADE,

    UNIQUE (match_id, seq),

    CHECK (total_runs = batter_runs + extra_runs),

    CHECK (
        (is_wicket = FALSE AND wicket_type IS NULL)
        OR
        (is_wicket = TRUE AND wicket_type IS NOT NULL)
    )
);


-- ==========================================
-- 5. PREDICTIONS
-- ==========================================

CREATE TABLE predictions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    match_id BIGINT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    innings_number SMALLINT NOT NULL
        CHECK (innings_number BETWEEN 1 AND 4),

    over_number INTEGER NOT NULL
        CHECK (over_number >= 0),

    predicted_bucket VARCHAR(10) NOT NULL
        CHECK (
            predicted_bucket IN ('0-5', '6-10', '11+')
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (user_id, match_id, innings_number, over_number)
);


-- ==========================================
-- 6. CHAT MESSAGES
-- ==========================================

CREATE TABLE chat_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    match_id BIGINT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    message TEXT NOT NULL
        CHECK (char_length(message) BETWEEN 1 AND 1000),

    moderation_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (
            moderation_status IN (
                'pending',
                'approved',
                'rejected'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==========================================
-- 7. PREDICTION SCORES
-- ==========================================

CREATE TABLE prediction_scores (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    prediction_id BIGINT NOT NULL UNIQUE
        REFERENCES predictions(id) ON DELETE CASCADE,

    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    match_id BIGINT NOT NULL
        REFERENCES matches(id) ON DELETE CASCADE,

    actual_bucket VARCHAR(10) NOT NULL
        CHECK (actual_bucket IN ('0-5', '6-10', '11+')),

    points INTEGER NOT NULL DEFAULT 0
        CHECK (points >= 0),

    scored_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==========================================
-- INDEXES
-- ==========================================

-- Retrieve all innings of a match.
CREATE INDEX idx_innings_match
ON innings(match_id, innings_number);

-- Retrieve ball events in sequence.
CREATE INDEX idx_balls_match_seq
ON balls(match_id, seq);

-- Retrieve all balls in a particular innings.
CREATE INDEX idx_balls_innings
ON balls(innings_id, seq);

-- Retrieve predictions for a match and over.
CREATE INDEX idx_predictions_match_over
ON predictions(match_id, innings_number, over_number);

-- Retrieve a user's prediction history.
CREATE INDEX idx_predictions_user
ON predictions(user_id, created_at DESC);

-- Retrieve match chat in chronological order.
CREATE INDEX idx_chat_match_created
ON chat_messages(match_id, created_at DESC);

-- Retrieve approved messages efficiently.
CREATE INDEX idx_chat_approved
ON chat_messages(match_id, created_at DESC)
WHERE moderation_status = 'approved';

-- Retrieve leaderboard scores.
CREATE INDEX idx_prediction_scores_leaderboard
ON prediction_scores(match_id, points DESC);

COMMIT;
