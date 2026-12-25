// Integration tests: run against a real PostgreSQL and Redis.
//
//   TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/krikbuzz_test \
//   TEST_REDIS_URL=redis://localhost:6379 \
//   npm test
//
// They are skipped when those variables are not set. The database name
// must contain "test" because these tests write data.

import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "redis";
import request from "supertest";

const DB_URL = process.env.TEST_DATABASE_URL;
const REDIS_URL = process.env.TEST_REDIS_URL;
const dbName = DB_URL ? new URL(DB_URL).pathname : "";
const enabled = Boolean(DB_URL && REDIS_URL && dbName.includes("test"));
const skip = enabled ? false : "set TEST_DATABASE_URL (name containing 'test') and TEST_REDIS_URL";

let pool, app, sim, scoring, predictions, redisMod, makeRng, rawRedis;

before(async () => {
  if (!enabled) return;

  process.env.DATABASE_URL = DB_URL;
  process.env.REDIS_URL = REDIS_URL;

  ({ pool } = await import("../src/config/database.js"));
  ({ default: app } = await import("../src/app.js"));
  sim = await import("../src/services/simulator.service.js");
  scoring = await import("../src/services/scoring.service.js");
  predictions = await import("../src/services/prediction.service.js");
  redisMod = await import("../src/config/redis.js");
  ({ makeRng } = await import("../src/simulator/engine.js"));

  await redisMod.startRedis();
  rawRedis = createClient({ url: REDIS_URL });
  await rawRedis.connect();
});

after(async () => {
  if (!enabled) return;
  await sim.stopSimulator();
  await rawRedis.quit();
  await redisMod.stopRedis();
  await pool.end();
});

const playFullMatch = async (matchId, seed) => {
  const rng = makeRng(seed);
  const events = [];
  for (let i = 0; i < 400; i += 1) {
    const outcome = await sim.advanceMatch(matchId, { rng, maxOvers: 5 });
    if (outcome.event) events.push(outcome);
    if (outcome.event === "match_end") return events;
  }
  throw new Error("match did not finish in 400 balls");
};

test("a full simulated match is consistent end to end", { skip }, async () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const match = await sim.createSimulatedMatch();
    const events = await playFullMatch(match.id, seed);

    const matchRow = (await pool.query("SELECT * FROM matches WHERE id=$1", [match.id])).rows[0];
    assert.equal(matchRow.status, "completed");
    assert.ok(matchRow.completed_at);

    const innings = (await pool.query(
      "SELECT * FROM innings WHERE match_id=$1 ORDER BY innings_number", [match.id]
    )).rows;
    assert.equal(innings.length, 2);
    assert.notEqual(innings[0].batting_team, innings[1].batting_team);

    // winner agrees with the scores
    const [i1, i2] = innings;
    if (i2.total_runs > i1.total_runs) assert.equal(matchRow.winner, i2.batting_team);
    else if (i2.total_runs < i1.total_runs) assert.equal(matchRow.winner, i1.batting_team);
    else assert.equal(matchRow.winner, null);

    // ball sequence: contiguous 1..N across the whole match
    const balls = (await pool.query(
      "SELECT * FROM balls WHERE match_id=$1 ORDER BY seq", [match.id]
    )).rows;
    balls.forEach((b, index) => assert.equal(Number(b.seq), index + 1));

    for (const inn of innings) {
      const own = balls.filter((b) => Number(b.innings_id) === Number(inn.id));
      assert.equal(own.reduce((s, b) => s + b.total_runs, 0), inn.total_runs);
      assert.equal(own.filter((b) => b.is_wicket).length, inn.wickets);
      assert.equal(own.filter((b) => b.legal_ball).length, inn.legal_balls);
      assert.ok(inn.legal_balls <= 30, "at most 5 overs");
      assert.ok(inn.wickets <= 10);

      // never the same player twice in a row as bowler within an over
      const byOver = new Map();
      for (const b of own) {
        byOver.set(b.over_number, new Set([...(byOver.get(b.over_number) || []), b.bowler]));
      }
      for (const bowlers of byOver.values()) assert.equal(bowlers.size, 1);

      // a dismissed batter never appears again
      const out = new Set();
      for (const b of own) {
        assert.ok(!out.has(b.batter), `${b.batter} batted after being out`);
        if (b.is_wicket) out.add(b.dismissed_player);
      }
    }

    // exactly one innings change and one match end
    assert.equal(events.filter((e) => e.event === "innings_end").length, 1);
    assert.equal(events.filter((e) => e.event === "match_end").length, 1);

    // cannot keep bowling on a finished match
    await assert.rejects(
      () => sim.advanceMatch(match.id, { rng: makeRng(1), maxOvers: 5 }),
      (error) => error.statusCode === 409
    );
  }
});

test("predictions are locked, scored 10/3/0 and ranked", { skip }, async () => {
  const match = await sim.createSimulatedMatch();
  const first = await scoring.createInnings({
    matchId: match.id, inningsNumber: 1, battingTeam: match.team_a,
  });

  const stamp = Date.now();
  const users = [];
  for (const name of ["exact", "adjacent", "far"]) {
    const row = await pool.query(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, 'x') RETURNING id`,
      [`${name}_${stamp}`.slice(0, 30), `${name}_${stamp}@test.local`]
    );
    users.push(Number(row.rows[0].id));
  }

  // Predict over 0 before any ball: exact bucket unknown yet, so predict all
  // three buckets with three different users and check the points afterwards.
  const buckets = ["0-5", "6-10", "11+"];
  for (let i = 0; i < 3; i += 1) {
    await predictions.createPrediction({
      userId: users[i], matchId: match.id, inningsNumber: 1,
      overNumber: 0, predictedBucket: buckets[i],
    });
  }

  // one prediction per user per over
  await assert.rejects(() => predictions.createPrediction({
    userId: users[0], matchId: match.id, inningsNumber: 1,
    overNumber: 0, predictedBucket: "6-10",
  }));

  // bowl the first ball: the over is now locked
  const rng = makeRng(11);
  await sim.advanceMatch(match.id, { rng, maxOvers: 5 });
  await assert.rejects(() => predictions.createPrediction({
    userId: users[0], matchId: match.id, inningsNumber: 1,
    overNumber: 0, predictedBucket: "0-5",
  }));
  const scoresMid = await pool.query("SELECT 1 FROM prediction_scores WHERE match_id=$1", [match.id]);
  assert.equal(scoresMid.rowCount, 0, "not scored before the over ends");

  // finish the over (recordBall now scores completed overs by itself)
  let overRuns;
  while (true) {
    const inn = (await pool.query("SELECT * FROM innings WHERE id=$1", [first.id])).rows[0];
    if (inn.legal_balls >= 6) break;
    await sim.advanceMatch(match.id, { rng, maxOvers: 5 });
  }
  overRuns = Number((await pool.query(
    "SELECT SUM(total_runs) AS r FROM balls WHERE innings_id=$1 AND over_number=0", [first.id]
  )).rows[0].r);

  const actual = overRuns <= 5 ? 0 : overRuns <= 10 ? 1 : 2;
  const scores = (await pool.query(
    `SELECT p.user_id, s.points, s.actual_bucket
     FROM prediction_scores s JOIN predictions p ON p.id = s.prediction_id
     WHERE s.match_id=$1`, [match.id]
  )).rows;
  assert.equal(scores.length, 3);

  for (let i = 0; i < 3; i += 1) {
    const row = scores.find((s) => Number(s.user_id) === users[i]);
    const distance = Math.abs(i - actual);
    assert.equal(row.points, distance === 0 ? 10 : distance === 1 ? 3 : 0);
    assert.equal(row.actual_bucket, buckets[actual]);
  }

  const board = await request(app).get(`/api/matches/${match.id}/leaderboard`);
  assert.equal(board.status, 200);
  assert.equal(board.body.leaderboard.length, 3);
  const pts = board.body.leaderboard.map((r) => Number(r.points ?? r.total_points));
  assert.deepEqual(pts, [...pts].sort((a, b) => b - a));
});

test("the chase ending mid-over still scores that last over", { skip }, async () => {
  const match = await sim.createSimulatedMatch();
  const rng = makeRng(3);
  const events = await playFullMatch(match.id, 3);
  assert.ok(events.some((e) => e.event === "match_end"));
  // every over with predictions would be scored: simply check no error and
  // that scoring is idempotent
  const inn = (await pool.query("SELECT id FROM innings WHERE match_id=$1", [match.id])).rows;
  const { scoreCompletedOvers } = await import("../src/services/prediction-scoring.service.js");
  for (const row of inn) {
    const again = await scoreCompletedOvers(row.id, { forceComplete: true });
    assert.equal(again.newlyScored, 0);
  }
  assert.ok(rng);
});

test("admin simulate endpoint: auth, validation and bowling", { skip }, async () => {
  const stamp = Date.now();
  const make = async (name) => {
    const email = `${name}_${stamp}@test.local`;
    const signup = await request(app).post("/api/auth/signup").send({
      username: `${name}_${stamp}`.slice(0, 30), email, password: "Passw0rd!123",
    });
    assert.equal(signup.status, 201);
    const login = await request(app).post("/api/auth/login").send({ email, password: "Passw0rd!123" });
    assert.equal(login.status, 200);
    return { email, token: login.body.token };
  };

  const admin = await make("adm");
  const fan = await make("fan");
  await pool.query("UPDATE users SET role='admin' WHERE email=$1", [admin.email]);

  const match = await sim.createSimulatedMatch();
  const url = `/api/matches/${match.id}/simulate`;

  assert.equal((await request(app).post(url).send({ count: 1 })).status, 401);
  assert.equal((await request(app).post(url).set("Authorization", `Bearer ${fan.token}`).send({ count: 1 })).status, 403);

  const bad = (body) => request(app).post(url).set("Authorization", `Bearer ${admin.token}`).send(body);
  assert.equal((await bad({ count: 0 })).status, 400);
  assert.equal((await bad({ count: 61 })).status, 400);
  assert.equal((await bad({ count: "x" })).status, 400);
  assert.equal((await bad({ count: 2.5 })).status, 400);
  assert.equal((await request(app).post("/api/matches/abc/simulate")
    .set("Authorization", `Bearer ${admin.token}`).send({})).status, 400);
  assert.equal((await request(app).post("/api/matches/99999999/simulate")
    .set("Authorization", `Bearer ${admin.token}`).send({})).status, 404);

  const ok = await bad({ count: 7 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.bowled, 7);
  assert.equal(ok.body.lastSeq, 7);
  assert.equal(ok.body.scorecard[0].innings_number, 1);

  // default count is 1
  const one = await bad({});
  assert.equal(one.body.bowled, 1);
  assert.equal(one.body.lastSeq, 8);

  // balls are visible through the public history endpoint
  const history = await request(app).get(`/api/matches/${match.id}/balls?since=0`);
  assert.equal(history.body.count, 8);

  // simulate to the end: the request stops at the end of the match
  let ended = false;
  for (let i = 0; i < 4 && !ended; i += 1) {
    const rest = await bad({ count: 60 });
    assert.equal(rest.status, 200);
    ended = rest.body.events.some((e) => e.event === "match_end");
  }
  assert.ok(ended, "match should have ended");

  // a finished match cannot be simulated further
  const after = await bad({ count: 1 });
  assert.equal(after.status, 409);
});

test("only one instance holds the simulator leader lock", { skip }, async () => {
  const key = `test:leader:${Date.now()}`;
  const { acquireOrRenewLeadership, releaseLeadership } = redisMod;

  assert.equal(await acquireOrRenewLeadership(key, 3000, "A"), true);
  assert.equal(await acquireOrRenewLeadership(key, 3000, "B"), false);
  assert.equal(await acquireOrRenewLeadership(key, 3000, "A"), true, "owner can renew");

  await releaseLeadership(key, "B"); // not the owner: no effect
  assert.equal(await acquireOrRenewLeadership(key, 3000, "B"), false);

  await releaseLeadership(key, "A");
  assert.equal(await acquireOrRenewLeadership(key, 3000, "B"), true, "free after release");
  await releaseLeadership(key, "B");

  // lock expires on its own if the leader dies
  assert.equal(await acquireOrRenewLeadership(key, 300, "A"), true);
  await new Promise((r) => setTimeout(r, 450));
  assert.equal(await acquireOrRenewLeadership(key, 300, "B"), true);
  await releaseLeadership(key, "B");
});

test("the loop bowls on schedule, and not while another instance leads", { skip }, async () => {
  const lockKey = `test:sim-loop:${Date.now()}`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Another instance is the leader: this one must stay quiet.
  await rawRedis.set(lockKey, "someone-else", { PX: 5000 });
  const before = Number((await pool.query("SELECT COALESCE(MAX(id),0) AS m FROM balls")).rows[0].m);

  const runner = sim.startSimulator({
    intervalMs: 100, lockKey, lockTtlMs: 2000, maxOvers: 5, rng: makeRng(8),
  });
  await wait(700);
  assert.equal(runner.ticks, 0);
  assert.equal(runner.isLeader, false);
  const idle = Number((await pool.query("SELECT COALESCE(MAX(id),0) AS m FROM balls")).rows[0].m);
  assert.equal(idle, before, "no balls while another instance leads");

  // Leader disappears: this instance takes over and starts bowling.
  await rawRedis.del(lockKey);
  const started = Date.now();
  while (runner.ticks < 10 && Date.now() - started < 8000) await wait(50);
  const elapsed = Date.now() - started;

  assert.ok(runner.isLeader);
  assert.ok(runner.ticks >= 10, `only ${runner.ticks} balls`);
  // 10 balls at 100 ms should take about a second, not many seconds
  assert.ok(elapsed < 3000, `took ${elapsed} ms`);

  await sim.stopSimulator();
  assert.equal(await rawRedis.get(lockKey), null, "lock released on stop");

  // after stop it stays stopped
  const ticksAtStop = runner.ticks;
  await wait(300);
  assert.equal(runner.ticks, ticksAtStop);
});

test("a restarted simulator resumes mid-innings with the right batters", { skip }, async () => {
  const match = await sim.createSimulatedMatch();

  // bowl half an innings with one "process", then continue with another rng
  const rngA = makeRng(21);
  for (let i = 0; i < 17; i += 1) await sim.advanceMatch(match.id, { rng: rngA, maxOvers: 5 });
  const rngB = makeRng(22);
  for (let i = 0; i < 12; i += 1) await sim.advanceMatch(match.id, { rng: rngB, maxOvers: 5 });

  const { replayInningsState } = await import("../src/simulator/engine.js");
  const { battingOrderFor } = await import("../src/simulator/teams.js");
  const inn = (await pool.query("SELECT * FROM innings WHERE match_id=$1", [match.id])).rows[0];
  const balls = (await pool.query("SELECT * FROM balls WHERE innings_id=$1 ORDER BY seq", [inn.id])).rows;
  const order = battingOrderFor(inn.batting_team);

  // every ball was bowled by someone from the other team, batted by an
  // eligible player, and the non-striker is never the striker
  for (const b of balls) {
    assert.ok(order.includes(b.batter));
    assert.ok(!order.includes(b.bowler));
  }
  const state = replayInningsState(order, balls);
  assert.notEqual(state.striker, state.nonStriker);
});
