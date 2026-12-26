// Ball simulator: keeps a demo match going so the app is always "live".
//
//  - advanceMatch()   bowls exactly one ball on a match (and handles the
//                     innings change and the end of the match).
//  - startSimulator() runs advanceMatch() on a timer, forever, creating a
//                     new match whenever the previous one finishes.
//
// Everything is derived from the database on every tick, so a restart or a
// crash never loses state. Only one instance bowls at a time because the
// loop is guarded by a Redis leader lock.

import { pool } from "../config/database.js";
import {
  acquireOrRenewLeadership,
  releaseLeadership,
} from "../config/redis.js";
import {
  createInnings,
  recordBall,
  getBalls,
} from "./scoring.service.js";
import { scoreCompletedOvers } from "./prediction-scoring.service.js";
import {
  generateDelivery,
  replayInningsState,
  bowlerForOver,
  inningsEndReason,
  matchResult,
  makeRng,
} from "../simulator/engine.js";
import {
  battingOrderFor,
  bowlersFor,
  pickTeams,
} from "../simulator/teams.js";

export const SIM_EXTERNAL_PREFIX = "sim-";
export const SIM_LOCK_KEY = "krikbuzz:simulator:leader";

const MIN_INTERVAL_MS = 500;
// The product requirement is at least one ball every 3 seconds.
const MAX_INTERVAL_MS = 3000;

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const toInt = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : fallback;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const readSimulatorConfig = (env = process.env) => {
  const requested = toInt(env.SIM_BALL_INTERVAL_MS, 2500);
  const intervalMs = clamp(requested, MIN_INTERVAL_MS, MAX_INTERVAL_MS);

  if (requested !== intervalMs) {
    console.warn(
      `SIM_BALL_INTERVAL_MS=${requested} is outside ${MIN_INTERVAL_MS}-${MAX_INTERVAL_MS}; using ${intervalMs}`
    );
  }

  return {
    enabled: String(env.SIMULATOR_ENABLED ?? "true").toLowerCase() !== "false",
    intervalMs,
    maxOvers: clamp(toInt(env.SIM_MAX_OVERS, 5), 1, 20),
    matchBreakMs: Math.max(0, toInt(env.SIM_MATCH_BREAK_MS, 0)),
    lockKey: SIM_LOCK_KEY,
    lockTtlMs: Math.max(intervalMs * 2, 4000),
  };
};

// ---------------------------------------------------------------
// Match helpers
// ---------------------------------------------------------------

const completeMatch = async (matchId, winner) => {
  await pool.query(
    `UPDATE matches
     SET status = 'completed',
         winner = $2,
         completed_at = NOW()
     WHERE id = $1
       AND status = 'live'`,
    [matchId, winner]
  );
};

export const ensureDemoMatch = async () => {
  const existing = await pool.query("SELECT * FROM matches WHERE external_id = 'demo' LIMIT 1");
  if (existing.rowCount) {
    const match = existing.rows[0];
    if (match.status === "completed" || match.status === "abandoned") {
      // Recycle the same public demo ID while clearing only demo-match data.
      await pool.query("DELETE FROM predictions WHERE match_id = $1", [match.id]);
      await pool.query("DELETE FROM chat_messages WHERE match_id = $1", [match.id]);
      await pool.query("DELETE FROM balls WHERE match_id = $1", [match.id]);
      await pool.query("DELETE FROM innings WHERE match_id = $1", [match.id]);
      await pool.query("UPDATE matches SET status='live', winner=NULL, completed_at=NULL, started_at=NOW() WHERE id=$1", [match.id]);
    }
    const innings = await pool.query("SELECT id FROM innings WHERE match_id=$1 AND innings_number=1", [match.id]);
    if (!innings.rowCount) await createInnings({ matchId: match.id, inningsNumber: 1, battingTeam: match.team_a });
    return (await pool.query("SELECT * FROM matches WHERE id=$1", [match.id])).rows[0];
  }
  const inserted = await pool.query(
    `INSERT INTO matches (external_id, team_a, team_b, venue, match_type, status, started_at)
     VALUES ('demo', 'India', 'Australia', 'Krikbuzz Arena', 'T20', 'live', NOW()) RETURNING *`
  );
  await createInnings({ matchId: inserted.rows[0].id, inningsNumber: 1, battingTeam: inserted.rows[0].team_a });
  console.log(`Simulator: created stable demo match ${inserted.rows[0].id} (public id: demo)`);
  return inserted.rows[0];
};

export const createSimulatedMatch = async () => ensureDemoMatch();

export const findActiveSimulatedMatch = async () => {
  const result = await pool.query(
    `SELECT * FROM matches WHERE external_id = 'demo' AND status IN ('upcoming', 'live') LIMIT 1`
  );
  return result.rows[0] || null;
};

// Ends the current innings: starts the chase, or finishes the match.
const closeInnings = async ({ match, innings, firstInnings, reason }) => {
  // Score the last over even if it was cut short (all out / chase won).
  try {
    await scoreCompletedOvers(innings.id, { forceComplete: true });
  } catch (error) {
    console.error("Prediction scoring failed:", error.message);
  }

  if (Number(innings.innings_number) === 1) {
    const chasingTeam =
      innings.batting_team === match.team_a ? match.team_b : match.team_a;

    const next = await createInnings({
      matchId: match.id,
      inningsNumber: 2,
      battingTeam: chasingTeam,
    });

    return { event: "innings_end", reason, nextInnings: next };
  }

  const result = matchResult(firstInnings, innings);
  await completeMatch(match.id, result.winner);

  return { event: "match_end", reason, result };
};

// ---------------------------------------------------------------
// Bowl one ball
// ---------------------------------------------------------------

export const advanceMatch = async (
  matchId,
  { rng = Math.random, maxOvers = 5 } = {}
) => {
  const matchResultRow = await pool.query(
    `SELECT id, team_a, team_b, status
     FROM matches
     WHERE id = $1`,
    [matchId]
  );

  const match = matchResultRow.rows[0];

  if (!match) fail("Match not found", 404);

  if (match.status === "completed" || match.status === "abandoned") {
    fail("Match is already finished", 409);
  }

  let inningsRows = (
    await pool.query(
      `SELECT *
       FROM innings
       WHERE match_id = $1
       ORDER BY innings_number`,
      [matchId]
    )
  ).rows;

  if (inningsRows.length === 0) {
    const first = await createInnings({
      matchId,
      inningsNumber: 1,
      battingTeam: match.team_a,
    });
    inningsRows = [first];
  }

  const current = inningsRows[inningsRows.length - 1];
  const firstInnings = inningsRows[0];

  if (Number(current.innings_number) > 2) {
    fail("The simulator supports two-innings matches only", 409);
  }

  const target =
    Number(current.innings_number) === 2
      ? Number(firstInnings.total_runs)
      : null;

  // Recovery: an earlier run ended the innings but stopped before the
  // innings change was saved. Finish that step without bowling.
  const pendingReason = inningsEndReason({
    innings: current,
    target,
    maxOvers,
  });

  if (pendingReason) {
    const closed = await closeInnings({
      match,
      innings: current,
      firstInnings,
      reason: pendingReason,
    });
    return { ball: null, innings: current, ...closed };
  }

  const battingOrder = battingOrderFor(current.batting_team);
  const fieldingTeam =
    current.batting_team === match.team_a ? match.team_b : match.team_a;

  const bowled = await getBalls(matchId, current.id);
  const state = replayInningsState(battingOrder, bowled);
  const overNumber = Math.floor(Number(current.legal_balls) / 6);

  const delivery = generateDelivery({
    rng,
    striker: state.striker,
    nonStriker: state.nonStriker,
    bowler: bowlerForOver(bowlersFor(fieldingTeam), overNumber),
  });

  const recorded = await recordBall({
    matchId,
    inningsId: current.id,
    ...delivery,
  });

  const reason = inningsEndReason({
    innings: recorded.innings,
    target,
    maxOvers,
  });

  if (!reason) {
    return { ball: recorded.ball, innings: recorded.innings, event: null };
  }

  const closed = await closeInnings({
    match,
    innings: recorded.innings,
    firstInnings,
    reason,
  });

  return { ball: recorded.ball, innings: recorded.innings, ...closed };
};

// ---------------------------------------------------------------
// The background loop
// ---------------------------------------------------------------

let runner = null;

const bowlNext = async (runnerState, config) => {
  let match = await findActiveSimulatedMatch();

  if (!match) {
    match = await createSimulatedMatch();
    console.log(
      `Simulator: new match ${match.id} (${match.team_a} vs ${match.team_b})`
    );
  }

  const outcome = await advanceMatch(match.id, {
    rng: runnerState.rng,
    maxOvers: config.maxOvers,
  });

  if (outcome.event === "innings_end") {
    console.log(
      `Simulator: match ${match.id} innings ${outcome.innings.innings_number} over (${outcome.reason})`
    );
  }

  if (outcome.event === "match_end") {
    console.log(
      `Simulator: match ${match.id} finished - ${outcome.result.summary}`
    );
    runnerState.pausedUntil = Date.now() + config.matchBreakMs;
  }
};

export const startSimulator = (overrides = {}) => {
  if (runner) return runner;

  const config = { ...readSimulatorConfig(), ...overrides };

  if (!config.enabled) {
    console.log("Simulator disabled (SIMULATOR_ENABLED=false)");
    return null;
  }

  const runnerState = {
    config,
    stopped: false,
    timer: null,
    inFlight: Promise.resolve(),
    isLeader: false,
    pausedUntil: 0,
    rng: config.rng || makeRng(),
    ticks: 0,
  };

  const tick = async () => {
    const startedAt = Date.now();

    try {
      const leader = await acquireOrRenewLeadership(
        config.lockKey,
        config.lockTtlMs
      );

      if (leader !== runnerState.isLeader) {
        console.log(
          leader
            ? "Simulator: this instance is now the leader"
            : "Simulator: this instance is no longer the leader"
        );
        runnerState.isLeader = leader;
      }

      if (leader && Date.now() >= runnerState.pausedUntil) {
        await bowlNext(runnerState, config);
        runnerState.ticks += 1;
      }
    } catch (error) {
      console.error("Simulator tick failed:", error.message);
    }

    if (runnerState.stopped) return;

    // Account for the time the tick itself took, so the average cadence
    // stays at the configured interval.
    const delay = Math.max(0, config.intervalMs - (Date.now() - startedAt));
    runnerState.timer = setTimeout(schedule, delay);
  };

  const schedule = () => {
    runnerState.inFlight = tick();
  };

  console.log(
    `Simulator started: one ball every ${config.intervalMs} ms, ${config.maxOvers} overs per innings`
  );

  runnerState.timer = setTimeout(schedule, 0);
  runner = runnerState;

  return runner;
};

export const stopSimulator = async () => {
  if (!runner) return;

  const current = runner;
  runner = null;

  current.stopped = true;
  clearTimeout(current.timer);

  try {
    await current.inFlight;
  } catch {
    // Already logged inside the tick.
  }

  await releaseLeadership(current.config.lockKey);
  console.log("Simulator stopped");
};

export const getSimulatorStatus = () => ({
  running: Boolean(runner),
  leader: runner ? runner.isLeader : false,
  ballsBowled: runner ? runner.ticks : 0,
  intervalMs: runner ? runner.config.intervalMs : null,
});
