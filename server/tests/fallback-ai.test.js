import test from "node:test";
import assert from "node:assert/strict";
import { moderateMessage } from "../src/services/moderation.service.js";
import { answerMatchQuestion } from "../src/services/ask-match-ai.service.js";
import { generateCommentary } from "../src/services/commentary-ai.service.js";

test("AI services load and provide deterministic fallbacks without Gemini", async (t) => {
  const original = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  t.after(() => { if (original === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = original; });

  const approved = await moderateMessage("What a brilliant cover drive!");
  assert.equal(approved.approved, true);
  const rejected = await moderateMessage("I will kill you");
  assert.equal(rejected.approved, false);

  const answer = await answerMatchQuestion("What is the score?", {
    match: { team_a: "India", team_b: "Australia", status: "live" },
    current_innings: { batting_team: "India", total_runs: 42, wickets: 2, overs: "5.3", extras: 1, run_rate: 7.63 },
    recent_balls: [], top_scorers: [],
  });
  assert.match(answer, /42\/2/);

  const dominance = await answerMatchQuestion("Who is dominating this match?", {
    match: { team_a: "India", team_b: "Australia", status: "live" },
    innings: [
      { batting_team: "India", total_runs: 160, wickets: 6, run_rate: 8 },
      { batting_team: "Australia", total_runs: 90, wickets: 2, run_rate: 9 },
    ],
    current_innings: { batting_team: "Australia", total_runs: 90, wickets: 2, overs: "10.0", run_rate: 9 },
    recent_balls: [],
    top_scorers: [],
  });
  assert.match(dominance, /Australia|India/);
  assert.match(dominance, /71 runs are still needed|chasing 161/i);

  const commentary = await generateCommentary(
    { batter: "A Batter", bowler: "A Bowler", batter_runs: 6, extra_runs: 0, total_runs: 6, is_wicket: false },
    { total_runs: 42, wickets: 2 }
  );
  assert.match(commentary, /SIX/);
});
