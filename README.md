# 🏏 Krikbuzz Live
### Real-Time Cricket Match Centre

**Follow every ball. Predict every over. Experience every moment.**

Krikbuzz Live is a full-stack, real-time cricket match platform that brings live cricket experiences together in one application. It combines live scorecards, ball-by-ball updates, AI-powered commentary, match predictions, leaderboards and fan discussions.

🌐 **Live Application:** https://krikbuzz-five-beta.vercel.app  
💻 **GitHub Repository:** https://github.com/MTejeshGoud/Krikbuzz

---

## ✨ Features

| Feature | Description | Status |
|---|---|---|
| Live Match Centre | Match listings, scores and match status | Implemented |
| Live Scoreboard | Real-time ball-by-ball updates | Implemented |
| Detailed Scorecard | Innings and match statistics | Implemented |
| AI Commentary | AI-generated delivery commentary with deterministic fallback | Implemented |
| Ask Krikbuzz | Match-related natural language questions | Implemented |
| Match Predictions | Predict runs in upcoming overs | Implemented |
| Prediction Scoring | Exact, adjacent and incorrect prediction scoring | Implemented |
| Leaderboards | Match prediction rankings | Implemented |
| Fan Chat | Match-based chat with real-time updates | Implemented |
| Authentication | User registration, login and protected routes | Implemented |
| Ball Simulator | Automated demo match simulation | Implemented |

*Feature status reflects the implemented application; live availability can depend on external services and deployment configuration.*

---

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Event Distribution | Redis |
| Real-time Communication | WebSockets |
| Authentication | JWT |
| AI Integration | Google Gemini API |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |

---

## 🏗️ Architecture Overview

Krikbuzz uses a full-stack architecture with REST APIs for application operations and WebSockets for real-time communication.

```mermaid
flowchart TD
    U["Users"] --> FE["React Frontend"]
    FE --> API["Express REST API"]
    FE <-->|"WebSocket"| WS["WebSocket Server"]
    API --> DB[("PostgreSQL")]
    API --> R["Redis Event Bus"]
    API --> AI["Gemini AI"]
    R --> W["Commentary Worker"]
    W --> AI
    W --> R
    R --> WS
    WS --> FE
```

For detailed architecture, database relationships, event flows and design trade-offs, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

---

## 📂 Project Structure

```text
Krikbuzz/
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       └── config.js
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── migrations/
│   │   ├── realtime/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── simulator/
│   │   └── workers/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── ARCHITECTURE.md
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL
- Redis or a compatible Redis service
- Google Gemini API key (optional; deterministic AI fallbacks are supported)

### 1. Clone the repository

```bash
git clone https://github.com/MTejeshGoud/Krikbuzz.git
cd Krikbuzz
```

### 2. Configure the backend

```bash
cd server
npm install
```

Copy the example environment file:

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
```

**Linux/macOS:**
```bash
cp .env.example .env
```

Update `.env` with your local PostgreSQL, Redis and authentication settings.

The example file documents the supported configuration variables:

- `PORT`
- `NODE_ENV`
- `DATABASE_URL`
- `CLIENT_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `REDIS_URL`
- `SIMULATOR_ENABLED`
- `SIM_BALL_INTERVAL_MS`
- `SIM_MAX_OVERS`
- `SIM_MATCH_BREAK_MS`

Run the database migrations in order using your PostgreSQL client:

```text
server/src/migrations/001_initial_schema.sql
server/src/migrations/002_chat_moderation.sql
server/src/migrations/003_commentary.sql
```

Start the backend:

```bash
npm start
```

The API runs on port `5000` by default.

Health endpoint:

```text
http://localhost:5000/api/health
```

### 3. Configure the frontend

Open another terminal:

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000
VITE_WS_BASE_URL=ws://localhost:5000/ws
```

Start the frontend:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

---

## 🔐 Authentication and Demo Access

Krikbuzz uses JWT-based authentication.

New users can create an account using the registration page. Existing users can log in through the application.

There are no publicly documented shared demo credentials. Register an account to explore user-facing features.

Administrative scoring and simulator operations require an authorized admin account.

Never publish production passwords, JWT secrets or API keys in this repository.

---

## 🧪 Testing

The backend uses Node.js's built-in test runner.

Run:

```bash
cd server
npm test
```

### Latest recorded test results

| Result | Count |
|---|---:|
| Total tests | 25 |
| Passed | 18 |
| Failed | 0 |
| Skipped | 7 |

The executed tests cover areas including:

- AI service fallback behavior.
- Ball validation and simulator rules.
- Deterministic match simulation.
- Cricket scoring and innings progression.
- Run distribution and prediction buckets.
- Wickets, extras and strike rotation.
- Match completion and result calculation.

**Integration test note:** Seven database/Redis integration tests were skipped because `TEST_DATABASE_URL` and `TEST_REDIS_URL` were not configured. They have not been counted as passing.

### WebSocket load testing

Run:

```bash
npm run test:load
```

A previous recorded load-test run successfully connected 50 out of 50 WebSocket clients and verified ball-event delivery.

---

## 🤖 AI Usage Log

Krikbuzz integrates Google Gemini for AI-assisted match experiences.

**Runtime AI usage:**
- Generate cricket commentary for match deliveries.
- Answer natural-language questions about matches.
- Provide contextual cricket insights.

**Reliability and fallback:**
- AI provider failures and quota exhaustion are handled gracefully.
- Deterministic fallback commentary keeps the commentary pipeline functioning when Gemini is unavailable.
- The application does not require successful AI generation for every delivery.

**Development assistance disclosure:**
- ChatGPT was used as a development assistant for technical explanations, debugging guidance, architecture discussions and documentation preparation.
- The project implementation, integration, testing and deployment were carried out and reviewed by the author.

AI-generated responses are not guaranteed to be factually correct and depend on the available match data and external AI provider.

---

## 🔒 Security

- Password hashing and JWT-based authentication.
- Protected API routes and authorization checks.
- Input validation and request security middleware.
- Environment-based secret configuration.
- `.env` files containing actual credentials must remain private.

Use `.env.example` as a configuration template. Never commit production secrets.

---

## 🌍 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Persistent database | PostgreSQL |
| Event distribution | Redis |

**Live application:**  
https://krikbuzz-five-beta.vercel.app

The application uses a separately deployed frontend and backend. External services must remain available for all corresponding features to operate.

---

## 👨‍💻 Author

**Tejesh Goud**

B.Tech Computer Science Student | AI/ML and Full-Stack Development

- GitHub: https://github.com/MTejeshGoud
- Project Repository: https://github.com/MTejeshGoud/Krikbuzz

---

## ⭐ Acknowledgements

Built with curiosity, persistence and a passion for cricket.

**Krikbuzz Live — Cricket, In Real Time.**