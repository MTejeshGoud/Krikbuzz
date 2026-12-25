# Krikbuzz Live — Client

React + Vite + Tailwind CSS v4 frontend for the Krikbuzz Live cricket application.

## Requirements
- Node.js 20.19+ or 22.12+ recommended
- npm

## Setup
```bash
npm install
```

Copy `.env.example` to `.env` and adjust the API URLs if needed:
```env
VITE_API_BASE_URL=https://krikbuzz-d9nl.onrender.com
VITE_WS_BASE_URL=wss://krikbuzz-d9nl.onrender.com/ws
```

Start locally:
```bash
npm run dev
```

Production build:
```bash
npm run build
npm run preview
```

## Included screens
- Home and match discovery
- Match detail with WebSocket ball feed and reconnect attempts
- Signup and login
- Over predictions
- Leaderboard
- Match fan chat
- Ask Krikbuzz AI
- Profile/logout
- Persistent light/dark theme

## Backend integration contract
The client currently expects these endpoints (see `src/config.js`):
- `GET /api/health`
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=0`
- `GET /api/matches/:id/scorecard`
- `POST /api/predictions`
- `GET /api/leaderboard`
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/chat`
- `POST /api/matches/:id/ask`
- WebSocket `/ws?matchId=:id&since=:seq`

The project backend may expose a slightly different path or JSON shape for predictions, leaderboard, scorecard, or chat. Verify the actual route files in `server/src/routes` and update `src/config.js` / request payloads accordingly before treating every module as production-integrated. The client includes defensive handling for common response wrappers (`{ matches: [] }`, `{ balls: [] }`, etc.), but cannot infer an undocumented API contract.

## Important notes
- This is a complete frontend starter implementation, not a claim that every backend integration has been verified against your live deployment.
- WebSocket event handling currently recognizes ball events carrying a `seq` field. Adjust it if your server wraps events differently.
- Do not commit `.env`; only `.env.example` belongs in Git.
- For Render Static Site, set the root directory to `client`, build command to `npm install && npm run build`, and publish directory to `dist`.
- Add the deployed frontend origin to the backend CORS allowlist before launch.
