import test from "node:test";
import assert from "node:assert/strict";

import {
  makeRng,
  generateDelivery,
  replayInningsState,
  bowlerForOver,
  inningsEndReason,
  matchResult,
} from "../src/simulator/engine.js";
import {
  TEAM_NAMES,
  rosterFor,
  bowlersFor,
  pickTeams,
} from "../src/simulator/teams.js";
import { readSimulatorConfig } from "../src/services/simulator.service.js";

const WICKETS = ["bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket"];
const EXTRAS = ["wide", "no_ball", "bye", "leg_bye"];

// Same rules as the admin "add ball" endpoint enforces.
const isAcceptedByBallEndpoint = (d) => {
  if (!d.batter || !d.bowler) return false;
  if (!Number.isInteger(d.batterRuns) || d.batterRuns < 0 || d.batterRuns > 6) return false;
  if (!Number.isInteger(d.extraRuns) || d.extraRuns < 0) return false;
  if (d.extraType !== null && !EXTRAS.includes(d.extraType)) return false;
  if (d.extraType === null && d.extraRuns !== 0) return false;
  if (["wide", "no_ball"].includes(d.extraType) && d.extraRuns < 1) return false;
  if (["bye", "leg_bye"].includes(d.extraType) && (d.extraRuns < 1 || d.batterRuns !== 0)) return false;
  if (d.extraType === "wide" && d.batterRuns !== 0) return false;
  if (d.isWicket) {
    if (!WICKETS.includes(d.wicketType) || !d.dismissedPlayer) return false;
    if (d.extraType === "no_ball") return false;
    if (d.extraType === "wide") return false;
  } else if (d.wicketType || d.dismissedPlayer) {
    return false;
  }
  return true;
};

const delivery = (seed) =>
  generateDelivery({
    rng: makeRng(seed),
    striker: "A",
    nonStriker: "B",
    bowler: "Z",
  });

test("every generated delivery is accepted by the ball endpoint rules", () => {
  const rng = makeRng(2026);
  for (let i = 0; i < 20000; i += 1) {
    const d = generateDelivery({ rng, striker: "A", nonStriker: "B", bowler: "Z" });
    assert.ok(isAcceptedByBallEndpoint(d), JSON.stringify(d));
  }
});

test("same seed gives the same deliveries, different seeds differ", () => {
  assert.deepEqual(delivery(7), delivery(7));
  const many = (seed) => {
    const rng = makeRng(seed);
    return Array.from({ length: 50 }, () =>
      generateDelivery({ rng, striker: "A", nonStriker: "B", bowler: "Z" })
    );
  };
  assert.notDeepEqual(many(1), many(2));
});

test("scoring rate is realistic and every over bucket is reachable", () => {
  const rng = makeRng(99);
  const buckets = { "0-5": 0, "6-10": 0, "11+": 0 };
  let overs = 0;
  let totalRuns = 0;

  for (let o = 0; o < 4000; o += 1) {
    let legal = 0;
    let runs = 0;
    while (legal < 6) {
      const d = generateDelivery({ rng, striker: "A", nonStriker: "B", bowler: "Z" });
      runs += d.batterRuns + d.extraRuns;
      if (d.extraType !== "wide" && d.extraType !== "no_ball") legal += 1;
    }
    overs += 1;
    totalRuns += runs;
    buckets[runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+"] += 1;
  }

  const perOver = totalRuns / overs;
  assert.ok(perOver > 6 && perOver < 13, `runs per over ${perOver}`);
  for (const [bucket, count] of Object.entries(buckets)) {
    assert.ok(count / overs > 0.05, `${bucket} too rare`);
  }
});

test("wickets can dismiss the non-striker only on a run out", () => {
  const rng = makeRng(5);
  let nonStrikerOuts = 0;
  for (let i = 0; i < 50000; i += 1) {
    const d = generateDelivery({ rng, striker: "A", nonStriker: "B", bowler: "Z" });
    if (d.isWicket && d.dismissedPlayer === "B") {
      assert.equal(d.wicketType, "run_out");
      nonStrikerOuts += 1;
    }
  }
  assert.ok(nonStrikerOuts > 0);
});

const order = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11"];
const ball = (extra = {}) => ({
  batter_runs: 0, extra_runs: 0, extra_type: null,
  legal_ball: true, is_wicket: false, dismissed_player: null,
  ...extra,
});

test("replay: opening pair, odd runs rotate strike, end of over rotates", () => {
  assert.deepEqual(
    replayInningsState(order, []),
    { striker: "P1", nonStriker: "P2", legalBalls: 0 }
  );

  const one = replayInningsState(order, [ball({ batter_runs: 1 })]);
  assert.equal(one.striker, "P2");

  const two = replayInningsState(order, [ball({ batter_runs: 2 }), ball({ batter_runs: 4 })]);
  assert.equal(two.striker, "P1");

  // six dots: strike changes at the end of the over
  const over = replayInningsState(order, Array.from({ length: 6 }, () => ball()));
  assert.equal(over.striker, "P2");
  assert.equal(over.legalBalls, 6);
});

test("replay: wides do not count, byes rotate, wickets bring the next batter", () => {
  const wide = replayInningsState(order, [
    ball({ extra_type: "wide", extra_runs: 1, legal_ball: false }),
  ]);
  assert.equal(wide.legalBalls, 0);
  assert.equal(wide.striker, "P1");

  const bye = replayInningsState(order, [
    ball({ extra_type: "bye", extra_runs: 1 }),
  ]);
  assert.equal(bye.striker, "P2");

  const out = replayInningsState(order, [
    ball({ is_wicket: true, dismissed_player: "P1" }),
  ]);
  assert.equal(out.striker, "P3");
  assert.equal(out.nonStriker, "P2");

  const runOutNonStriker = replayInningsState(order, [
    ball({ is_wicket: true, dismissed_player: "P2" }),
  ]);
  assert.equal(runOutNonStriker.striker, "P1");
  assert.equal(runOutNonStriker.nonStriker, "P3");
});

test("bowler changes each over and cycles through five bowlers", () => {
  const bowlers = bowlersFor(TEAM_NAMES[0]);
  assert.equal(bowlers.length, 5);
  assert.equal(new Set(bowlers).size, 5);
  assert.equal(bowlerForOver(bowlers, 0), bowlers[0]);
  assert.equal(bowlerForOver(bowlers, 4), bowlers[4]);
  assert.equal(bowlerForOver(bowlers, 5), bowlers[0]);
});

test("innings end reasons", () => {
  const innings = (o) => ({ total_runs: 0, wickets: 0, legal_balls: 0, ...o });

  assert.equal(inningsEndReason({ innings: innings({}), maxOvers: 5 }), null);
  assert.equal(inningsEndReason({ innings: innings({ wickets: 10 }), maxOvers: 5 }), "all_out");
  assert.equal(inningsEndReason({ innings: innings({ legal_balls: 30 }), maxOvers: 5 }), "overs_complete");
  assert.equal(inningsEndReason({ innings: innings({ legal_balls: 29 }), maxOvers: 5 }), null);

  // chase: equal to the target is not a win yet, one more run is
  assert.equal(inningsEndReason({ innings: innings({ total_runs: 50, legal_balls: 12 }), target: 50, maxOvers: 5 }), null);
  assert.equal(inningsEndReason({ innings: innings({ total_runs: 51, legal_balls: 12 }), target: 50, maxOvers: 5 }), "target_reached");
});

test("match result: chase won, defended, and tie", () => {
  const first = { batting_team: "A", total_runs: 60, wickets: 4 };

  assert.deepEqual(
    matchResult(first, { batting_team: "B", total_runs: 61, wickets: 6 }),
    { winner: "B", summary: "B won by 4 wickets" }
  );
  assert.deepEqual(
    matchResult(first, { batting_team: "B", total_runs: 55, wickets: 10 }),
    { winner: "A", summary: "A won by 5 runs" }
  );
  assert.deepEqual(
    matchResult(first, { batting_team: "B", total_runs: 60, wickets: 8 }),
    { winner: null, summary: "Match tied" }
  );
});

test("teams: 11 unique players each, valid pairs for new matches", () => {
  for (const team of TEAM_NAMES) {
    const roster = rosterFor(team);
    assert.equal(roster.length, 11);
    assert.equal(new Set(roster).size, 11);
  }

  for (let i = 0; i < 100; i += 1) {
    const [a, b] = pickTeams(i);
    assert.notEqual(a, b);
  }

  // unknown team names still work (seeded matches)
  assert.equal(rosterFor("India").length, 11);
});

test("simulator config clamps the interval to 500-3000 ms", () => {
  assert.equal(readSimulatorConfig({}).intervalMs, 2500);
  assert.equal(readSimulatorConfig({ SIM_BALL_INTERVAL_MS: "10000" }).intervalMs, 3000);
  assert.equal(readSimulatorConfig({ SIM_BALL_INTERVAL_MS: "50" }).intervalMs, 500);
  assert.equal(readSimulatorConfig({ SIM_BALL_INTERVAL_MS: "abc" }).intervalMs, 2500);
  assert.equal(readSimulatorConfig({ SIMULATOR_ENABLED: "false" }).enabled, false);
  assert.equal(readSimulatorConfig({ SIM_MAX_OVERS: "0" }).maxOvers, 1);
});
