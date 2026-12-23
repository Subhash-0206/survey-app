# CLAUDE.md

This file gives Claude Code the context it needs to work in this repository.

## Project overview

**Survey App** is a full-stack web application for creating, publishing and managing surveys on any topic. Survey creators build surveys from a set of question types, share them with a link, collect responses (signed-in or anonymous) and view the results with charts and export.

- **Backend:** Java 21, Spring Boot 3.x, REST API
- **Frontend:** React 18 (JavaScript), Vite
- **Database:** PostgreSQL (H2 in-memory for local development and tests)

---

## Tech stack

### Backend (`/backend`)
| Concern | Choice |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 3.x (Web, Data JPA, Security, Validation) |
| Build | Maven (use the wrapper: `./mvnw`) |
| Persistence | Spring Data JPA + Hibernate |
| DB migrations | Flyway (`src/main/resources/db/migration`) |
| Auth | Spring Security + JWT (access token + refresh token) |
| Mapping | MapStruct for entity ↔ DTO |
| Boilerplate | Lombok |
| API docs | springdoc-openapi (Swagger UI at `/swagger-ui.html`) |
| Testing | JUnit 5, Mockito, Spring Boot Test, Testcontainers (PostgreSQL) |

### Frontend (`/frontend`)
| Concern | Choice |
|---|---|
| Framework | React 18 with function components and hooks |
| Language | JavaScript (ES2022+), JSX |
| Build tool | Vite |
| Routing | React Router v6 |
| Server state | TanStack Query (React Query) |
| HTTP | Axios with a shared instance and interceptors for JWT |
| Forms | React Hook Form + Zod validation |
| UI | Material UI (MUI) |
| Charts | Recharts |
| Drag and drop | dnd-kit (reordering questions) |
| Testing | Vitest + React Testing Library; Playwright for end-to-end |
| Lint/format | ESLint + Prettier |

---

## Functional requirements

### 1. Users and authentication
- Register with name, email and password; log in; log out.
- Passwords hashed with BCrypt.
- JWT access token (short-lived, ~15 min) and refresh token (~7 days).
- Roles:
  - `ADMIN`: manages all users, surveys and categories.
  - `CREATOR`: creates and manages their own surveys (default role on registration).
  - `RESPONDENT`: implicit; anyone answering a survey. Signing in is optional when the survey allows anonymous responses.
- Profile page: update name and change password.

### 2. Survey management (CRUD)
- Create, view, edit, duplicate and delete surveys.
- Survey fields: title, description, topic/category, tags, cover image URL (optional), start date, end date, and settings.
- **Any topic:** surveys belong to a category (e.g. Education, Health, Product Feedback, Events, HR, Custom). Admins manage the category list; creators can also add free-form tags.
- **Lifecycle / status:** `DRAFT` → `PUBLISHED` → `CLOSED` → `ARCHIVED`.
  - Only `DRAFT` surveys can have their questions changed freely.
  - Editing questions on a `PUBLISHED` survey that already has responses must warn the creator. Removing questions is blocked; adding optional questions is allowed.
  - Surveys close automatically after their end date (scheduled job).
- **Settings:**
  - Allow anonymous responses (yes/no)
  - Allow one response per user/device, or several
  - Show a progress bar
  - Shuffle question order
  - Response limit (optional maximum number of responses)
  - Custom thank-you message
- Dashboard listing the creator's surveys with search, filter (status, category) and sort (created date, response count), paginated.

### 3. Questions
- Add, edit, delete and reorder questions (drag and drop).
- Each question has: text, optional description, type, required flag, order index, and type-specific options.
- Supported question types:
  | Type | Notes |
  |---|---|
  | `SHORT_TEXT` | Single-line text, optional max length |
  | `LONG_TEXT` | Paragraph |
  | `SINGLE_CHOICE` | Radio buttons, optional "Other" option |
  | `MULTIPLE_CHOICE` | Checkboxes, optional min/max selections |
  | `DROPDOWN` | Select one from a list |
  | `RATING` | 1–5 or 1–10 stars/scale |
  | `LINEAR_SCALE` | e.g. 0–10 (NPS) with labels for the ends |
  | `YES_NO` | Boolean |
  | `DATE` | Date picker |
  | `NUMBER` | Numeric input with optional min/max |
  | `EMAIL` | Validated email |
- Optional sections/pages to split long surveys.
- Optional conditional logic (stretch goal): show question B only if question A has value X.

### 4. Templates
- Start a new survey from a template (Customer Satisfaction, Employee Engagement, Event Feedback, Course Evaluation, Market Research).
- A creator can save any survey as a personal template.

### 5. Sharing and distribution
- Each published survey gets a unique public URL: `/s/{publicSlug}`.
- Copy-link button and a QR code for the link.
- Optional password protection for a survey (stretch goal).

### 6. Responding to a survey
- Public, mobile-responsive survey page.
- Client-side and server-side validation of required fields and per-type rules.
- Show a progress bar if enabled; support multi-page navigation.
- Block responses when the survey is not `PUBLISHED`, is past its end date, or has reached its response limit. Show a clear message.
- Prevent duplicate responses when "one response" is set: by user ID when signed in, otherwise by a browser token (cookie/localStorage) plus IP hash.
- Show the custom thank-you message after submission.

### 7. Results and analytics
- Results page per survey:
  - Summary: total responses, completion rate, average completion time, responses over time (line chart).
  - Per question: bar or pie charts for choice questions, average and distribution for rating/scale/number, NPS score for 0–10 scales, list of text answers with search.
  - Individual response view: browse responses one at a time.
- Filter results by date range.
- **Export:** CSV (one row per response) and PDF summary (stretch goal).
- Delete individual responses (creator) or all responses (with confirmation).

### 8. Admin panel
- List, search, enable/disable and change the role of users.
- View and delete any survey.
- Manage categories.
- Basic platform stats (number of users, surveys, responses).

---

## Non-functional requirements
- **Security:** validate all input with Bean Validation on DTOs; never expose entities directly; check ownership on every survey/response endpoint (a creator may only touch their own surveys unless `ADMIN`); configure CORS for the frontend origin; rate-limit the public submit endpoint; keep secrets in environment variables only.
- **Performance:** paginate all list endpoints (default 20, max 100); compute analytics with aggregate queries, not by loading every response into memory; add indexes on foreign keys, `survey.public_slug` and `response.submitted_at`.
- **Accessibility:** WCAG 2.1 AA. Label every form control, support keyboard navigation and keep colour contrast sufficient.
- **Responsive:** the survey-taking page must work well on mobile.
- **Error handling:** one global `@RestControllerAdvice` returning a consistent error body:
  ```json
  { "timestamp": "...", "status": 400, "error": "Bad Request", "message": "...", "path": "/api/...", "fieldErrors": [{ "field": "title", "message": "must not be blank" }] }
  ```
- **Logging:** SLF4J; no passwords, tokens or personal answers in logs.
- **Testing:** at least 80% line coverage on the service layer; every controller has integration tests.

---

## Data model (core entities)

```
User(id, name, email [unique], passwordHash, role, enabled, createdAt, updatedAt)

Category(id, name [unique], description)

Survey(id, owner -> User, category -> Category, title, description, status,
       publicSlug [unique], startsAt, endsAt, allowAnonymous, oneResponsePerUser,
       showProgressBar, shuffleQuestions, responseLimit, thankYouMessage,
       isTemplate, createdAt, updatedAt)

SurveyTag(surveyId, tag)

Section(id, survey -> Survey, title, description, orderIndex)

Question(id, survey -> Survey, section -> Section [nullable], text, description,
         type, required, orderIndex, config JSONB)   -- min/max, scale labels, allowOther...

QuestionOption(id, question -> Question, label, value, orderIndex)

Response(id, survey -> Survey, respondent -> User [nullable], respondentToken,
         ipHash, startedAt, submittedAt, durationSeconds)

Answer(id, response -> Response, question -> Question, textValue, numberValue,
       dateValue, booleanValue)
AnswerOption(answerId, optionId)                       -- for choice questions

RefreshToken(id, user -> User, token, expiresAt, revoked)
```

Use `UUID` for public-facing IDs or slugs; use `Long` internal primary keys. Every entity has audit timestamps (`@CreatedDate` / `@LastModifiedDate`).

---

## REST API (prefix `/api/v1`)

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register |
| POST | `/auth/login` | Log in, returns tokens |
| POST | `/auth/refresh` | Get a new access token |
| POST | `/auth/logout` | Revoke the refresh token |
| GET | `/users/me` | Current user |
| PUT | `/users/me` | Update profile |
| PUT | `/users/me/password` | Change password |

### Surveys (authenticated, owner or admin)
| Method | Path | Description |
|---|---|---|
| GET | `/surveys?status=&category=&q=&page=&size=&sort=` | List my surveys |
| POST | `/surveys` | Create |
| GET | `/surveys/{id}` | Get with sections and questions |
| PUT | `/surveys/{id}` | Update details and settings |
| DELETE | `/surveys/{id}` | Delete |
| POST | `/surveys/{id}/duplicate` | Duplicate |
| POST | `/surveys/{id}/publish` | Publish |
| POST | `/surveys/{id}/close` | Close |
| POST | `/surveys/{id}/archive` | Archive |
| POST | `/surveys/{id}/questions` | Add question |
| PUT | `/surveys/{id}/questions/{qid}` | Update question |
| DELETE | `/surveys/{id}/questions/{qid}` | Delete question |
| PUT | `/surveys/{id}/questions/order` | Reorder (`[qid, ...]`) |
| POST/PUT/DELETE | `/surveys/{id}/sections[/{sid}]` | Manage sections |

### Templates and categories
| Method | Path | Description |
|---|---|---|
| GET | `/templates` | List system and personal templates |
| POST | `/templates/{id}/use` | Create a survey from a template |
| GET | `/categories` | List categories (public) |
| POST/PUT/DELETE | `/categories[/{id}]` | Admin only |

### Public (no auth required)
| Method | Path | Description |
|---|---|---|
| GET | `/public/surveys/{slug}` | Get a published survey for answering |
| POST | `/public/surveys/{slug}/responses` | Submit a response |

### Results (owner or admin)
| Method | Path | Description |
|---|---|---|
| GET | `/surveys/{id}/results/summary?from=&to=` | Aggregated stats |
| GET | `/surveys/{id}/results/questions/{qid}` | Per-question stats |
| GET | `/surveys/{id}/responses?page=&size=` | List individual responses |
| GET | `/surveys/{id}/responses/{rid}` | One response |
| DELETE | `/surveys/{id}/responses/{rid}` | Delete a response |
| GET | `/surveys/{id}/responses/export?format=csv` | Export |

### Admin
| Method | Path | Description |
|---|---|---|
| GET | `/admin/users` | List users |
| PUT | `/admin/users/{id}` | Change role or enable/disable |
| GET | `/admin/stats` | Platform stats |

---

## Project structure

```
survey-app/
├── CLAUDE.md
├── docker-compose.yml          # postgres + backend + frontend
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/surveyapp/
│       │   ├── SurveyAppApplication.java
│       │   ├── config/          # Security, CORS, OpenAPI, Jackson
│       │   ├── security/        # JWT filter, token service, UserDetails
│       │   ├── common/          # exceptions, error handler, base entity, pagination
│       │   ├── user/            # controller, service, repository, entity, dto, mapper
│       │   ├── auth/
│       │   ├── category/
│       │   ├── survey/
│       │   ├── question/
│       │   ├── response/
│       │   ├── results/         # analytics and export
│       │   ├── template/
│       │   └── admin/
│       ├── main/resources/
│       │   ├── application.yml
│       │   ├── application-dev.yml
│       │   ├── application-prod.yml
│       │   └── db/migration/    # V1__init.sql, V2__..., seed templates and categories
│       └── test/java/com/surveyapp/...
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── api/                 # axios instance + one module per resource
        ├── hooks/               # React Query hooks (useSurveys, useSurvey, ...)
        ├── context/             # AuthContext
        ├── components/
        │   ├── common/          # Layout, Navbar, ProtectedRoute, ConfirmDialog
        │   ├── survey-builder/  # QuestionEditor, QuestionTypePicker, SortableList
        │   ├── survey-taker/    # QuestionRenderer per type, ProgressBar
        │   └── results/         # charts, ResponseTable
        ├── pages/
        │   ├── auth/            # Login, Register
        │   ├── dashboard/       # MySurveys
        │   ├── builder/         # SurveyBuilder, SurveySettings
        │   ├── take/            # TakeSurvey, ThankYou
        │   ├── results/         # ResultsSummary, IndividualResponses
        │   ├── templates/
        │   └── admin/
        ├── utils/
        └── styles/
```

Organise the backend **by feature** (package per domain). Inside each feature: `XController`, `XService`, `XRepository`, `X` (entity), `dto/`, `XMapper`.

---

## Frontend routes
| Route | Page | Access |
|---|---|---|
| `/login`, `/register` | Auth | Public |
| `/` | Dashboard (my surveys) | Creator |
| `/surveys/new` | Choose blank or template | Creator |
| `/surveys/:id/edit` | Survey builder | Owner |
| `/surveys/:id/settings` | Settings and sharing | Owner |
| `/surveys/:id/results` | Results and analytics | Owner |
| `/surveys/:id/responses` | Individual responses | Owner |
| `/templates` | Template gallery | Creator |
| `/s/:slug` | Take survey | Public |
| `/s/:slug/thank-you` | Thank-you page | Public |
| `/profile` | Profile | Signed in |
| `/admin/*` | Admin panel | Admin |

---

## Coding conventions

### Java
- Constructor injection only (`@RequiredArgsConstructor`); no field `@Autowired`.
- Controllers stay thin: validate, delegate to services, return DTOs (Java `record`s preferred for DTOs).
- Services hold business logic and carry `@Transactional` (read-only where possible).
- Throw domain exceptions (`ResourceNotFoundException`, `ForbiddenException`, `BusinessRuleException`) and map them in the global handler.
- Never return JPA entities from controllers.
- Schema changes go through new Flyway migrations only; never edit an applied migration. `spring.jpa.hibernate.ddl-auto=validate`.
- Name tests `methodName_condition_expectedResult`.

### React
- Function components and hooks only; one component per file; PascalCase file names for components.
- All API calls go through `src/api/` and are used via React Query hooks; no `fetch`/`axios` calls inside components.
- Keep the access token in memory and the refresh token in an httpOnly cookie (backend sets it). Never use localStorage for tokens.
- Wrap protected pages in `<ProtectedRoute roles={[...]}/>`.
- Each question type has its own editor component (builder) and renderer component (taker), registered in one map keyed by type.
- Read environment values from `import.meta.env.VITE_API_BASE_URL`.

---

## Commands

### Backend
```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev   # run on :8080
./mvnw test                                              # unit + integration tests
./mvnw verify                                            # tests + coverage (JaCoCo)
./mvnw clean package                                     # build jar
```

### Frontend
```bash
cd frontend
npm install
npm run dev          # Vite dev server on :5173 (proxies /api to :8080)
npm run test         # Vitest
npm run lint
npm run build
npx playwright test  # e2e
```

### Docker
```bash
docker compose up --build    # postgres :5432, backend :8080, frontend :5173
```

### Environment variables
| Variable | Purpose |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | PostgreSQL connection |
| `JWT_SECRET` | JWT signing key (at least 256 bits) |
| `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL` | Token lifetimes |
| `CORS_ALLOWED_ORIGINS` | e.g. `http://localhost:5173` |
| `VITE_API_BASE_URL` | Frontend API base URL |

---

## Build order (milestones)
1. **Setup:** backend and frontend skeletons, Docker Compose, Flyway V1, global error handling.
2. **Auth:** register, login, refresh, roles, protected routes.
3. **Survey CRUD:** categories, survey list/dashboard, survey details and settings.
4. **Builder:** questions of all types, options, sections, reordering.
5. **Publishing and responding:** lifecycle, public link and QR code, survey-taking page, validation, duplicate prevention.
6. **Results:** summary, per-question charts, individual responses, CSV export.
7. **Templates and duplication.**
8. **Admin panel.**
9. **Stretch goals:** conditional logic, password-protected surveys, PDF export, email invitations.

## Definition of done for a feature
- Backend endpoint with validation, ownership checks and tests.
- Frontend page/component wired through a React Query hook, with loading, empty and error states.
- OpenAPI docs correct; no lint errors; all tests pass.

---

## Implementation status (kept in sync with the code)

Everything in the milestones 1–8 is implemented and runs end to end. Where the code differs from the plan above, **the code is right**:

| Planned | Actual |
|---|---|
| MapStruct for DTO mapping | Hand-written `SurveyMapper` and static `from`/`of` methods (fewer moving parts) |
| Testcontainers (PostgreSQL) | In-memory H2 in PostgreSQL mode, same Flyway migration (`SurveyFlowIntegrationTest`). Postgres is used in Docker/prod only |
| `Answer.dateValue`, `booleanValue` | Dates are stored ISO-formatted in `text_value`; `boolean_value` exists |
| `Question.config JSONB` | `varchar(4000)` JSON string, so the same migration runs on H2 and PostgreSQL |
| `QuestionOption.value` column | Column is `option_value` (`value` is a reserved word in H2) |
| Duplicate prevention by user ID, or browser token **plus** IP hash | By user ID, or browser token. The IP hash is stored but not used to block (shared networks would cause false positives) |
| Dashboard sort `responseCount` | Supported via `?sort=responseCount,desc`; allowed sorts: `createdAt`, `updatedAt`, `title`, `responseCount` |
| Survey structure endpoints | Added `POST /surveys/{id}/save-as-template`, `DELETE /templates/{id}`, `GET /admin/surveys` |
| Refresh token | Stored hashed (SHA-256), rotated on every refresh (single use) |

**Not implemented (stretch goals):** conditional logic, password-protected surveys, PDF export, e-mail invitations, Playwright e2e tests.

### Details worth knowing
- Draft survey → `PUBLISHED` needs at least one question. `CLOSED` surveys can be reopened (publish again) if the end date is not in the past.
- A published survey **with responses**: questions/options cannot be removed, question types cannot change, only optional questions can be added. Closed/archived surveys are read-only.
- The respondent token (`localStorage`, key `respondent-token`) is only a duplicate-detection id, not a credential.
- Sections are pages: questions without a section form the first page, then one page per section (ordered by `orderIndex`).
- Default seeded admin: `admin@surveyapp.local` / `Admin@12345` (dev only). The `prod` profile has **no** defaults for `JWT_SECRET`, `ADMIN_PASSWORD`, `IP_SALT` and refuses to start without them.
- `StreamingResponseBody` (CSV export) re-dispatches as ASYNC; `SecurityConfig` permits `DispatcherType.ASYNC/ERROR` because the REQUEST dispatch was already authorised. Do not remove that rule.
- Java filters (`JwtAuthFilter`, `RateLimitFilter`) are created in `SecurityConfig`, not as `@Component`, to avoid double registration.
- Frontend UI libraries are the latest majors (MUI 9, Recharts 3, Zod 4, Vite 8). With MUI 9 use `slotProps` (not `InputProps`), and avoid `Grid` (CSS grid via `Box` is used instead).
- ESLint is pinned to v9 because `eslint-plugin-react` does not support v10 yet.
