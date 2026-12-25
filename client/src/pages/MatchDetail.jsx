import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Radio, Wifi, WifiOff } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import { useLiveMatch } from "../hooks/useLiveMatch";
import SectionHeading from "../components/SectionHeading";

const val = (obj, ...keys) => keys.map((k) => obj?.[k]).find((v) => v !== undefined && v !== null);
export default function MatchDetail() {
  const { id } = useParams();
  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [error, setError] = useState("");
  const { balls, connected, lastSeq, liveError } = useLiveMatch(id);
  useEffect(() => {
    api.get(API.match(id)).then((r) => setMatch(r.data.match || r.data)).catch((e) => setError(getErrorMessage(e)));
    api.get(API.scorecard(id)).then((r) => setScorecard(r.data.scorecard || r.data)).catch(() => {});
  }, [id]);
  const a = match?.team_a || "Team A", b = match?.team_b || "Team B";
  return <div className="page-stack"><Link to="/matches" className="back-link"><ArrowLeft size={16}/> Back to matches</Link>{error && <div className="notice notice-error">{error}</div>}
    <section className="score-hero"><div className="score-top"><span className="eyebrow">{match?.match_type || "MATCH CENTRE"} · {match?.venue || "Krikbuzz Live"}</span><span className={connected ? "connection good" : "connection"}>{connected ? <Wifi size={14}/> : <WifiOff size={14}/>} {connected ? "Live connected" : "Connecting"}</span></div><div className="score-teams"><div><span className="score-avatar">{a.slice(0,2).toUpperCase()}</span><strong>{a}</strong><b>{val(match, "team_a_score","score_a") || "—"}</b></div><span className="versus">VS</span><div><span className="score-avatar">{b.slice(0,2).toUpperCase()}</span><strong>{b}</strong><b>{val(match, "team_b_score","score_b") || "—"}</b></div></div><div className="score-bottom"><span>{match?.result || (match?.status === "live" ? "The action is underway" : match?.status || "Loading match…")}</span><span>Last ball sequence: {lastSeq}</span></div></section>
    <div className="two-column"><section className="panel"><SectionHeading eyebrow="BALL BY BALL" title="The over-by-over story" description="Live deliveries appear here as they arrive."/><div className="ball-feed">{balls.length ? balls.map((ball, i) => <div className="ball-item" key={ball.seq || i}><span className={`ball-badge ${ball.is_wicket ? "wicket" : ""}`}>{ball.is_wicket ? "W" : (ball.total_runs ?? ball.batter_runs ?? 0)}</span><div><strong>{ball.over_number !== undefined ? `${ball.over_number}.${ball.delivery_number ?? ""}` : `Ball ${ball.seq}`}</strong><p>{ball.commentary || `${ball.batter || "Batter"} scored ${ball.total_runs ?? 0} run(s)${ball.is_wicket ? " · WICKET" : ""}`}</p></div></div>) : <div className="empty-state compact"><Radio size={20}/><span>Waiting for ball updates…</span></div>}</div>{liveError && <p className="muted tiny">{liveError}</p>}</section><section className="panel"><SectionHeading eyebrow="SCORECARD" title="Match numbers"/>{scorecard ? <pre className="data-preview">{JSON.stringify(scorecard, null, 2)}</pre> : <div className="empty-state compact"><span>Scorecard details will appear when available.</span></div>}<Link to="/predictions" className="button button-primary full-width">Predict the next over</Link></section></div>
  </div>;
}
