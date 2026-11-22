# LLM Context Workspace Frontend

React, TypeScript, and Vite provide the workspace, document, member, activity, and AI chat interfaces. All application data is retrieved from the Express backend through `/api`; PostgreSQL stores accounts, files, memberships, jobs, and history.

## Run locally

Follow [the root development guide](../README.md#62-local-setup) to configure `.env`, start PostgreSQL, apply `backend/schema.sql`, and start the backend and worker. Those services are required when running the frontend with Vite.

From this directory:

```bash
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite forwards `/api` requests to `http://localhost:3000`, which Compose publishes on the local machine.

For the built application, run `docker compose up -d --build frontend` from the repository root after completing database/backend setup. Open [http://localhost:8080](http://localhost:8080). Nginx forwards `/api/` to `backend:3000` on the Compose network and supports direct navigation to React routes.

## API integration

The modules in `src/api` use the shared `apiClient.ts` HTTP helpers:

| Module | Backend routes |
| --- | --- |
| `authApi.ts` | Register, login, session check, and logout under `/api/auth` |
| `workspaceApi.ts` | List, create, and retrieve `/api/workspaces` |
| `documentApi.ts` | Upload, list, download, and delete workspace files |
| `chatApi.ts` | Submit and retrieve workspace query jobs |
| `memberApi.ts` | List, add, and remove workspace members |
| `activityApi.ts` | Retrieve membership-scoped `/api/activities` history |

The client attaches the saved bearer token to authenticated requests. `AuthContext` restores the user through `/api/auth/me`, handles expired sessions, and prevents protected pages from rendering before the session check finishes. The token is stored in browser local storage; accounts and passwords are managed by the backend.

Browser mock accounts, workspaces, IndexedDB uploads, chat messages, and activities are not automatically migrated. Register a server account and create or join a server workspace.

Documents support **PDF, DOCX, TXT, Markdown (`.md`), and Python (`.py`)**, up to **10 MB** per file. Uploads begin as pending extraction jobs. The document and chat pages refresh processing statuses and display worker errors. Chat accepts one to ten completed documents and a question of up to 2,000 characters.

Workspace owners add members by the email address of an existing registered account. The backend enforces membership permissions and records new activities. Activity history also includes AI queries when the worker completes them.

The worker needs `GEMINI_API_KEY` for AI answers and accepts an optional `GEMINI_MODEL`. Set these in the root `.env` for Compose. Document extraction works without a Gemini key; AI query jobs display a configuration error until Gemini is configured.

## Verify

From this directory:

```bash
npm run build
npm run lint
```

The build checks TypeScript and creates `dist`; lint performs static checks. With the stack running, manually verify registration/session restoration, workspace persistence, upload-to-completed processing, authenticated downloads, membership restrictions, chat status/results, and persisted activity history. See [the root testing instructions](../README.md#66-testing-instructions) for details and worker tests.

Build/lint checks and mocked worker tests do not establish live Gemini connectivity. Verify a real AI response separately with a configured key and model access.
