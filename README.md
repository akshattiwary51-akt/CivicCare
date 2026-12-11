# CivicCare — Campus Green Network (frontend)

React + Vite + TypeScript + Tailwind v4 frontend: landing page and the Student, College Admin and Super Admin dashboards.
**Backend, database and AI services are intentionally not built yet.** All data comes from an in-memory mock API.

## Run
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
```

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Student | ananya@git.edu.in | student123 |
| College admin | admin@git.edu.in | college123 |
| Super admin | super@civiccare.org | super123 |

## How the mock layer works
`src/services/api.ts` replaces the FastAPI backend. Every function reads role and college from the stored session
(never from arguments), enforces permissions, status transitions, capacity/waitlists, and one-reward-per-activity — the same rules the real backend must enforce.
To go live, replace the function bodies with `fetch` calls; components and TanStack Query hooks (`src/hooks/queries.ts`) stay unchanged.
**Data lives in memory: a browser refresh resets it** (the login session persists).

## Structure
`src/pages` (landing, auth) · `src/layouts` · `src/dashboards/{student,admin,super}` · `src/components` · `src/services` · `src/hooks` · `src/contexts`

## Known limitations
- No real auth, database, storage, RLS, rate limiting or audit logging — those are backend work.
- Certificates render in-browser (print → Save as PDF) with a QR to `/verify?code=…`; no server-side PDF.
- Duplicate-report suggestions use a simple location + category proximity check, not AI. No image classification, comparison or hotspot ML.
- Hotspots are locations with 2+ reports; monthly analytics trends are modelled from current totals, not real history.
- Platform settings (e.g. upload size) are stored but not enforced; uploads are fixed at 5 MB JPG/PNG/WebP.
- No automated tests yet. Verified by type-check, production build, and a headless-browser smoke test of all routes and key flows.
- The Volunteer Team Leader is per-activity (not a separate dashboard), as in the spec.
