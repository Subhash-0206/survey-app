# Survey App

Create surveys on any topic, share them with a link or QR code, collect responses and analyse the results.

- **Backend:** Java 21, Spring Boot 3.3, Spring Security (JWT), Spring Data JPA, Flyway
- **Frontend:** React 18 (JavaScript), Vite, Material UI, TanStack Query, Recharts
- **Database:** H2 file database for local development, PostgreSQL in Docker/production

Full requirements and design notes: [CLAUDE.md](CLAUDE.md).

## Run locally (no Docker)

Prerequisites: JDK 21, Maven 3.9+, Node 20+.

```bash
# terminal 1 - API on http://localhost:8080 (Swagger UI at /swagger-ui.html)
cd backend
mvn spring-boot:run

# terminal 2 - web app on http://localhost:5173 (proxies /api to :8080)
cd frontend
npm install
npm run dev
```

Sign in as the seeded admin **admin@surveyapp.local / Admin@12345** (development only), or register a new account.
The first start also seeds categories and five survey templates.

## Run with Docker

```bash
cp .env.example .env      # then set JWT_SECRET and ADMIN_PASSWORD
docker compose up --build # web on :5173, API on :8080, PostgreSQL on the internal network
```

## Tests and checks

```bash
cd backend  && mvn verify         # integration test of the whole flow + JaCoCo report
cd frontend && npm test           # Vitest
cd frontend && npm run lint && npm run build
```

## Configuration

| Variable | Purpose | Default (dev) |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Database | H2 file `backend/data/surveydb` |
| `JWT_SECRET` | Signing key, 32+ characters | dev-only value; **required** with `prod` profile |
| `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL` | ISO-8601 durations | `PT15M`, `P7D` |
| `CORS_ALLOWED_ORIGINS` | Comma separated | `http://localhost:5173` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account | `admin@surveyapp.local`, dev password |
| `COOKIE_SECURE` | `true` when served over https | `false` (`true` in prod profile) |
| `VITE_API_BASE_URL` | API base for the frontend | `/api/v1` |
