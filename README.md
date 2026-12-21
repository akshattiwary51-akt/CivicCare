# CivicCare — Campus Green Network


React + Vite + TypeScript + Tailwind v4 frontend with a FastAPI backend foundation. Authentication, registration, and environmental reporting can use the backend when configured; remaining dashboard modules retain their mock data until their phases are implemented.

## Frontend

```bash
cd frontend
npm install  


npm run dev        # http://localhost:5173
npm run build      # type-check + production build

```
 okkk
## Backend quick start

Requires Python 3.11+ and PostgreSQL 15+ (or a Supabase PostgreSQL connection string).

```powershell
Copy-Item .env.example .env
# Edit .env and set DATABASE_URL and a random JWT_SECRET (32+ characters)
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

Swagger UI: http://localhost:8000/docs · health check: http://localhost:8000/health

To connect the frontend login, registration, and environmental reporting flows, copy `frontend/.env.example` to `frontend/.env.local` and keep `VITE_CIVICCARE_API_URL` pointed at the running API. Restart Vite after changing the value. Other dashboard modules continue to use the mock API for now.

Create the first platform admin by setting `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (12+ characters) in the environment, then run `python -m scripts.seed` from `backend/`.

The versioned API prefix is `/api/v1`. Auth uses server-issued bearer tokens and Argon2 password hashes. Routes enforce role and college scope on the server. Uploads are validated and stored on local disk for development.

## Frontend demo accounts

These credentials are for the frontend mock only. They are not backend accounts.

| Role | Email | Password |
|---|---|---|
| Student | ananya@git.edu.in | student123 |
| College admin | admin@git.edu.in | college123 |
| Super admin | super@civiccare.org | super123 |

## Backend scope and current limits

- Implemented: college and student registration, login, tenant-scoped reports and protected image retrieval, activity proposals/approvals, enrollment/waitlists, team leaders, progress, evidence uploads/review, individual attendance verification, reward ledger, college-configurable points, earned badges, certificates and public certificate verification.
- Frontend connected in Phases 2–6: login/registration, report and activity workflows, volunteering, evidence review, rewards, certificates, academic recognition, leaderboards, monthly challenges, notifications, analytics, and GIS maps. Other dashboard modules still use mock data.
- Supabase Auth and private Supabase Storage adapters are not connected; local JWT/password and local file storage are used. The rate limiter is process-local, so multi-instance deployments need a shared gateway limit. Configure these before production.
- Remaining spec work: server-generated PDF certificates, trained environmental image models, full RLS policies, rate limiting, deployment, Supabase integrations, and PostgreSQL production security/integration tests. Challenge progress supports points, hours, participation, reports, and activities; custom metrics have no measurement source yet.

## Phase tracker

- Phase 1 — Foundation, database and tenant access: initial schema/migration, local JWT auth, roles and tenant-scoped endpoints are in place; Supabase Auth and PostgreSQL RLS remain.
- Phase 2 — Environmental reporting and uploads: implemented and connected to the frontend.
- Phase 3 — Activities and volunteering: connected, including team-leader permissions, capacity, waitlists, progress and attendance submission.
- Phase 4 — Evidence verification and rewards: connected, including individual approval, points ledger, badges, certificates, and reward policy.
- Phase 5 — Academic recognition, leaderboards, challenges and notifications: connected. Academic hours are tracked by semester and recognition remains subject to college policy.
- Phase 6 — Analytics, recommendation services and GIS: connected. Analytics use stored records; hotspots cluster nearby reports; image checks use perceptual hashes and text category suggestions. These outputs are advisory and never approve work automatically. There is no trained vision model configured.
- Phase 7 — Release preparation: CI, input/error handling, security headers, readiness check, rate limits, Docker, Render, and Vercel configuration are in place. A live deployment and production PostgreSQL/Supabase security review remain.

## Frontend mock layer

`frontend/src/services/api.ts` uses `/api/v1` for the phases connected above when `VITE_CIVICCARE_API_URL` is set; remaining modules still use in-memory mock data. The TanStack Query hooks live in `frontend/src/hooks/queries.ts`.

## Deployment notes

- CI runs the backend API/security tests and the frontend TypeScript production build on pushes and pull requests.
- Deploy the frontend from the `frontend/` root in Vercel. Set `VITE_CIVICCARE_API_URL` to the deployed API prefix, for example `https://<api-host>/api/v1`.
- `render.yaml` and `backend/Dockerfile` provide a Render starting point. Set `DATABASE_URL` to a TLS-enabled PostgreSQL connection string and `FRONTEND_ORIGINS` to the exact Vercel origin. Keep `JWT_SECRET` generated and private.
- The current Render example uses temporary local image storage. Uploaded images can disappear on restart or redeploy. Use a persistent disk or connect private Supabase Storage before relying on uploads in a live environment.
- Apply migrations with `alembic upgrade head`; the container start command does this automatically. The migration chain has not been applied to a production database in this workspace.
- FastAPI login throttling is in-memory per process. Put a shared edge rate limit in front of a scaled deployment.
- Tenant checks currently run in the API. PostgreSQL RLS policies and Supabase Auth are not configured, so treat a public deployment as a staging environment until those controls are completed and reviewed.

Local verification commands:

```powershell
cd backend
python -m pytest tests -q
alembic heads
cd ..\frontend
pnpm run build
```

## Structure

`frontend/src/pages` · `frontend/src/layouts` · `frontend/src/dashboards/{student,admin,super}` · `frontend/src/components` · `frontend/src/services` · `backend/app` · `backend/alembic`
