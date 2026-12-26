import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { API, WS_BASE_URL } from "../config";

export function useLiveMatch(matchId) {
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [commentaries, setCommentaries] = useState([]);
  const [innings, setInnings] = useState([]);
  const [connected, setConnected] = useState(false);
  const [lastSeq, setLastSeq] = useState(0);
  const [liveError, setLiveError] = useState("");
  const socketRef = useRef(null);

  useEffect(() => {
    if (!matchId) return undefined;
    let active = true;
    let retryTimer;
    let retry = 0;
    let currentSeq = 0;
    const seen = new Set();

    const loadHistory = async () => {
      try {
        const [ballsResponse, scoreResponse, chatResponse, commentaryResponse] = await Promise.allSettled([
          api.get(API.balls(matchId, 0)),
          api.get(API.scorecard(matchId)),
          api.get(API.chat(matchId)),
          api.get(API.commentary(matchId)),
        ]);
        if (!active) return;
        if (ballsResponse.status === "fulfilled") {
          const list = ballsResponse.value.data.balls || [];
          list.forEach((ball) => seen.add(Number(ball.seq)));
          setBalls(list.slice().reverse());
          currentSeq = list.reduce((max, ball) => Math.max(max, Number(ball.seq) || 0), 0);
          setLastSeq(currentSeq);
        } else setLiveError("Could not load ball history.");
        if (scoreResponse.status === "fulfilled") setInnings(scoreResponse.value.data.scorecard || []);
        if (chatResponse.status === "fulfilled") setChatMessages(chatResponse.value.data.messages || []);
        if (commentaryResponse.status === "fulfilled") setCommentaries(commentaryResponse.value.data.commentaries || []);
      } catch { if (active) setLiveError("Could not load match updates."); }
    };

    const connect = () => {
      if (!active) return;
      const socket = new WebSocket(`${WS_BASE_URL}?matchId=${encodeURIComponent(matchId)}&since=${currentSeq}`);
      socketRef.current = socket;
      socket.onopen = () => { retry = 0; setConnected(true); setLiveError(""); };
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === "ball" || payload.ball?.seq || payload.seq) {
            const ball = payload.ball || payload;
            const seq = Number(payload.seq ?? ball.seq);
            if (Number.isFinite(seq) && !seen.has(seq)) {
              seen.add(seq); currentSeq = Math.max(currentSeq, seq); setLastSeq(currentSeq);
              setBalls((old) => [ball, ...old].slice(0, 60));
              if (ball.is_wicket && "Notification" in window && Notification.permission === "granted" && document.visibilityState === "hidden") {
                const title = "Krikbuzz Live · WICKET!";
                const options = { body: `${ball.dismissed_player || ball.batter || "A batter"} has been dismissed.`, icon: "/favicon.svg", tag: `wicket-${matchId}-${seq}` };
                if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then((registration) => registration.showNotification(title, options)).catch(() => new Notification(title, options));
                else new Notification(title, options);
              }
            }
            if (payload.innings) setInnings((old) => old.map((item) => Number(item.id) === Number(payload.innings.id) ? payload.innings : item));
          } else if (payload.type === "chat" && payload.message) {
            setChatMessages((old) => [...old, (payload.message.message || payload.message)].slice(-100));
          } else if (payload.type === "commentary" && payload.commentary) {
            setCommentaries((old) => [payload.commentary.commentary || payload.commentary, ...old].slice(0, 30));
          }
        } catch { /* Ignore malformed messages and keep the live connection. */ }
      };
      socket.onclose = () => {
        setConnected(false);
        if (!active) return;
        retryTimer = setTimeout(connect, Math.min(1000 * (2 ** retry++), 15000));
      };
      socket.onerror = () => setConnected(false);
    };

    loadHistory().then(() => { if (active) connect(); });
    return () => { active = false; clearTimeout(retryTimer); socketRef.current?.close(); };
  }, [matchId]);

  return { balls, chatMessages, commentaries, innings, connected, lastSeq, liveError };
}
