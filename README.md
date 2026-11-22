# LLM Context Workspace
**ECE1779 — Introduction to Cloud Computing**  
**University of Toronto | Team 8**

## 1. Team Information
**Responsible: Sid**

| Name | Student Number | Email | Responsibility |
|---|---|---|---|
| Sidratul Muntaha | 1007249737 | [Email] | Frontend & Collaboration |
| Lucas Musselman | 1013988534 | [Email] | Backend API & Database |
| Nuo Cheng | 1013580643 | [Email] | LLM Integration & Background Processing |
| Nathes Mehanathan | 1007195394 | [Email] | Deployment, Infrastructure & Security |

## 2. Motivation & Objectives
**Responsible: Sid**

### 2.1 Motivation

Students, researchers, and project teams often manage documents, source code, and other materials across multiple platforms. When using large language models (LLMs), users must repeatedly provide relevant project information, making collaboration and maintaining context inefficient.

To address this challenge, we developed **LLM Context Workspace**, a cloud-based application that combines document management, shared workspaces, AI-assisted analysis, and activity tracking. By centralizing project materials and maintaining shared project context, the application aims to simplify collaboration and support research and software development workflows.

### 2.2 Project Objectives

The primary objectives of LLM Context Workspace are to:

1. **Centralize Project Materials:** Allow users to create workspaces and upload, organize, download, and delete project documents.

2. **Enable AI-Assisted Analysis:** Integrate an LLM to answer questions, summarize information, and analyze selected project documents.

3. **Support Collaboration:** Provide user accounts, shared workspaces, and role-based access controls for workspace members.

4. **Maintain Persistent History:** Preserve project documents, workspace information, activity records, and AI interactions across sessions and application restarts.

5. **Implement Cloud-Native Architecture:** Develop and deploy a containerized application using Docker, Docker Compose, PostgreSQL, persistent storage, Kubernetes, and DigitalOcean, with monitoring and additional security and real-time capabilities.

## 3. Technical Stack & Architecture
**Responsible: All members — each writes their assigned subsection.**

### 3.1 System Architecture
**Responsible: Nathes, with input from all members**

[Describe the final system architecture and how its components communicate.]

**Include:** System architecture diagram.

### 3.2 Frontend
**Responsible: Sid**

The frontend was developed using **React, TypeScript, and Vite**, providing a component-based architecture with efficient development and production builds. React Router manages navigation between authentication, dashboard, workspace, document, member management, AI chat, and activity pages. Reusable components, including the application layout, sidebar, and forms, maintain a consistent interface.

Authentication state is managed through React Context, while protected routes wait for the backend session check before displaying authenticated application pages. The `authApi`, `workspaceApi`, `documentApi`, `chatApi`, `memberApi`, and `activityApi` modules use a centralized REST API client that sends bearer tokens and handles expired sessions. Vite proxies API requests during local development.

For deployment, the frontend uses a **multi-stage Dockerfile** that builds the React application using Node.js and serves the compiled static files through Nginx. Nginx also supports client-side routing and reverse-proxies API requests to the backend.

### 3.3 Backend API & Database
**Responsible: Lucas**

[Explain the backend architecture, REST endpoints, PostgreSQL schema, authentication/authorization, and state persistence.]

The current integration uses Express routes under `/api` and PostgreSQL for accounts, sessions, workspace memberships, uploaded file bytes, processing jobs, chat jobs, and activity history. Workspace access is checked on the server, and adding or removing members requires the owner role. Database triggers record new workspace, document, membership, and completed-query events.

### 3.4 LLM Integration & Background Processing
**Responsible: Nuo**

[Explain document extraction, processing jobs, LLM API integration, response generation, and storage.]

### 3.5 Cloud Infrastructure & Deployment Architecture
**Responsible: Nathes**

[Explain Docker Compose, Kubernetes orchestration, DigitalOcean infrastructure, persistent volumes, monitoring, and networking.]

### 3.6 Advanced Features
**Responsible: Lucas, Nathes, and Sid**

[Describe and verify at least two implemented advanced features, such as real-time WebSocket functionality and security enhancements. Explain technical decisions and integration.]

**Evidence:** Relevant configuration, testing results, and monitoring screenshots.

## 4. Application Features
**Responsible: Sid, Lucas, and Nuo**

### 4.1 Authentication & Workspace Management
**Responsible: Sid + Lucas**

[Describe login, registration, workspace creation, workspace listing, and access management.]

The frontend provides login and registration interfaces with input validation, backend session restoration, and logout functionality. Protected routes prevent unauthenticated users from accessing application pages. Users can create workspaces, view their accessible workspaces in **My Workspaces**, and navigate to individual workspace pages. Accounts and workspace data are stored in PostgreSQL.

### 4.2 Document Management
**Responsible: Sid + Lucas + Nuo**

[Describe file uploading, downloading, deleting, validation, storage, and processing status.]

The document management interface uploads, downloads, and deletes files through the backend. Supported extraction formats are **PDF, DOCX, TXT, Markdown (`.md`), and Python (`.py`)**, with a maximum file size of **10 MB**. Uploading creates a pending extraction job; the background worker extracts text and changes its status to completed or failed. The interface refreshes pending/processing documents and displays processing errors.

### 4.3 Workspace Collaboration
**Responsible: Sid + Lucas**

[Describe member management, owner/member roles, permissions, and activity tracking.]

The member management interface displays registered workspace members and their assigned roles. Owners can add an existing registered account by email and remove members; the owner cannot be removed. The backend enforces these permissions. The activity history page retrieves persisted workspace events and supports filtering by event category.

### 4.4 AI Chat & Document Queries
**Responsible: Sid + Nuo**

[Describe document selection, question submission, background processing, generated responses, and chat history.]

The AI chat interface allows users to select up to ten completed documents, enter a question, and submit a query job to the backend. The background worker retrieves extracted text, requests an answer from Gemini, and saves the result or failure reason. The interface polls real job statuses and displays persisted conversation history. AI answers require a configured Gemini API key and model access.

### 4.5 Testing & Verification
**Responsible: All members**

[Summarize actual testing methods, observed results, technical limitations, and evidence of end-to-end functionality.]

**Include:** A concise test-results table covering frontend, backend, database persistence, LLM processing, Kubernetes, monitoring, and advanced features.

## 5. User Guide
**Responsible: Sid**

### 5.1 Accessing the Application

Access the application at **[Deployment URL]**. New users can select **Create an account** to register, while existing users can sign in using their email address and password. After authentication, users are redirected to the application dashboard.

**[Screenshot: Login/Registration Page]**

### 5.2 Workspace Management

Navigate to **My Workspaces** using the sidebar and select **+ Create Workspace**. Enter a workspace name and description to create a new workspace. Existing workspaces are displayed as cards, which users can select to access workspace features.

**[Screenshot: Workspace Dashboard]**

### 5.3 Document Management

Open a workspace and navigate to **Documents**. Select **+ Upload Files** to upload PDF, DOCX, TXT, Markdown, or Python files, with a maximum size of 10 MB per file. The document table displays filenames, sizes, upload dates, processing statuses, and extraction errors. Wait for a document to become **completed** before selecting it for AI chat. Use the **Download** or **Delete** buttons to manage files.

**[Screenshot: Document Management Page]**

### 5.4 Members & Collaboration

Navigate to **Team Members** within a workspace to view members and their assigned roles. Workspace owners can select **+ Add Member** and enter the email address of an existing registered account. The member's name comes from that account. Owners can also remove existing members using the **Remove** button.

**[Screenshot: Member Management Page]**

### 5.5 AI Chat

Open **AI Chat** and select a workspace. Choose one to ten completed documents from the **Context Documents** panel, enter a question, and select **Send Message**. The chat displays the submitted question, processing status, and resulting response or error. Previous interactions are loaded from the backend.

**[Screenshot: AI Chat Page]**

### 5.6 Activity History

Navigate to **Activity** using the sidebar or through an individual workspace. The activity timeline displays recorded events, including document changes, membership updates, workspace creation, and completed AI queries. Users can filter events using **All Activity**, **Documents**, **Members**, **AI Queries**, or **Workspaces**.

**[Screenshot: Activity Timeline Page]**

## 6. Development Guide

**Responsible: Nathes, with input from Lucas, Nuo, and Sid**

### 6.1 Prerequisites

**Nathes, Lucas, Nuo: Add additional prerequisites for Kubernetes, PostgreSQL, backend services, and LLM processing.**

The following software is required for local development:

- **Git:** For cloning and managing the project repository.
- **Node.js 24 and npm:** For installing frontend dependencies and running the React application.
- **Docker and Docker Compose:** For building and running containerized services.
- **Web Browser:** For accessing and testing the frontend application.

### 6.2 Local Setup

**Responsible: Nathes**

Use a checkout containing the integrated frontend, backend, and worker. With Docker Desktop running, open a terminal in the repository root. If `.env` does not exist, copy `.env.example` to `.env` using `cp .env.example .env` on macOS/Linux or `Copy-Item .env.example .env` in PowerShell.

Set `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` in `.env`. For an existing PostgreSQL volume, retain its existing database credentials. Add the following settings to `.env` when needed:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=
```

A Gemini key is optional for document extraction and required for AI answers. An empty `GEMINI_MODEL` uses the worker's default model; set it to a model accessible to your Gemini project if needed. Keep actual credentials in the untracked `.env` file.

Start PostgreSQL, apply the schema, and then build and start the application:

```bash
docker compose up -d --wait db
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/01-schema.sql'
docker compose up -d --build backend worker frontend
```

Open [http://localhost:8080](http://localhost:8080). Register a server account to use the application. Accounts, workspaces, uploaded files, chats, and activities previously created by the browser mock APIs are not automatically migrated.

### 6.3 Database & Backend Setup

**Responsible: Lucas**

[Database configuration, migrations, backend setup, and verification.]

Compose passes database connection settings to the backend and worker using `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. PostgreSQL is available to host tools on `127.0.0.1:5433`; the backend is published on `127.0.0.1:3000`.

The schema mount initializes fresh PostgreSQL volumes. Initialization scripts are not rerun automatically for existing volumes, so section 6.2 explicitly applies the idempotent `backend/schema.sql` with `ON_ERROR_STOP` inside a transaction. This adds the required schema updates and activity triggers while retaining existing rows. Activity tracking records future changes and does not backfill earlier browser history. Keep the `postgres_data` volume when stopping the application; `docker compose down` preserves it.

Check database connectivity after starting the backend:

```bash
curl http://localhost:3000/health/db
```

The expected response is `{"status":"ok"}`. This confirms connectivity; it does not replace the schema-application step.

### 6.4 Frontend Setup

**Responsible: Sid**

The frontend is implemented using React, TypeScript, and Vite. For hot-reload development, complete section 6.2 first so the backend, database, and worker are running. Then navigate to the `frontend` directory and install dependencies:

```bash
cd frontend
npm ci
```

Start the development server:

```bash
npm run dev
```

The application is accessible at `http://localhost:5173`.

For development, Vite proxies requests beginning with `/api` to `http://localhost:3000`, where the backend runs. 

To create a production build:

```bash
npm run build
```

The compiled files are generated in the `dist` directory.

The containerized frontend is built and served by Compose:

```bash
docker compose up -d --build frontend
```

Run the Compose command from the repository root after completing section 6.2. The containerized frontend is accessible at `http://localhost:8080`. Nginx serves static files and forwards `/api/` requests to `backend:3000` on the Compose network. The same `/api` paths are used by the Vite development server.

### 6.5 LLM & Background Worker Setup

**Responsible: Nuo**

[Required environment variables, worker configuration, and LLM setup.]

Compose builds `worker/Dockerfile` and starts `worker/worker.js`. The worker polls PostgreSQL for pending extraction and query jobs, saves their results, and marks failed jobs with an error message. It also detects processing jobs that have remained unfinished for too long.

The worker receives the same database connection settings as the backend. `GEMINI_API_KEY` and optional `GEMINI_MODEL` are passed from the root `.env` by Compose. Document extraction works without a key; AI queries fail with a configuration error until a valid key and model access are available.

Inspect worker startup and job processing with:

```bash
docker compose logs --tail=50 worker
```

### 6.6 Testing Instructions

**Responsible: All members**

**Sid: Add final test results and any completed frontend-backend integration tests.**

**Lucas: Add backend API and database testing instructions.**

**Nuo: Add document extraction, background processing, and LLM testing instructions.**

**Nathes: Add Docker Compose, Kubernetes, persistent storage, deployment, and monitoring verification instructions.**

The frontend can be verified independently using the following commands from the `frontend` directory:

```bash
npm run build
npm run lint
```

The production build checks TypeScript compilation and generates optimized application files, while the lint command performs static code checks.

The backend's `npm test` command runs the REST/database integration test when `BACKEND_TEST_DATABASE_URL` is set. Use an empty, disposable PostgreSQL database whose name begins with `backend_test_`; the test refuses other database names or databases containing public tables. It applies the schema, starts an isolated backend, and checks registration, sessions, workspace access, membership permissions, authenticated file downloads/deletion, query status/error responses, and durable activity. Query results are simulated without external provider calls. The test is skipped when the variable is absent.

Run the existing worker tests locally from the `worker` directory after installing its dependencies:

```bash
npm ci
npm test
```

The worker unit tests use synthetic documents and mocked Gemini responses. Its REST/PostgreSQL integration test requires an explicitly configured disposable test database and backend directory (`WORKER_TEST_DATABASE_URL` and `WORKER_TEST_BACKEND_DIR`); it is skipped when those settings are absent. Do not point it at the application database.

Manual integration checks for the running Compose application:

1. Register, sign out, sign in, and refresh a protected page to check session restoration.
2. Create a workspace and refresh to confirm it is loaded from the backend.
3. Upload a nonempty `.txt` file, wait for extraction to complete, and download the same file. Check oversized or unsupported uploads display validation errors.
4. Register a second account, add its email as a member from the owner account, and confirm the second account can access the workspace but cannot manage its membership.
5. With Gemini configured, submit a question against a completed document and check the saved answer. Without a key, check that the failed job displays its configuration error.
6. Delete a document and inspect the activity timeline; refresh to confirm server history persists.

Frontend build/lint checks and mocked worker tests do not verify live Gemini access. Record live LLM and deployed-environment results separately after running those checks.

#### Earlier infrastructure verification (Nathes)

The following records earlier infrastructure checks. They provide routing and storage evidence; rerun the application checks above for the current integration.

**Docker Compose.** After starting the services in section 6.2, run `docker compose ps`. PostgreSQL should show `healthy`, backend/worker/frontend should be running, and the frontend should load at [http://localhost:8080/login](http://localhost:8080/login). The earlier frontend/database-only setup passed its page-load and database-health checks.

**Compose persistent storage.** In PowerShell, write a fresh test row, recreate the database container, and query for the same row. Continue past the insert once it reports `INSERT 0 1`.

```powershell
$marker = Get-Random -Minimum 100000 -Maximum 2147483647
@"
CREATE TABLE IF NOT EXISTS infra_persistence_check (id integer PRIMARY KEY);
INSERT INTO infra_persistence_check VALUES ($marker);
"@ | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB'

docker compose up -d --force-recreate --wait db

"SELECT id FROM infra_persistence_check WHERE id = $marker;" |
  docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB'
```

The original Compose test returned row `1779` after container replacement.

**Kubernetes and persistent storage (minikube).** Use the setup below to reproduce the local cluster checks.

Run these PowerShell commands from the repository root with Docker Desktop running and `minikube` and `kubectl` installed.

1. Start minikube and load the frontend image into the cluster.

   ```powershell
   minikube -p minikube start --driver=docker
   kubectl --context=minikube get nodes
   docker build -t context-workspace-frontend:dev ./frontend
   minikube -p minikube image load context-workspace-frontend:dev
   ```

2. If you do not already have a local `.env`, copy `.env.example` to `.env` and set the PostgreSQL password for local development. Use a file containing only `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` to create the Secret. Create it once per cluster and namespace.

   ```powershell
   kubectl --context=minikube create secret generic postgres-env --from-env-file=.env
   ```

3. Apply the manifests and wait for both Deployments. The `postgres-data` claim should be `Bound`.

   ```powershell
   kubectl --context=minikube apply -f kubernetes/
   kubectl --context=minikube get pvc postgres-data
   kubectl --context=minikube rollout status deployment/postgres --timeout=120s
   kubectl --context=minikube rollout status deployment/frontend --timeout=120s
   ```

4. Forward the frontend Service to port 8081 and open [the sign-in page](http://localhost:8081/login). Press Ctrl+C to stop forwarding when finished.

   ```powershell
   kubectl --context=minikube port-forward service/frontend 8081:80
   ```

- **Frontend routing.** The earlier sign-in page loaded directly at `http://localhost:8081/login` through `service/frontend` while the frontend still used mock APIs. The current frontend uses backend authentication, and the current Kubernetes Nginx configuration forwards `/api/` to `backend:3000`. That earlier routing check does not verify current API behavior, schema initialization, or worker deployment.
- **PostgreSQL persistence.** After inserting test row `1779`, restarting `deployment/postgres`, and waiting for the replacement pod, PostgreSQL returned the same row.

To repeat the persistence check, insert a fresh marker, wait for the new pod, and query for the marker. Continue past the insert once PostgreSQL reports `INSERT 0 1`.

```powershell
$marker = Get-Random -Minimum 100000 -Maximum 2147483647
@"
CREATE TABLE IF NOT EXISTS infra_persistence_check (id integer PRIMARY KEY);
INSERT INTO infra_persistence_check VALUES ($marker);
"@ | kubectl --context=minikube exec -i deployment/postgres -- sh -c 'psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB'

kubectl --context=minikube rollout restart deployment/postgres
kubectl --context=minikube rollout status deployment/postgres --timeout=120s

"SELECT id FROM infra_persistence_check WHERE id = $marker;" |
  kubectl --context=minikube exec -i deployment/postgres -- sh -c 'psql -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB'
```

**DigitalOcean deployment and monitoring.** After deploying to DigitalOcean, check that the workloads are ready and the PostgreSQL PVC is bound to cloud-backed storage. Repeat the pod replacement test in the cloud cluster. Open the public HTTPS URL and verify the frontend and API. In the DigitalOcean monitoring dashboard, confirm that metrics are being collected and record the configured dashboard or alert. Cloud deployment and monitoring verification are pending.

## 7. Deployment Information
**Responsible: Nathes**

[Provide the live DigitalOcean application URL, deployment procedure, Kubernetes configuration, persistent storage setup, and cloud verification results.]

**Live Application:** [URL]

**Include:** Relevant deployment and monitoring evidence.

## 8. AI Assistance & Verification

**Lucas, Nuo, Nathes: Add significant AI contributions, any incorrect or incomplete suggestions, and how they were verified or corrected.**

AI tools, primarily ChatGPT, were used to support project planning, technical exploration, frontend development, and debugging. During the proposal stage, AI helped evaluate potential features, including research assistance, code analysis, and document version tracking. The team assessed these suggestions against project scope and feasibility, ultimately prioritizing research and code assistance while deferring version tracking.

During frontend development, AI assisted with React component implementation, routing, mock API design, and Docker/Nginx configuration. AI-generated suggestions were reviewed and adjusted based on application requirements. The frontend was verified through local execution, manual interface testing, and a successful Docker build.

Representative AI interactions, including their limitations and verification steps, are documented separately in [ai-session.md](./ai-session.md).

## 9. Individual Contributions
**Responsible: Each member writes their own contribution.**

### 9.1 Sidratul Muntaha — Frontend & Collaboration

Sidratul was responsible for developing the application's frontend using React, TypeScript, Vite, and CSS. This included implementing the dashboard, navigation, authentication interfaces, workspace and document management, member collaboration, AI chat, and activity history. Sidratul also developed reusable components, protected routing, and a centralized REST API client to support future backend integration.

To enable independent development, Sidratul implemented mock APIs and browser storage for testing frontend workflows before the backend was available. Additionally, Sidratul configured a multi-stage Dockerfile and Nginx for containerized frontend deployment. Responsibilities also included local testing, coordinating frontend-backend integration requirements, and preparing frontend documentation for the final report.

### 9.2 Lucas Musselman — Backend API & Database
[Describe backend implementation, API development, database design, persistence, and testing.]

### 9.3 Nuo Cheng — LLM Integration & Background Processing
[Describe document processing, worker implementation, LLM integration, and testing.]

### 9.4 Nathes Mehanathan — Deployment, Infrastructure & Security
[Describe Docker Compose, Kubernetes, DigitalOcean deployment, monitoring, security, and testing.]

## 10. Lessons Learned & Conclusion
**Responsible: All members — Sid compiles the final version.**

**Lucas, Nuo, Nathes: Add key technical challenges, architectural trade-offs, and lessons learned from backend development, LLM processing, Kubernetes, persistence, and cloud deployment.**

Developing LLM Context Workspace highlighted the importance of modular architecture, clear team responsibilities, and early coordination between application components. Separating the frontend, backend, background processing, and database allowed team members to develop their components independently. However, this approach also introduced integration challenges, particularly in establishing consistent API contracts and coordinating dependencies between services.

During frontend development, using mock APIs enabled interface development and testing before backend availability. This demonstrated the benefits of independent development while emphasizing the need for end-to-end testing to verify that components function correctly together.

## Video Demo
**Responsible: All members**

**Video URL:** [Insert video link]

[Provide a 2–5 minute demonstration of the deployed application, its main features, and important cloud technologies.]
