import { useEffect, useState } from "react";
import { Crown, Medal, Trophy } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import SectionHeading from "../components/SectionHeading";

export default function Leaderboard() {
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get(API.matches).then((response) => { const list = Array.isArray(response.data) ? response.data : response.data.matches || []; setMatches(list); if (list[0]) setMatchId(String(list.find((item) => item.status === "live")?.id || list[0].id)); }).catch((e) => setError(getErrorMessage(e))); }, []);
  useEffect(() => { if (!matchId) return; setLoading(true); api.get(API.leaderboard(matchId)).then((response) => setRows(response.data.leaderboard || [])).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false)); }, [matchId]);
  return <div className="page-stack"><SectionHeading eyebrow="THE HALL OF FAME" title="Leaderboard" description="The sharpest cricket minds are making their mark."/><div className="filter-row"><label className="leaderboard-match-label">Match<select value={matchId} onChange={(e) => setMatchId(e.target.value)}>{matches.map((m) => <option key={m.id} value={m.id}>{m.team_a} vs {m.team_b}</option>)}</select></label></div><div className="panel leaderboard-panel"><div className="leaderboard-head"><span>RANK / FAN</span><span>POINTS</span></div>{loading ? <div className="empty-state">Loading rankings…</div> : error ? <div className="notice notice-error">{error}</div> : rows.length ? rows.map((r, i) => <div className="leader-row" key={r.userId || i}><span className={`rank-number ${i < 3 ? "top-rank" : ""}`}>{i === 0 ? <Crown size={17}/> : i === 1 ? <Medal size={17}/> : i === 2 ? <Trophy size={17}/> : String(i+1).padStart(2,"0")}</span><span className="leader-avatar">{(r.username || "F").slice(0,1).toUpperCase()}</span><span className="leader-name"><b>{r.username || "Cricket fan"}</b><small>{r.exactPredictions || 0} exact · {r.adjacentPredictions || 0} close</small></span><strong className="leader-points">{r.totalPoints ?? 0}<small> pts</small></strong></div>) : <div className="empty-state">No scored predictions for this match yet.</div>}</div></div>;
}
