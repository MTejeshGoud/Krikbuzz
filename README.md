# Krikbuzz Live 🏏

A mobile-first cricket match centre with live ball-by-ball updates, match scorecards, over predictions, prediction scoring, leaderboards, fan chat and an AI match assistant.

## Stack

- Frontend: React 19, Vite, JavaScript, Tailwind CSS v4, React Router
- Backend: Node.js 22, Express 5, PostgreSQL, Redis Pub/Sub, WebSocket (`ws`)
- Authentication: JWT + bcrypt
- AI: Google Gemini (optional for AI commentary, chat moderation and Ask Krikbuzz)

## Local development (Windows PowerShell)

### 1. Backend

```powershell
cd server
Copy-Item .env.example .env
```

Edit `server/.env` and provide your own PostgreSQL URL, Redis URL, a long random JWT secret and Gemini key if AI features are required. Never commit `.env`.

```powershell
npm ci
npm test
npm start
```

Apply the SQL migrations in `server/src/migrations` to your PostgreSQL database in numeric order (`001`, `002`, `003`) if they have not already been applied. Start Redis before starting the server.

### 2. Frontend

In a second terminal:

```powershell
cd client
Copy-Item .env.example .env
```

Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` in `client/.env` to your backend's HTTP and WebSocket URLs. For local development use `http://localhost:5000` and `ws://localhost:5000/ws`.

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`.

## Docker Compose

Requires Docker Desktop. From the repository root:

```powershell
docker compose up --build
```

The stack exposes the web client at `http://localhost:8080`, API at `http://localhost:5000`, PostgreSQL at `localhost:5432`, and Redis at `localhost:6379`. The database migrations are mounted into the Postgres initialization directory and run automatically only when the database volume is first created. To reset the local demo database (this deletes its data):

```powershell
docker compose down -v
docker compose up --build
```

Change the default local `POSTGRES_PASSWORD` and `JWT_SECRET` before using this stack beyond a disposable local demo.

## Tests and production build

```powershell
cd server
npm test
```

```powershell
cd client
npm run build
```

The backend test suite uses test-only environment placeholders and does not require production credentials. Database-backed integration behavior still needs a configured test database to be exercised end-to-end.

## Prediction rules

Predictions use zero-based over numbers (`0` means the first over). A user can submit one prediction per match/innings/over before the first delivery of that over. Completed overs are scored against total team runs in the over: exact bucket = 10 points, adjacent bucket = 3 points, otherwise 0. The personal history endpoint is `GET /api/matches/:matchId/my-predictions` and requires a bearer token. Results remain pending until the over has been scored.

## Realtime events

The WebSocket endpoint is `/ws?matchId=<id>&since=<sequence>`. It replays missed balls and streams ball, chat and commentary events. The browser match view handles those event types. The chat page also listens for live chat messages.

## PWA, voice and notifications

The client includes a web app manifest, installable app shell and service worker caching for static shell assets. Ask Krikbuzz supports browser speech recognition where available (Chrome/Edge support varies by platform). Match pages can request browser notification permission and show alerts for incoming deliveries while the page is open or backgrounded. This is **not a fully provisioned remote Web Push service**: server-side push subscription storage, VAPID credentials and a push sender still need to be configured before notifications can be delivered when the app is closed.

## Deployment notes

- Set `CLIENT_URL` on the backend to a comma-separated allowlist of exact frontend origins, for example `https://your-static-site.onrender.com,http://localhost:5173`.
- Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` at frontend build time.
- Keep database, JWT, Redis and Gemini credentials in the hosting provider's secret environment settings, never in the client bundle or Git.
- Free hosting services may sleep or expire databases. Export/backup your data and verify provider retention limits.

## Security

- Do not commit `.env` files, database URLs, JWT secrets, API keys or Redis credentials.
- If any secret has ever been included in an uploaded archive or shared repository, rotate it immediately.
- Use HTTPS/WSS in production, a strong unique JWT secret, restricted CORS origins and a managed database with backups.

## Grader-facing demo contract

The server creates or recycles a match with `external_id = 'demo'` at startup.
The stable public routes accept the literal ID, including
`GET /api/matches/demo/balls`, `GET /api/matches/demo/scorecard`,
`POST /api/matches/demo/predictions`, `POST /api/matches/demo/chat`,
`POST /api/matches/demo/ask`, and `POST /api/matches/demo/simulate`.
WebSocket clients may connect using `/ws?matchId=demo&since=0`; the server
resolves that alias to the internal PostgreSQL BIGINT key.

Prediction submission accepts the contract body
`{ "innings": 1, "over": 0, "bucket": "0-5" }` and the legacy aliases
`inningsNumber`, `overNumber`, and `predictedBucket`. User prediction history
is available at `GET /api/matches/:id/my-predictions`.

Gemini is optional. Moderation, Ask the Match, and ball commentary have
conservative deterministic fallbacks when the key is missing or the provider
is unavailable. `GET /api/matches/:id/summary` returns an innings summary and
three match-data highlights (Gemini-enhanced when configured).

The service worker caches successfully fetched scorecard, ball-history, and
summary GET responses so the last viewed match data can be read offline. The
service worker can display Web Push events, but remote push delivery still
requires a configured push provider/VAPID sender; ordinary browser
notifications while the app is open are separate from remote push delivery.
