# HirePilot

Microservices backend (and planned frontend) for an interview prep, resume review, and learning-roadmap platform.

**Current status:** Early foundation. The API Gateway, Auth service (Firebase Google token verification + MongoDB user store + Redis-backed cookie sessions), and local Redis setup are implemented. All other services and `frontend/` are empty placeholders.

## Architecture

```text
Client
  │
  ▼
API Gateway (:7700)          backend/gateway
  │  /api/auth/*  ──proxy──►
  ▼
Auth Service (:7008)         backend/services/auth
  ├──► Firebase Admin SDK    verifies Google ID token
  ├──► MongoDB (Mongoose)    user records & interviewCoin balance
  └──► Redis (ioredis)       session:<uuid> (TTL: 7d)  [backend/shared/redis]
```

## Repository Layout

```text
hirepilot/
├── backend/
│   ├── docker-compose.yml            # Local Redis container (:6379)
│   ├── package.json                  # Shared backend deps (ioredis)
│   ├── gateway/                      # Express 5 API Gateway (:7700)
│   ├── shared/
│   │   └── redis/redis.js            # Shared ioredis client singleton
│   └── services/
│       ├── auth/                     # Express 5 Auth Service (:7008)
│       │   ├── configs/db.js         # Mongoose connection + DNS SRV fallback
│       │   ├── configs/firebase.js   # Firebase Admin init (serviceAccountKey.json)
│       │   ├── controllers/          # GoogleAuth & logout handlers
│       │   ├── models/user.model.js  # User schema
│       │   └── routes/auth.route.js  # /login, /logout
│       ├── billing/                  # Placeholder (not implemented)
│       ├── interview/                # Placeholder (not implemented)
│       ├── resume/                   # Placeholder (not implemented)
│       └── roadmap/                  # Placeholder (not implemented)
└── frontend/                         # Placeholder (not implemented)
```

## Tech Stack

- **Runtime:** Node.js (ESM across all packages; `"type": "module"`)
- **API Gateway:** Express 5, `express-http-proxy`, `dotenv` (`cors`, `cookie-parser`, and `morgan` are installed in `backend/gateway/package.json` but not yet mounted)
- **Auth Service:** Express 5, `firebase-admin`, Mongoose 9, `cookie-parser`, `dotenv`
- **Session Store:** Redis (via Docker Compose) + shared `ioredis` client
- **Dev Tooling:** `nodemon`

## API Endpoints

Routes below are exposed through the gateway (`http://localhost:7700`). Direct service routes omit the `/api/auth` prefix.

| Method | Path | Purpose | Request / Notes |
| --- | --- | --- | --- |
| `GET` | `/` | Gateway health check | Returns `"Hello from Gateway"` |
| `GET` | `/api/auth/` | Auth service health check | Returns `"Hello from Auth-Service"` |
| `POST` | `/api/auth/login` | Verify Firebase ID token & start session | Body: `{ "token": "<firebase-id-token>" }`. Upserts user in MongoDB, creates `session:<uuid>` in Redis (7d TTL), sets `session` cookie (`httpOnly`, `sameSite: "strict"`, `secure: false`, 7d `maxAge`). Returns `{ success: true, user }`. |
| `POST` | `/api/auth/logout` | End active session | Reads `session` cookie, deletes `session:<uuid>` from Redis if present, clears `session` cookie with matching attributes. Returns `{ success: true, message: "LogOut Successfully" }`. |

### Session & Data Model

**MongoDB `User` (`backend/services/auth/models/user.model.js`)**
- `firebaseUid` (`String`, required, unique)
- `name` (`String`, required)
- `email` (`String`, required, unique)
- `interviewCoin` (`Number`, default `150`)
- `createdAt`, `updatedAt` (Mongoose `timestamps: true`)

**Redis Session Key (`backend/services/auth/controllers/auth.controller.js`)**
- Key: `session:<crypto.randomUUID()>`
- Value (JSON): `{ userId, name, email, interviewCoin }`
- Expiry: `604800` seconds (7 days)

## Environment Variables

Do not commit `.env` files or Firebase credentials—both are gitignored.

| Variable | Service | Default | Required | Purpose |
| --- | --- | --- | --- | --- |
| `PORT` | `backend/gateway` | `7700` | No | Gateway listen port |
| `AUTH_SERVICE_URL` | `backend/gateway` | — | Yes | Upstream URL for `/api/auth` proxy (e.g. `http://localhost:7008`) |
| `PORT` | `backend/services/auth` | `7008` | No | Auth service listen port |
| `MONGODB_URL` | `backend/services/auth` | — | Yes | MongoDB connection string |
| `REDIS_URL` | `backend/services/auth` (read by `backend/shared/redis/redis.js`) | — | Yes | Redis connection URL (e.g. `redis://localhost:6379`) |

**Additional local file required:** Place your Firebase Admin service account credentials at `backend/services/auth/serviceAccountKey.json`.

## Local Development

### Prerequisites
- Node.js (ESM JSON import attribute `with { type: "json" }` support required; Node 20.10+ / 22+ / 24+)
- Docker (for local Redis)
- MongoDB instance or Atlas cluster
- Firebase project with a generated service account key

### 1. Install dependencies
```bash
cd backend && npm install
cd gateway && npm install
cd ../services/auth && npm install
```

### 2. Configure environment
Create:
- `backend/gateway/.env` with `PORT` (optional) and `AUTH_SERVICE_URL`
- `backend/services/auth/.env` with `PORT` (optional), `MONGODB_URL`, and `REDIS_URL`
- `backend/services/auth/serviceAccountKey.json`

### 3. Start services (in order)
```bash
# Terminal 1 — Redis
cd backend
docker compose up -d redis

# Terminal 2 — Auth service
cd backend/services/auth
npm run dev

# Terminal 3 — API Gateway
cd backend/gateway
npm run dev
```

Verify both respond:
```bash
curl http://localhost:7700/
curl http://localhost:7700/api/auth/
```

## Implementation Notes & Gotchas

- **`dotenv/config` preload order:** `backend/services/auth/index.js` imports `dotenv/config` first on line 1 because `backend/shared/redis/redis.js` constructs `new Redis(process.env.REDIS_URL)` at module evaluation time. Moving or removing that preload causes `REDIS_URL` to be `undefined` under ESM import hoisting.
- **Windows / Node 24 DNS SRV fallback:** `backend/services/auth/configs/db.js` checks whether `dns.getServers()` only contains loopback addresses (`127.0.0.1` / `::1`) and falls back to `8.8.8.8` / `1.1.1.1` to prevent `ECONNREFUSED` on `mongodb+srv://` lookups.
- **ESM JSON imports:** `configs/firebase.js` imports `serviceAccountKey.json` with `with { type: "json" }`; `backend/services/auth/jsconfig.json` configures `NodeNext` resolution for editor support.

## Known Limitations

- Session cookies currently hardcode `secure: false` for local HTTP development; this needs to be environment-gated (`NODE_ENV === "production"`) behind HTTPS before deployment.
- `auth.controller.js` returns HTTP `500` for all errors, including invalid or expired Firebase ID tokens (should return `401`).
- `connectDb` logs connection failures without retrying or failing fast on startup.
- Gateway has `cors`, `cookie-parser`, and `morgan` installed but not yet wired up.
- No `.env.example` templates, CI checks, or automated test suite exist yet.

## Roadmap

- [x] Initialize API Gateway and proxy `/api/auth` to Auth service
- [x] Scaffold Auth service with MongoDB (Mongoose) connection
- [x] Integrate Firebase Admin token verification and `User` model
- [x] Add Docker Compose Redis setup and shared `ioredis` client
- [x] Implement Redis-backed session creation (`/login`) and invalidation (`/logout`)
- [ ] Add auth middleware for session validation and proper `401` error handling
- [ ] Wire `cors`, `morgan`, and cookie hardening in gateway & auth service
- [ ] Add `.env.example` templates and automated tests
- [ ] Implement `resume`, `interview`, `roadmap`, and `billing` services
- [ ] Initialize and connect `frontend/`
