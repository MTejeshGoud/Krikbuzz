# Krikbuzz Live — System Architecture

## 1. Overview

Krikbuzz Live is a full-stack, event-driven cricket application. It combines a React frontend, Node.js/Express backend, PostgreSQL persistence, Redis event distribution, WebSocket communication and Gemini-powered AI services.

The architecture separates application operations from real-time event delivery:

- REST APIs handle authentication, match data, predictions, chat and scoring.
- PostgreSQL stores persistent application state.
- Redis distributes application events and supports asynchronous processing.
- WebSockets deliver real-time updates to connected clients.
- Background workers generate AI commentary without making the live event pipeline dependent on successful AI responses.

## 2. High-Level Architecture

```mermaid
flowchart TB
    USER["Cricket Fans"]

    subgraph FRONTEND["Frontend — Vercel"]
        REACT["React Application"]
        PAGES["Match Centre / Predictions / Chat"]
    end

    subgraph BACKEND["Backend — Render"]
        API["Express REST API"]
        AUTH["Authentication Middleware"]
        SERVICES["Application Services"]
        WS["WebSocket Server"]
        WORKER["Commentary Worker"]
        SIM["Ball Simulator"]
    end

    subgraph DATA["Data and Messaging"]
        PG[("PostgreSQL")]
        REDIS[("Redis")]
    end

    AI["Google Gemini API"]

    USER --> REACT
    REACT --> PAGES
    REACT -->|"HTTP requests"| API
    REACT <-->|"WebSocket /ws"| WS

    API --> AUTH
    AUTH --> SERVICES
    SERVICES --> PG
    SERVICES --> REDIS
    SIM --> SERVICES

    REDIS --> WORKER
    WORKER --> AI
    WORKER --> REDIS

    REDIS --> WS
    WS --> REACT
```

## 3. Backend Structure

The backend follows a modular controller, route, middleware and service organization.

| Module | Responsibility |
|---|---|
| Controllers | Handle incoming HTTP requests and responses |
| Routes | Define API endpoints |
| Services | Implement application and business logic |
| Middleware | Authentication, authorization, validation and security |
| Config | PostgreSQL and Redis connections |
| Realtime | WebSocket server and event bus |
| Workers | Asynchronous commentary processing |
| Simulator | Cricket delivery generation and match progression |
| Migrations | Database schema creation and evolution |

### Request Flow

```mermaid
flowchart LR
    CLIENT["React Client"] --> ROUTE["Express Route"]
    ROUTE --> MIDDLE["Middleware"]
    MIDDLE --> CTRL["Controller"]
    CTRL --> SERVICE["Service"]
    SERVICE --> DB[("PostgreSQL")]
    SERVICE --> EVENT["Redis Event"]
    CTRL --> RESPONSE["HTTP Response"]
```

## 4. Database Design

PostgreSQL is the persistent data store.

The schema is maintained through three SQL migrations:

- `001_initial_schema.sql`
- `002_chat_moderation.sql`
- `003_commentary.sql`

### Core Tables

| Table | Purpose | Important Relationships |
|---|---|---|
| `users` | User accounts and roles | Referenced by predictions and chat |
| `matches` | Match details and status | Parent of innings, balls, predictions and chat |
| `innings` | Innings-level score information | Belongs to a match |
| `balls` | Individual delivery records | References innings and match |
| `predictions` | User over predictions | References users and matches |
| `prediction_scores` | Prediction results and points | References predictions, users and matches |
| `chat_messages` | Match discussion messages | References users and matches |
| `commentaries` | Generated ball commentary | References match and innings |

### Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : creates
    USERS ||--o{ CHAT_MESSAGES : sends
    USERS ||--o{ PREDICTION_SCORES : earns

    MATCHES ||--o{ INNINGS : contains
    MATCHES ||--o{ PREDICTIONS : receives
    MATCHES ||--o{ CHAT_MESSAGES : contains
    MATCHES ||--o{ PREDICTION_SCORES : tracks
    MATCHES ||--o{ COMMENTARIES : contains

    INNINGS ||--o{ BALLS : records
    INNINGS ||--o{ COMMENTARIES : contextualizes

    PREDICTIONS ||--o| PREDICTION_SCORES : receives
```

### Important Data Integrity Rules

- Usernames and email addresses are unique.
- A match cannot have identical teams.
- Each match can have innings numbered from 1 to 4.
- Each innings number is unique within its match.
- Ball sequence numbers are unique within a match.
- Ball records reference an innings belonging to the same match.
- Prediction buckets are restricted to `0-5`, `6-10` and `11+`.
- A user can submit only one prediction for a particular match, innings and over.
- Each prediction can have at most one prediction score.
- Commentary is unique per match and ball sequence.
- Chat messages are limited to 1,000 characters.

### Indexing Strategy

Indexes support the most common read paths:

- Match innings retrieval.
- Ordered ball-by-ball delivery retrieval.
- Match and over prediction lookup.
- User prediction history.
- Chronological match chat retrieval.
- Efficient retrieval of approved chat messages.
- Leaderboard score ordering.
- Commentary retrieval by match and ball sequence.

## 5. Real-Time Event Architecture

WebSockets provide persistent communication between the backend and connected frontend clients.

Redis acts as an event distribution layer.

### Ball Event Flow

```mermaid
sequenceDiagram
    participant SIM as Ball Simulator / Scoring
    participant API as Application Service
    participant DB as PostgreSQL
    participant R as Redis
    participant WS as WebSocket Server
    participant C as Connected Clients

    SIM->>API: Generate / record delivery
    API->>DB: Persist ball and update innings
    API->>R: Publish ball event
    R->>WS: Deliver event
    WS->>C: Broadcast match update
    C->>C: Update live interface
```

### Event Types

The application uses Redis events for important application activity, including:

- `ball:recorded`
- `chat:message`
- `commentary:generated`

The event bus separates event producers from consumers, allowing real-time delivery and asynchronous processing.

## 6. AI Commentary Architecture

Commentary generation is handled asynchronously through a worker.

```mermaid
flowchart TD
    BALL["Ball Recorded"] --> EVENT["Redis Event"]
    EVENT --> WORKER["Commentary Worker"]
    WORKER --> CHECK{"Gemini Available?"}
    CHECK -->|Yes| GEMINI["Gemini API"]
    CHECK -->|No / Error| FALLBACK["Deterministic Commentary"]
    GEMINI --> RESULT["Commentary Result"]
    FALLBACK --> RESULT
    RESULT --> STORE["Persist Commentary"]
    STORE --> PUBLISH["Publish Commentary Event"]
    PUBLISH --> WS["WebSocket Delivery"]
```

### Reliability Strategy

External AI providers may experience rate limits, quota exhaustion or temporary outages.

The application therefore uses deterministic commentary fallback behavior.

This keeps commentary generation available without requiring a successful Gemini response for every delivery.

AI responses are treated as generated content rather than authoritative match records. Persistent cricket scores remain grounded in application match data.

## 7. Prediction System

Users predict the total runs scored in an upcoming over.

The supported buckets are:

- `0-5`
- `6-10`
- `11+`

Predictions are associated with a user, match, innings and over.

Predictions lock after the first ball of the relevant over.

The scoring system awards:

| Outcome | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect bucket | 0 |

Prediction results are stored in `prediction_scores` and used to calculate leaderboard rankings.

## 8. Ball Simulator

The simulator generates cricket deliveries for demo matches.

It models:

- Batter and bowler selection.
- Legal deliveries and extras.
- Strike rotation.
- Over progression.
- Wickets and batter replacement.
- Innings completion.
- Match results.
- Deterministic seeded simulations for repeatable testing.

Simulator configuration includes:

| Variable | Purpose |
|---|---|
| `SIMULATOR_ENABLED` | Enable or disable automated simulation |
| `SIM_BALL_INTERVAL_MS` | Delay between generated deliveries |
| `SIM_MAX_OVERS` | Overs per simulated innings |
| `SIM_MATCH_BREAK_MS` | Pause between completed matches |

The simulator uses a bounded delivery interval and Redis-based coordination for multi-instance leader control.

## 9. Authentication and Security

The application uses JWT-based authentication.

Security mechanisms include:

- Password hashing.
- Protected routes.
- Role-based authorization for administrative operations.
- Request validation.
- Chat rate limiting.
- Security middleware.
- Environment-based secrets.

Production secrets are stored in deployment environment variables rather than committed to the repository.

## 10. Deployment Architecture

| Component | Deployment |
|---|---|
| React frontend | Vercel |
| Node.js backend | Render |
| Relational database | PostgreSQL |
| Event distribution | Redis |
| AI service | Google Gemini API |

Frontend production URL:

https://krikbuzz-five-beta.vercel.app

GitHub repository:

https://github.com/MTejeshGoud/Krikbuzz

## 11. Engineering Trade-offs

### PostgreSQL for persistent data

A relational database provides structured relationships, foreign keys, uniqueness constraints and transactional consistency for match data, predictions and user accounts.

### Redis for event distribution

Redis provides a lightweight event distribution mechanism between application components without requiring every consumer to directly depend on the event producer.

### REST and WebSockets together

REST APIs are appropriate for request-response operations such as login, match retrieval and prediction submission. WebSockets are better suited to continuously delivered match events.

### Asynchronous AI processing

AI generation can introduce latency and provider failures. Moving commentary generation to a worker reduces coupling between delivery recording and AI availability.

### Deterministic fallback

Relying exclusively on a third-party AI provider would make commentary vulnerable to rate limits and outages. Deterministic fallback behavior improves application resilience.

### Simulator for development and demonstration

A simulator provides repeatable cricket events for development, testing and demonstrations without requiring an external live cricket data provider.

## 12. Testing and Limitations

The latest recorded backend test run reported:

- 25 total tests.
- 18 passed.
- 0 failed.
- 7 skipped.

The seven skipped tests require dedicated test PostgreSQL and Redis configuration. They should not be considered verified integration tests.

A previous WebSocket load-test run connected 50 of 50 clients and verified ball-event delivery.

The live application depends on external deployment services and AI provider quotas. When Gemini is unavailable, deterministic commentary fallback is used.

---

**Krikbuzz Live — Cricket, In Real Time.**