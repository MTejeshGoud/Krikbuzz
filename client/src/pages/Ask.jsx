import { useEffect, useState } from "react";
import { Bot, Send, Sparkles, UserRound } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import SectionHeading from "../components/SectionHeading";

const suggestions = ["Who is dominating this match?","What is the required run rate?","Summarise the last over.","What should the batting team focus on?"];
export default function Ask() {
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("");
  const [question, setQuestion] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { api.get(API.matches).then((r) => { const m = Array.isArray(r.data) ? r.data : r.data.matches || []; setMatches(m); if (m[0]) setMatchId(String(m[0].id)); }).catch(() => {}); }, []);
  const ask = async (q = question) => {
    if (!q.trim() || !matchId) return;
    setItems((old) => [...old, { role: "user", text: q }]); setQuestion(""); setBusy(true); setError("");
    try {
      const r = await api.post(API.ask(matchId), { question: q });
      setItems((old) => [...old, { role: "assistant", text: r.data.answer || r.data.response || r.data.message || "I couldn't find an answer for that question." }]);
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return <div className="page-stack"><SectionHeading eyebrow="YOUR CRICKET COMPANION" title="Ask Krikbuzz" description="Match context in. Clear cricket answers out."/><div className="ask-layout"><section className="panel ask-panel"><div className="ask-toolbar"><span><span className="bot-avatar"><Bot size={18}/></span><b>Krikbuzz AI</b><small>Match-aware assistant</small></span><select value={matchId} onChange={(e) => setMatchId(e.target.value)}>{matches.map((m) => <option key={m.id} value={m.id}>{m.team_a} vs {m.team_b}</option>)}</select></div><div className="ask-thread">{!items.length && <div className="ask-welcome"><span className="bot-avatar large"><Sparkles size={24}/></span><h3>Let's talk cricket.</h3><p>Ask about the match, momentum, numbers or what might happen next.</p><div className="suggestion-grid">{suggestions.map((s) => <button key={s} onClick={() => ask(s)}>{s} ↗</button>)}</div></div>}{items.map((item, i) => <div className={`ask-bubble ${item.role}`} key={i}>{item.role === "assistant" ? <Bot size={16}/> : <UserRound size={16}/>}<p>{item.text}</p></div>)}{busy && <div className="ask-bubble assistant"><Bot size={16}/><p className="typing">Thinking through the match…</p></div>}</div>{error && <div className="notice notice-error">{error}</div>}<form className="ask-compose" onSubmit={(e) => {e.preventDefault(); ask();}}><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask anything about this match…" /><button className="button button-primary" disabled={busy || !question.trim()}><Send size={16}/></button></form></section></div></div>;
}
