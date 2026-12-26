import { useEffect, useState } from "react";
import { MessageCircle, Send, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api";
import { API } from "../config";
import { useApp } from "../context/AppContext";
import SectionHeading from "../components/SectionHeading";
import { useLiveMatch } from "../hooks/useLiveMatch";

export default function Community() {
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useApp();
  const navigate = useNavigate();
  const live = useLiveMatch(matchId);
  useEffect(() => { if (live.chatMessages.length) setMessages(live.chatMessages); }, [live.chatMessages]);
  useEffect(() => { api.get(API.matches).then((r) => { const m = Array.isArray(r.data) ? r.data : r.data.matches || []; setMatches(m); if (m[0]) setMatchId(String(m[0].id)); }).catch((e) => setError(getErrorMessage(e))); }, []);

  const send = async (e) => {
    e.preventDefault();
    if (!user) { navigate("/login"); return; }
    if (!text.trim()) return;
    setBusy(true); setError("");
    try {
      const r = await api.post(API.chat(matchId), { message: text.trim() });
      const item = r.data.chatMessage || r.data.message || r.data;
      setMessages((old) => old.some((message) => String(message.id) === String(item.id)) ? old : [...old, item]); setText("");
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return <div className="page-stack"><SectionHeading eyebrow="FANS IN THE STANDS" title="The conversation" description="Good cricket deserves good company."/><div className="community-layout"><section className="panel chat-panel"><div className="chat-toolbar"><div><strong><span className="pulse-dot"/> Fan chat</strong><small>{messages.length} messages loaded</small></div><select value={matchId} onChange={(e) => setMatchId(e.target.value)}>{matches.map((m) => <option key={m.id} value={m.id}>{m.team_a} vs {m.team_b}</option>)}</select></div><div className="chat-messages">{messages.map((m, i) => <div className="chat-message" key={m.id || i}><span className="chat-avatar">{(m.username || m.user?.username || "F").slice(0,1).toUpperCase()}</span><div><div className="chat-meta"><b>{m.username || m.user?.username || "Fan"}</b><small>{m.created_at ? new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) : ""}</small></div><p>{m.message || m.content}</p></div></div>)}{!messages.length && <div className="empty-state"><MessageCircle size={24}/><span>Start the match-day conversation.</span></div>}</div>{error && <div className="notice notice-error">{error}</div>}<form className="chat-compose" onSubmit={send}><input value={text} onChange={(e) => setText(e.target.value)} maxLength="1000" placeholder={user ? "Share your take…" : "Sign in to join the chat"} /><button className="button button-primary" disabled={busy || !text.trim()}><Send size={16}/></button></form></section><aside className="panel community-aside"><span className="quick-icon purple"><Users/></span><h3>Respect the game.<br/>Respect each other.</h3><p>Keep it fun, keep it fair. Messages are moderated to make this a welcoming space for every fan.</p><div className="community-rule">✦ No abuse or harassment</div><div className="community-rule">✦ Debate the play, not the person</div><div className="community-rule">✦ Celebrate every fan</div></aside></div></div>;
}
