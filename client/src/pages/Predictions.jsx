import { useEffect, useState } from "react";
import { Target, Lock, CheckCircle2 } from "lucide-react";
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
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(API.matches).then((r) => { const m = Array.isArray(r.data) ? r.data : r.data.matches || []; setMatches(m.filter((x) => x.status === "live")); if (m.length) setMatchId(String((m.find((x) => x.status === "live") || m[0]).id)); }).catch(() => {}); }, []);
  const submit = async () => {
    if (!matchId || !bucket) return;
    setBusy(true); setMessage("");
    try {
      await api.post(API.predictions, { match_id: Number(matchId), innings_number: Number(innings), over_number: Number(over), predicted_bucket: bucket });
      setMessage("Your prediction is locked in. Good luck!");
      setBucket("");
    } catch (e) { setMessage(getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return <div className="page-stack"><SectionHeading eyebrow="TRUST YOUR CRICKET INSTINCT" title="Call the next over" description="Pick the runs you think are coming. Make every delivery count."/><div className="prediction-layout"><div className="panel prediction-panel"><div className="prediction-title"><span className="quick-icon lime"><Target/></span><div><strong>Over prediction</strong><small>Choose one scoring range</small></div><span className="lock-label"><Lock size={13}/> Locks at first ball</span></div><label>Match<select value={matchId} onChange={(e) => setMatchId(e.target.value)}><option value="">Choose a match</option>{matches.map((m) => <option key={m.id} value={m.id}>{m.team_a} vs {m.team_b}</option>)}</select></label><div className="form-two"><label>Innings<input type="number" min="1" max="4" value={innings} onChange={(e) => setInnings(e.target.value)}/></label><label>Over number<input type="number" min="0" value={over} onChange={(e) => setOver(e.target.value)}/></label></div><div className="bucket-grid">{[{v:"0-5",t:"0–5",s:"Quiet over"},{v:"6-10",t:"6–10",s:"Steady scoring"},{v:"11+",t:"11+",s:"Big over"}].map((x) => <button key={x.v} onClick={() => setBucket(x.v)} className={`bucket-card ${bucket === x.v ? "selected" : ""}`}><strong>{x.t}</strong><span>{x.s}</span></button>)}</div><button className="button button-primary full-width" disabled={!bucket || !matchId || busy} onClick={submit}>{busy ? "Submitting…" : "Lock my prediction"}</button>{message && <div className="notice">{message}</div>}</div><aside className="panel points-panel"><span className="eyebrow accent">THE SCORING</span><h3>Know the game.<br/>Earn the glory.</h3><div className="points-row"><strong>10</strong><span><b>Exact call</b><small>Hit the correct bucket</small></span></div><div className="points-row"><strong>3</strong><span><b>Close enough</b><small>Adjacent bucket</small></span></div><div className="points-row"><strong>0</strong><span><b>Not this time</b><small>Incorrect prediction</small></span></div><p className="muted tiny"><CheckCircle2 size={14}/> Predictions are accepted only before the over starts.</p></aside></div></div>;
}
