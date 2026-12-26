# 🏏 Krikbuzz Live
### Real-Time Cricket Match Centre

**Krikbuzz Live** is a full-stack, real-time cricket match platform designed to bring fans closer to the action. It delivers live score updates, ball-by-ball commentary, match predictions, leaderboards, fan discussions, and AI-powered cricket insights through a modern, responsive interface.

🌐 **Live Application:** https://krikbuzz-five-beta.vercel.app

🔗 **GitHub Repository:** https://github.com/MTejeshGoud/Krikbuzz

---

## 🚀 Features

### 📊 Live Match Centre
- Real-time cricket scores and match status.
- Ball-by-ball match updates.
- Detailed scorecards and innings information.
- Live match data synchronization using WebSockets.

### 🤖 AI-Powered Commentary & Match Assistant
- AI-generated cricket commentary.
- Ask Krikbuzz: Ask questions about ongoing matches.
- Match insights and contextual cricket information.
- Deterministic fallback commentary when the AI provider is unavailable.

### 🎯 Match Predictions
- Predict the number of runs in upcoming overs.
- Prediction locking based on match progression.
- Prediction scoring and leaderboard functionality.

### 🏆 Leaderboards
- Track prediction performance.
- Compare scores with other users.
- Compete with fellow cricket fans.

### 💬 Fan Chat
- Real-time match discussions.
- WebSocket-powered message delivery.
- Interactive fan engagement.

### 📱 Responsive Experience
- Mobile-friendly interface.
- Modern dashboard and match cards.
- Responsive layouts for desktop and mobile devices.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Caching & Messaging | Redis |
| Real-time Communication | WebSockets |
| Authentication | JWT |
| AI Integration | Google Gemini API |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git & GitHub |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A["Users / Cricket Fans"] --> B["React Frontend"]
    B --> C["REST API - Express.js"]
    B <-->|"WebSocket"| D["Real-Time WebSocket Server"]
    C --> E[("PostgreSQL")]
    C --> F[("Redis")]
    C --> G["Gemini AI"]
    F --> H["AI Commentary Worker"]
    H --> G
    H --> F
    F --> D
    D --> B
```

### How It Works

1. Users interact with the React frontend.
2. REST APIs handle authentication, matches, predictions, chat, and match-related requests.
3. PostgreSQL stores persistent application data.
4. Redis supports event distribution and asynchronous processing.
5. WebSockets distribute real-time match events to connected clients.
6. The AI service generates commentary and match insights, with fallback logic for provider unavailability.

---

## 📂 Project Structure

```text
Krikbuzz/
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── config.js
│       └── ...
│
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   └── ...
│   ├── tests/
│   └── package.json
│
└── README.md
```

---

## ⚙️ Run Locally

### Prerequisites

- Node.js and npm
- PostgreSQL
- Redis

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

Create a `.env` file using your project's environment configuration.

Configure the required credentials and connection strings, including:

- PostgreSQL connection URL
- Redis connection URL
- JWT secret
- Gemini API key (if using AI features)

Start the backend:

```bash
npm start
```

### 3. Configure the frontend

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file:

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

## 🌍 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | PostgreSQL |
| Event Distribution | Redis |

**Production Application:**

https://krikbuzz-five-beta.vercel.app

---

## 🧪 Testing

The backend includes automated tests covering important API and application behavior.

Run the test suite:

```bash
cd server
npm test
```

Run WebSocket load testing:

```bash
npm run test:load
```

Integration tests can be enabled by configuring the required test PostgreSQL and Redis connection URLs.

---

## 🔐 Security Considerations

- JWT-based authentication.
- Protected API routes.
- Environment-based secret management.
- Input validation and error handling.
- Secrets and environment files should never be committed to Git.

---

## 🎯 Project Goals

Krikbuzz Live was built to explore and implement real-world backend engineering concepts, including:

- Real-time event-driven architecture.
- WebSocket communication and fan-out.
- Relational database design with PostgreSQL.
- Redis-based messaging and asynchronous workers.
- REST API development and authentication.
- AI integration with graceful fallback mechanisms.
- Full-stack development and cloud deployment.

---

## 👨‍💻 Author

**Tejesh Goud**

B.Tech Computer Science Student | AI/ML & Full-Stack Development Enthusiast

- GitHub: https://github.com/MTejeshGoud
- Project: https://github.com/MTejeshGoud/Krikbuzz

---

## ⭐ Support

If you find Krikbuzz Live interesting, consider giving the repository a ⭐ on GitHub!

**Built with ❤️ for cricket fans.**

*Follow every ball. Predict every over. Experience every moment.*

🏏 **Krikbuzz Live — Cricket, In Real Time.**