// Pure cricket simulation logic: no database, no network, no timers.
// Everything here is deterministic when given a seeded random source,
// which is what makes it easy to test.

// Small, fast, seedable PRNG (mulberry32).
export const makeRng = (seed = Date.now()) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const weighted = (rng, table) => {
  const total = table.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * total;
  for (const [value, weight] of table) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return table[table.length - 1][0];
};

const RUN_WEIGHTS = [[0, 40], [1, 30], [2, 8], [3, 1], [4, 12], [6, 9]];
const NO_BALL_BAT_WEIGHTS = [[0, 40], [1, 30], [2, 8], [4, 14], [6, 8]];
const WICKET_WEIGHTS = [
  ["bowled", 30],
  ["caught", 38],
  ["lbw", 12],
  ["run_out", 12],
  ["stumped", 5],
  ["hit_wicket", 3],
];

// Probabilities of each kind of delivery (cumulative thresholds).
const P_WIDE = 0.04;
const P_NO_BALL = 0.02;
const P_BYE = 0.01;
const P_LEG_BYE = 0.01;
const P_WICKET = 0.055;

// Generates one delivery in the exact shape that recordBall() accepts.
export const generateDelivery = ({ rng, striker, nonStriker, bowler }) => {
  const base = {
    batter: striker,
    bowler,
    batterRuns: 0,
    extraRuns: 0,
    extraType: null,
    isWicket: false,
    wicketType: null,
    dismissedPlayer: null,
  };

  const roll = rng();
  let threshold = P_WIDE;

  if (roll < threshold) {
    return { ...base, extraType: "wide", extraRuns: 1 };
  }

  threshold += P_NO_BALL;
  if (roll < threshold) {
    return {
      ...base,
      extraType: "no_ball",
      extraRuns: 1,
      batterRuns: weighted(rng, NO_BALL_BAT_WEIGHTS),
    };
  }

  threshold += P_BYE;
  if (roll < threshold) {
    return { ...base, extraType: "bye", extraRuns: 1 };
  }

  threshold += P_LEG_BYE;
  if (roll < threshold) {
    return { ...base, extraType: "leg_bye", extraRuns: 1 };
  }

  threshold += P_WICKET;
  if (roll < threshold) {
    const wicketType = weighted(rng, WICKET_WEIGHTS);
    const nonStrikerOut = wicketType === "run_out" && rng() < 0.5;

    return {
      ...base,
      isWicket: true,
      wicketType,
      dismissedPlayer: nonStrikerOut ? nonStriker : striker,
    };
  }

  return { ...base, batterRuns: weighted(rng, RUN_WEIGHTS) };
};

// Rebuilds who is on strike from the balls already bowled in an innings.
// This lets the simulator resume correctly after a restart, because the
// database is the only source of truth.
//
// `balls` must be ordered by seq and use the database column names.
export const replayInningsState = (battingOrder, balls) => {
  let striker = 0;
  let nonStriker = 1;
  let nextBatter = 2;
  let legalBalls = 0;

  const swap = () => {
    [striker, nonStriker] = [nonStriker, striker];
  };

  for (const ball of balls) {
    if (ball.is_wicket) {
      const outIndex = battingOrder.indexOf(ball.dismissed_player);
      const replacement = nextBatter++;

      if (outIndex === nonStriker) {
        nonStriker = replacement;
      } else {
        striker = replacement;
      }
    } else {
      const ran =
        Number(ball.batter_runs) +
        (ball.extra_type === "bye" || ball.extra_type === "leg_bye"
          ? Number(ball.extra_runs)
          : 0);

      if (ran % 2 === 1) swap();
    }

    if (ball.legal_ball) {
      legalBalls += 1;
      if (legalBalls % 6 === 0) swap();
    }
  }

  return {
    striker: battingOrder[striker],
    nonStriker: battingOrder[nonStriker],
    legalBalls,
  };
};

// The bowler changes every over and cycles through the five bowlers.
export const bowlerForOver = (bowlers, overNumber) =>
  bowlers[overNumber % bowlers.length];

// Decides whether an innings is finished.
//   innings    - row with total_runs, wickets, legal_balls
//   target     - first innings total when this is the chase, else null
export const inningsEndReason = ({ innings, target = null, maxOvers }) => {
  if (Number(innings.wickets) >= 10) return "all_out";
  if (target !== null && Number(innings.total_runs) > target) return "target_reached";
  if (Number(innings.legal_balls) >= maxOvers * 6) return "overs_complete";
  return null;
};

// Result of a finished match from both innings rows.
export const matchResult = (first, second) => {
  const firstRuns = Number(first.total_runs);
  const secondRuns = Number(second.total_runs);

  if (secondRuns > firstRuns) {
    return {
      winner: second.batting_team,
      summary: `${second.batting_team} won by ${10 - Number(second.wickets)} wickets`,
    };
  }

  if (secondRuns < firstRuns) {
    return {
      winner: first.batting_team,
      summary: `${first.batting_team} won by ${firstRuns - secondRuns} runs`,
    };
  }

  return { winner: null, summary: "Match tied" };
};
