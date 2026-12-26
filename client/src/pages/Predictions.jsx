import { useCallback, useEffect, useState } from "react";
import { Target, Lock, CheckCircle2, Clock3, Trophy } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import SectionHeading from "../components/SectionHeading";

export default function Predictions() {
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("");
  const [innings, setInnings] = useState(1);
  const [over, setOver] = useState(0);
  const [bucket, setBucket] = useState("");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [matchStateLoading, setMatchStateLoading] = useState(false);
  const [matchStateError, setMatchStateError] = useState("");

  const loadMyPredictions = useCallback(async (id) => {
    if (!id) { setHistory([]); return; }
    try {
      const response = await api.get(API.myPredictions(id));
      setHistory(response.data.predictions || []);
      setHistoryError("");
    } catch (error) {
      setHistoryError(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    api.get(API.matches).then((response) => {
      const list = Array.isArray(response.data) ? response.data : response.data.matches || [];
      setMatches(list);
      const selected = list.find((item) => item.status === "live");
      if (selected) setMatchId(String(selected.id));
      else if (list[0]) setMatchId(String(list[0].id));
    }).catch((error) => setMessage(getErrorMessage(error)));
  }, []);

  // Derive the next eligible innings/over from the live scorecard instead
  // of defaulting every user to innings 1, over 0.
  useEffect(() => {
    if (!matchId) return undefined;
    let active = true;
    setMatchStateLoading(true);
    setMatchStateError("");

    Promise.all([
      api.get(API.scorecard(matchId)),
      api.get(API.balls(matchId, 0)),
    ]).then(([scoreResponse, ballsResponse]) => {
      if (!active) return;
      const scoreData = scoreResponse.data.scorecard ?? scoreResponse.data;
      const inningsList = Array.isArray(scoreData) ? scoreData : [];
      const ballList = ballsResponse.data.balls || [];
      const current = inningsList[inningsList.length - 1];

      if (!current) {
        setMatchStateError("This match has no innings yet.");
        return;
      }

      const currentOver = Math.floor(Number(current.legal_balls || 0) / 6);
      const hasStarted = ballList.some(
        (ball) =>
          Number(ball.innings_id) === Number(current.id) &&
          Number(ball.over_number) === currentOver
      );

      setInnings(Number(current.innings_number));
      setOver(hasStarted ? currentOver + 1 : currentOver);
    }).catch((error) => {
      if (active) setMatchStateError(getErrorMessage(error));
    }).finally(() => {
      if (active) setMatchStateLoading(false);
    });

    return () => { active = false; };
  }, [matchId]);

  useEffect(() => {
    if (!matchId) return undefined;
    loadMyPredictions(matchId);
    const timer = window.setInterval(() => loadMyPredictions(matchId), 5000);
    return () => window.clearInterval(timer);
  }, [matchId, loadMyPredictions]);

  const submit = async () => {
    if (!matchId || !bucket || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await api.post(API.predictions(matchId), {
        innings: Number(innings),
        over: Number(over),
        bucket,
      });
      setMessage(`Prediction locked for innings ${innings}, over ${Number(over) + 1}. Good luck!`);
      setBucket("");
      await loadMyPredictions(matchId);
    } catch (error) {
      setMessage(getErrorMessage(error));
      // Refresh the derived over in case a delivery started between loading
      // the page and submitting the prediction.
      try {
        const [scoreResponse, ballsResponse] = await Promise.all([
          api.get(API.scorecard(matchId)),
          api.get(API.balls(matchId, 0)),
        ]);
        const scoreData = scoreResponse.data.scorecard ?? scoreResponse.data;
        const list = Array.isArray(scoreData) ? scoreData : [];
        const current = list[list.length - 1];
        if (current) {
          const currentOver = Math.floor(Number(current.legal_balls || 0) / 6);
          const started = (ballsResponse.data.balls || []).some(
            (ball) => Number(ball.innings_id) === Number(current.id) &&
              Number(ball.over_number) === currentOver
          );
          setInnings(Number(current.innings_number));
          setOver(started ? currentOver + 1 : currentOver);
        }
      } catch { /* retain the original submission error */ }
    } finally {
      setBusy(false);
    }
  };

  const selectedMatch = matches.find((item) => String(item.id) === String(matchId));
  const canPredict = selectedMatch?.status === "live" && !matchStateLoading && !matchStateError;

  return (
    <div className="page-stack">
      <SectionHeading
        eyebrow="TRUST YOUR CRICKET INSTINCT"
        title="Call the next over"
        description="Pick the runs you think are coming. Make every delivery count."
      />
      <div className="prediction-layout">
        <div className="panel prediction-panel">
          <div className="prediction-title">
            <span className="quick-icon lime"><Target /></span>
            <div><strong>Over prediction</strong><small>Choose one scoring range</small></div>
            <span className="lock-label"><Lock size={13} /> Locks at first ball</span>
          </div>

          <label>
            Match
            <select value={matchId} onChange={(event) => setMatchId(event.target.value)}>
              <option value="">Choose a match</option>
              {matches.map((match) => (
                <option key={match.id} value={match.id}>
                  {match.team_a} vs {match.team_b} ({match.status})
                </option>
              ))}
            </select>
          </label>

          <div className="form-two">
            <label>Innings<input type="number" min="1" max="4" value={innings} onChange={(event) => setInnings(event.target.value)} /></label>
            <label>Over number (0-based)<input type="number" min="0" value={over} onChange={(event) => setOver(event.target.value)} /></label>
          </div>

          {matchStateLoading && <p className="muted tiny">Checking the current innings and next available over…</p>}
          {matchStateError && <div className="notice notice-error">{matchStateError}</div>}
          {selectedMatch && selectedMatch.status !== "live" && (
            <div className="notice notice-error">Predictions are available only for a live match.</div>
          )}

          <div className="bucket-grid">
            {[{v:"0-5",t:"0–5",s:"Quiet over"},{v:"6-10",t:"6–10",s:"Steady scoring"},{v:"11+",t:"11+",s:"Big over"}].map((item) => (
              <button type="button" key={item.v} onClick={() => setBucket(item.v)} className={`bucket-card ${bucket === item.v ? "selected" : ""}`}>
                <strong>{item.t}</strong><span>{item.s}</span>
              </button>
            ))}
          </div>

          <button className="button button-primary full-width" disabled={!bucket || !matchId || busy || !canPredict} onClick={submit}>
            {busy ? "Submitting…" : "Lock my prediction"}
          </button>
          {message && <div className="notice">{message}</div>}
        </div>

        <aside className="panel points-panel">
          <span className="eyebrow accent">THE SCORING</span>
          <h3>Know the game.<br />Earn the glory.</h3>
          <div className="points-row"><strong>10</strong><span><b>Exact call</b><small>Hit the correct bucket</small></span></div>
          <div className="points-row"><strong>3</strong><span><b>Close enough</b><small>Adjacent bucket</small></span></div>
          <div className="points-row"><strong>0</strong><span><b>Not this time</b><small>Incorrect prediction</small></span></div>
          <p className="muted tiny"><CheckCircle2 size={14} /> Results are calculated after an over is complete.</p>
        </aside>
      </div>

      <section className="panel prediction-history">
        <div className="prediction-title">
          <span className="quick-icon purple"><Trophy /></span>
          <div><strong>Your prediction history</strong><small>Track your calls and points for this match</small></div>
        </div>
        {historyError && <div className="notice notice-error">{historyError}</div>}
        {!history.length ? (
          <div className="empty-state compact"><Clock3 size={20} /><span>Your submitted predictions will appear here.</span></div>
        ) : (
          <div className="prediction-history-list">
            {history.map((item) => (
              <article className="prediction-history-item" key={item.id}>
                <div>
                  <strong>Innings {item.innings_number} · Over {Number(item.over_number) + 1}</strong>
                  <small>Your call: {item.predicted_bucket}</small>
                  {item.result_status === "scored" && <small>Actual: {item.actual_bucket}</small>}
                </div>
                <div className="prediction-outcome">
                  {item.result_status !== "scored" ? (
                    <><span className="status-pill pending">Pending</span><small>Waiting for over to finish</small></>
                  ) : (
                    <><span className={`status-pill ${Number(item.points) === 10 ? "won" : Number(item.points) === 3 ? "close" : "lost"}`}>{Number(item.points) === 10 ? "Exact!" : Number(item.points) === 3 ? "Close" : "Incorrect"}</span><strong>{item.points} pts</strong></>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
