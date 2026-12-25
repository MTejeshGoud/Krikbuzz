import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { API, WS_BASE_URL } from "../config";

export function useLiveMatch(matchId) {
  const [balls, setBalls] = useState([]);
  const [connected, setConnected] = useState(false);
  const [lastSeq, setLastSeq] = useState(0);
  const [liveError, setLiveError] = useState("");
  const socketRef = useRef(null);

  useEffect(() => {
    if (!matchId) return;
    let active = true;
    let retryTimer;
    let retry = 0;
    const seen = new Set();

    const loadHistory = async () => {
      try {
        const res = await api.get(API.balls(matchId, 0));
        const list = Array.isArray(res.data) ? res.data : (res.data.balls || []);
        if (!active) return;
        list.forEach((b) => seen.add(Number(b.seq)));
        setBalls(list.slice().reverse());
        const max = list.reduce((m, b) => Math.max(m, Number(b.seq) || 0), 0);
        setLastSeq(max);
      } catch (e) {
        if (active) setLiveError(e.response?.data?.error || "Could not load ball history.");
      }
    };

    const connect = () => {
      if (!active) return;
      const url = `${WS_BASE_URL}?matchId=${encodeURIComponent(matchId)}&since=${lastSeq}`;
      const ws = new WebSocket(url);
      socketRef.current = ws;
      ws.onopen = () => { retry = 0; setConnected(true); setLiveError(""); };
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          const item = payload.ball || payload.data || payload;
          if (payload.type === "ball" || item.seq) {
            const seq = Number(item.seq);
            if (Number.isFinite(seq) && !seen.has(seq)) {
              seen.add(seq);
              setLastSeq((old) => Math.max(old, seq));
              setBalls((old) => [item, ...old].slice(0, 40));
            }
          }
        } catch { /* ignore malformed event */ }
      };
      ws.onclose = () => {
        setConnected(false);
        if (!active) return;
        const delay = Math.min(1000 * (2 ** retry++), 15000);
        retryTimer = setTimeout(connect, delay);
      };
      ws.onerror = () => setConnected(false);
    };

    loadHistory().then(() => connect());
    return () => {
      active = false;
      clearTimeout(retryTimer);
      socketRef.current?.close();
    };
  }, [matchId]);

  return { balls, connected, lastSeq, liveError };
}
