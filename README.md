# PathPilot — Phases 1–4

Phase 1: design system, responsive shell, protected routing, register / login / logout.
Phase 2: profile editing, skills / languages / interests with proficiency levels, project-experience text, and real profile-completion on the Dashboard.

Phase 4: Project Intake agent, orchestrator, provider-agnostic LLM service, execution history and the AI Mentor page.

## Run
1. `cd server && cp .env.example .env` — set `JWT_SECRET` (and `MONGODB_URI` if not local). `npm install && npm run dev`
2. `cd client && npm install && npm run dev` — open http://localhost:5173

## Notes
- JWT is stored in an httpOnly cookie (not localStorage); the Vite dev server proxies `/api` so the cookie is same-origin.
Phase 3: project submission (draft / submit), My Projects, project detail, and real project data on the Dashboard.

- Projects: `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`. Ownership is enforced in every query via the authenticated student; other students' projects return 404. Only drafts can be edited or deleted.
- `analysisStatus` stays `not_started` until the Phase 4 orchestrator exists.
- Skills are self-declared: stored as entered, never scored or verified.
- API: `GET/PUT /api/profile`, `PUT /api/profile/skills` (identity comes from the auth cookie, never from the request).
- Tests: `cd server && npm test` (validation + completion logic).
- `server/agents`, `server/orchestrator`, `server/services` are empty placeholders for Phase 4.
