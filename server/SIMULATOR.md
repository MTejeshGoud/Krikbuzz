# Ball simulator

Keeps the app "live" without anyone entering balls by hand.

## What it does
- Bowls **one ball every 2.5 s** (`SIM_BALL_INTERVAL_MS`, clamped to 500-3000 ms so a ball always arrives at least every 3 s).
- Plays **5-over, two-innings matches** forever: when a match finishes, the next one starts with two fictional teams.
- Uses the same code path as the admin "add ball" endpoint (`recordBall`), so every ball is stored in PostgreSQL, gets a match-wide `seq`, is broadcast over WebSocket and Redis, and triggers AI commentary.
- Deliveries: dots, 1/2/3/4/6, wides, no-balls, byes, leg-byes, and wickets (bowled, caught, lbw, run out, stumped, hit wicket). Wides and no-balls do not count as legal balls. Strike rotates on odd runs and at the end of each over; each over has a new bowler.
- An innings ends on 10 wickets, the over limit, or when the chase passes the target. Then the chase starts, or the match is completed with a winner (null on a tie).
- Prediction scoring: each over is scored as soon as it completes (10 exact / 3 adjacent / 0), including a last over cut short by an all-out or a won chase.

## Running several instances
Every instance starts the loop, but only the holder of the Redis key `krikbuzz:simulator:leader` bowls. The lock is renewed every tick and expires after 5 s, so if the leader crashes another instance takes over (about 5 s after a crash, about 1 s after a normal shutdown). The unique `(match_id, seq)` constraint and the row lock in `recordBall` are a second safety net.

The loop keeps no state in memory: after a restart it reads the match, innings and balls from the database and carries on, including who is on strike.

## Admin endpoint
`POST /api/matches/:matchId/simulate` (admin token required)

```json
{ "count": 12 }
```
`count` is a whole number 1-60 (default 1). It bowls that many balls right now on that match (starting the first innings if needed), stops at the end of the match, and returns `bowled`, `lastSeq`, `events` (innings_end / match_end) and the scorecard. Errors: 401 no token, 403 not admin, 400 bad input, 404 unknown match, 409 match already finished.

## Configuration (`server/.env`)
| Variable | Default | Meaning |
|---|---|---|
| `SIMULATOR_ENABLED` | `true` | Set `false` to turn the loop off (the admin endpoint still works) |
| `SIM_BALL_INTERVAL_MS` | `2500` | Time between balls, 500-3000 |
| `SIM_MAX_OVERS` | `5` | Overs per innings |
| `SIM_MATCH_BREAK_MS` | `0` | Pause after a match ends before the next starts |

## Predictions and the over window
A prediction for an over is accepted only until its first ball is bowled (existing rule in `prediction.service.js`). With a ball every 2.5 s and no break, a fan has about 2.5 s to predict the next over. If you want a longer window, add a pause between overs in the loop or relax that rule; the simulator itself does not need to change.

## Tests
```bash
npm test                       # 17 unit tests, no services needed
TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/krikbuzz_test \
TEST_REDIS_URL=redis://localhost:6379 npm test     # + 7 integration tests
```
The database name must contain `test`: the integration tests write data (full matches, users, predictions). Apply `src/migrations/*.sql` to that database first.

## Related fixes made together with the simulator
- `scoring.service.js`: a block that scores predictions was pasted into `createInnings` and referenced a variable that does not exist there (it only logged "response is not defined"), so predictions were **never scored**. It now runs after each recorded ball.
- `prediction-scoring.service.js`: `scoreCompletedOvers(inningsId, { forceComplete })` so the final partial over of an innings is scored.
- `tests/setup-env.js`: tests no longer need a real `.env`.
