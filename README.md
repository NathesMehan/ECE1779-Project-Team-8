# LLM Context Workspace
**ECE1779 — Introduction to Cloud Computing**  
**University of Toronto | Team 8**

## 1. Team Information

| Name | Student Number | Email | Responsibility |
|---|---|---|---|
| Sidratul Muntaha | 1007249737 | sidratul.muntaha@mail.utoronto.ca | Frontend & Collaboration |
| Lucas Musselman | 1013988534 | lucas.musselman@mail.utoronto.ca | Backend API & Database |
| Nuo Cheng | 1013580643 | nuonuo.cheng@mail.utoronto.ca | LLM Integration & Background Processing |
| Nathes Mehanathan | 1007195394 | nathes.mehanathan@mail.utoronto.ca | Deployment, Infrastructure & Security |

## 2. Motivation & Objectives

### 2.1 Motivation

When interfacing with a large language model (LLM), individuals often upload various documents, research papers, code scripts, and other materials as context for the LLM's response. However, since AI rely on a context window, response accuracy degrades as the conversation extends. Moreover, research groups and corporate teams may use multiple platforms when working on the same project, which can become disorganized over time. Finally, as LLM's continue to become more ingrained within society, some teams would like to supervise how their members utilize AI resources to aid them. 

To address these gaps, we developed **LLM Context Workspace**, a cloud-based application that combines document management, shared workspaces, LLM support, and activity tracking. By centralizing project materials and maintaining shared project context for LLM's, the application aims to simplify collaboration and support research and software development workflows.

### 2.2 Project Objectives

The primary objectives of LLM Context Workspace are to:

1. Give workspace members a shared place to upload, download, and delete project files, with owner-controlled membership.

2. Integrate an LLM to answer questions, summarize information, and analyze selected project documents.

3. Preserve project documents, workspace information, activity records, and LLM interactions across sessions and application restarts.

4. Develop and deploy a containerized application using Docker, Docker Compose, PostgreSQL, persistent storage, Kubernetes, and DigitalOcean, with monitoring and observability functionality. 

5. Integrate Websockets to enhance real-time capabilities.

## 3. Technical Stack & Architecture

### 3.1 System Architecture

```mermaid
flowchart TB
    accTitle: LLM Context Workspace architecture
    accDescr: Express handles browser requests through Nginx. Express and the background worker share PostgreSQL. The worker sends questions and document context to Gemini.
    Browser["React in browser"] <-->|"Pages and requests"| Nginx["Nginx"]
    Nginx <-->|"/api"| API["Express API"]
    API <-->|"Data and queued jobs"| DB[("PostgreSQL")]

    Gemini["Gemini API"] <-->|"Question, context, answer"| Worker["Node.js worker"]
    Worker <-->|"Job claims and results"| DB
```

### 3.2 Frontend

The frontend was developed using **React, TypeScript, and Vite**, providing a component-based architecture with efficient development and production builds. React Router manages navigation between authentication, dashboard, workspace, document, member management, AI chat, and activity pages. Reusable components, including the application layout, sidebar, and forms, maintain a consistent interface.

Authentication state is managed through React Context, while protected routes wait for the backend session check before displaying authenticated application pages. The `authApi`, `workspaceApi`, `documentApi`, `chatApi`, `memberApi`, and `activityApi` modules use a centralized REST API client that sends bearer tokens and handles expired sessions. Vite proxies API requests during local development.

For deployment, the frontend uses a **multi-stage Dockerfile** that builds the React application using Node.js and serves the compiled static files through Nginx. Nginx also supports client-side routing and reverse-proxies API requests to the backend.

### 3.3 Backend API & Database

Express handles requests from the browser under `/api`. For example, when a user opens Documents, Express verifies their access to that workspace and reads its file list from PostgreSQL. The database has a separate membership record for each user across different workspaces. This allows users to own one workspace and be a member of another. When a user creates a workspace, Express saves the workspace and makes them the owner in a single transaction.

**Uploads and downloads.** When a member uploads a file, Express saves the file name, size, and original bytes in the `files` PostgreSQL table. It also creates a pending job in the `processing_jobs` table, allowing the background worker to extract text from the correct file. These two writes happen in one database transaction so that if either write fails, PostgreSQL rolls back the whole transaction. If both writes pass, Express returns HTTP 201 (indicating the request succeeded) with the file and job IDs. The file list on the web application shows the real-time extraction status. Downloading a file reads the original bytes from `files`.

**LLM queries.** An LLM query request includes the question or statement sent by the user and the file IDs of the selected context documents. Express first verifies that those documents belong to the correct workspace and that the worker has successfully extracted the text from each file. It then saves the user text and file IDs in the `query_jobs` PostgreSQL table and returns HTTP 202 - Accepted. The browser can use the API to check the status of the job and load the LLM response once the background worker saves it to the same row of the `query_jobs` table and updates the status to processed. When a user navigates to the chat page, their saved history persists. 

The [database schema](backend/schema.sql) also defines activity triggers. A trigger runs automatically when predesignated changes to particular tables occur. For example, inserting a file to the `files` table adds an upload entry to the workspace's Activity page. The local database stores its data on the `postgres_data` volume, so whenever a container is replaced, the new container can mount the volume and read the same records.

### 3.4 LLM Integration & Background Processing

The background worker handles document extraction and LLM queries asynchronously. It supports PDF, DOCX, TXT, Markdown, and Python files. When a user uploads a document, the backend creates a processing job in PostgreSQL. The worker retrieves the pending job, extracts the document text, stores the extracted content in the database, and updates the job status.

When a user submits a question, the backend creates a query job. The worker retrieves the relevant document content from PostgreSQL and sends it together with the user's question to the Gemini API. We selected `gemini-3.5-flash-lite` after evaluating several models based on response speed and reliability.

The LLM service uses streaming to receive generated text incrementally rather than waiting for the entire response. The worker accumulates the text chunks, stores the complete response in PostgreSQL, and marks the query job as completed. Error handling and retry mechanisms improve processing reliability, while failed jobs are recorded with corresponding error messages. The Gemini API key is supplied through environment variables to avoid exposing credentials in the source code.

### 3.5 Cloud Infrastructure & Deployment Architecture

Docker Compose runs Nginx and the React frontend, the Express API, the background worker, and PostgreSQL on a shared local network. The frontend proxies `/api/` to the backend. Both the API and the worker reach PostgreSQL at `db:5432` in Compose and at `postgres:5432` in Kubernetes.

We tested the Kubernetes manifests in minikube before deploying to DigitalOcean Kubernetes in Toronto. The frontend, API, and worker run as separate Deployments. DigitalOcean pulls their images from a private container registry. PostgreSQL runs as a single replica with a 1 GiB PersistentVolumeClaim backed by DigitalOcean Block Storage. The pod can be replaced while retaining its database files on the volume.

A Cilium Gateway exposes the frontend Service over HTTPS and redirects HTTP requests. Duck DNS points the hostname to the DigitalOcean load balancer, and cert-manager obtains the Let's Encrypt certificate. Kubernetes Secrets supply the database credentials and Gemini key. DigitalOcean Insights shows CPU and memory usage for the worker node.

### 3.6 Advanced Features

**Signing in.** When a user registers an account, Express uses bcrypt to encode the password and store the resulting string along with the corresponding email in PostgreSQL. Bcrypt uses a random value called a salt, so two people who choose the same password are designated different stored hashes. At log-in, Express uses the email address to find the account and compares the entered password against that account's hash. A successful sign-in gives the browser a session token to include in future API requests. 

**Checking access.** PostgreSQL stores the token's hash and expiration time. Express checks the session on each protected request. The session token has a 24-hour expiry limit at which point the user must log-in again. However, if the user chooses to log-out, their session token is deleted and they must log-in again to access their workspaces. Express also checks the user's membership for the specific workspace they are trying to access. All users can perform file actions, but only the workspace owner can add or remove members.

The cloud manifests reference Kubernetes Secrets for the database credentials and the worker's Gemini API key. The gateway handles HTTPS for requests from the browser.

**Showing job progress.** The browser originally used HTTP polling to ask Express for job updates every two seconds in AI Chat. This was inefficient, but was reasonably close to real-time functionality for initial implementation. Currently, it receives updates over a WebSocket when a job’s status changes. PostgreSQL stores the status and result so users can see them when they return to the workspace.

## 4. Application Features

### 4.1 Authentication & Workspace Management

Users register with a name, email address, and password. When a user signs in, Express compares their password attempt with the hash stored in PostgreSQL and issues a session token if they resolve. When the user reloads the app, the frontend checks that session token with Express before opening protected pages. Signing out clears the browser  and deletes the session token.

My Workspaces lists the workspaces the user owns or belongs to. When a user creates a workspace, Express saves it and assigns the creator the owner role. Express verifies workspace membership before returning workspace data, so access is enforced even if someone opens a workspace link directly.

### 4.2 Document Management

Workspace members can upload, download, and delete files from the Documents page. The file picker lists PDF, DOCX, TXT, Markdown (.md), and Python (.py), which are supported for text extraction. Express rejects empty uploads and applies a 10 MB limit per file. It saves the original file bytes, file details, and a pending extraction job together in PostgreSQL.

When the background worker picks up a job, it either saves the extracted text or an error. When the status changes, the browser receives a WebSocket notification and reloads the document list. Completed files become available as context in AI Chat, and the Documents page shows an error when extraction fails. Downloading retrieves the file, while deleting removes the file and its processing job.

### 4.3 Workspace Collaboration

The Members page lists the people in a workspace and displays their roles. Owners and members can manage files and interact with the LLM, but only the owner can add add/remove other members. Express enforces these permissions on each membership change. 

### 4.4 AI Chat & Document Queries

The AI chat interface allows users to select up to ten completed documents, enter a question, and submit a query job to the backend. The background worker retrieves extracted text, requests an answer from Gemini, and saves the result or failure reason. The interface recieves job updates over a WebSocket and gets saved results via Express. AI answers require a configured Gemini API key and model access.

## 5. User Guide

### 5.1 Accessing the Application

Access the application at [**\[LLM Context Workspace\]**](https://ece1779-team8.duckdns.org/login). New users can select **Create an account** to register, while existing users can sign in using their email address and password. After authentication, users are redirected to the application dashboard.

![Sign-In Page](/demo-images/Screenshot%202026-12-05%20at%207.09.18 PM.png)

### 5.2 Workspace Management

Navigate to **My Workspaces** using the sidebar and select **+ Create Workspace**. Enter a workspace name and description to create a new workspace. Existing workspaces are displayed as cards, which users can select to access workspace features.

![Dashboard](/demo-images/Screenshot%202026-12-05%20at%206.56.08 PM.png)

### 5.3 Document Management

Open a workspace and navigate to **Documents**. Select **+ Upload Files** to upload PDF, DOCX, TXT, Markdown, or Python files, with a maximum size of 10 MB per file. The document table displays filenames, sizes, upload dates, processing statuses, and extraction errors. Wait for a document to become **completed** before selecting it for AI chat. Use the **Download** or **Delete** buttons to manage files.

![Document Management Tab](/demo-images/Screenshot%202026-12-05%20at%206.56.21 PM.png)

### 5.4 Members & Collaboration

Navigate to **Team Members** within a workspace to view members and their assigned roles. Workspace owners can select **+ Add Member** and enter the email address of an existing registered account. The member's name comes from that account. Owners can also remove existing members using the **Remove** button.

![Member Management Tab](/demo-images/Screenshot%202026-12-05%20at%206.56.40 PM.png)

### 5.5 AI Chat

Open **AI Chat** and select a workspace. Choose one to ten completed documents from the **Context Documents** panel, enter a question, and select **Send Message**. The chat displays the submitted question, processing status, and resulting response or error. Previous interactions are loaded from the backend.

![LLM Chat Tab](/demo-images/Screenshot%202026-12-05%20at%206.56.53 PM.png)

### 5.6 Activity History

Navigate to **Activity** using the sidebar or through an individual workspace. The activity timeline displays recorded events, including document changes, membership updates, workspace creation, and completed AI queries. Users can filter events using **All Activity**, **Documents**, **Members**, **AI Queries**, or **Workspaces**.

![Activity History Tab](/demo-images/Screenshot%202026-12-05%20at%206.57.21 PM.png)

## 6. Development Guide

### 6.1 Prerequisites

The following software is required for local development:

- **Git:** For cloning and managing the project repository.
- **Node.js 24 and npm:** For installing frontend dependencies and running the React application.
- **Docker and Docker Compose:** For building and running containerized services.
- **Web Browser:** For accessing and testing the frontend application.
- **minikube and `kubectl`:** For running and testing the Kubernetes deployment locally.
- **DigitalOcean kubeconfig and Helm:** Use the kubeconfig with `kubectl` to deploy to DigitalOcean. Helm is needed to install cert-manager when setting up HTTPS on a new cluster.

### 6.2 Local Setup

Clone the repository and open its root directory. If you already have a checkout, use a version containing the integrated frontend, backend, and worker.

```bash
git clone https://github.com/NathesMehan/ECE1779-Project-Team-8.git
cd ECE1779-Project-Team-8
```

Start Docker Desktop or your local Docker engine. If `.env` does not exist, copy `.env.example` to `.env` using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux.

Set `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` in `.env`. For an existing PostgreSQL volume, use the credentials it was initialized with. Set `GEMINI_API_KEY` to test AI answers. Document extraction works without a key. Leave `GEMINI_MODEL` blank to use the worker's default, or set it to a model your Gemini project can access. Keep real credentials in the ignored `.env` file.

From the repo root, start PostgreSQL, apply the schema, and build and start the other services:

```powershell
docker compose up -d --wait db
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -1 -U $POSTGRES_USER -d $POSTGRES_DB -f /docker-entrypoint-initdb.d/01-schema.sql'
docker compose up -d --build backend worker frontend
docker compose ps
```

Open [http://localhost:8080](http://localhost:8080) and register a test account.

### 6.3 Database & Backend Setup

Docker Compose reads the database name, username, and password from the root `.env` file. Express and the background worker connect to PostgreSQL at `db:5432` inside the Compose network. From the host, connect to PostgreSQL at `127.0.0.1:5433` or to Express at `127.0.0.1:3000`.

PostgreSQL stores its data on the `postgres_data` volume. On the first start with a fresh volume, PostgreSQL runs [`backend/schema.sql`](backend/schema.sql) to create the app tables. If the volume already contains data, the schema command in §6.2 applies the current schema in one transaction and keeps existing records. Compose reuses the volume when you stop the app with `docker compose down` and start it again.

After completing §6.2, check that Express can reach PostgreSQL and that the app tables exist.

```bash
curl -fsS http://127.0.0.1:3000/health/db
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt public.*"'
```

The first command should return `{"status":"ok"}`. The second should list tables such as `users`, `workspaces`, `files`, `processing_jobs`, and `query_jobs`.

### 6.4 Frontend Setup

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

Compose builds `worker/Dockerfile` and starts `worker/worker.js`. The worker polls PostgreSQL for pending extraction and query jobs, saves their results, and marks failed jobs with an error message. It also detects processing jobs that have remained unfinished for too long.

The worker receives the same database connection settings as the backend. `GEMINI_API_KEY` and optional `GEMINI_MODEL` are passed from the root `.env` by Compose. Document extraction works without a key; AI queries fail with a configuration error until a valid key and model access are available.

Inspect worker startup and job processing with:

```bash
docker compose logs --tail=50 worker
```

### 6.6 Testing Instructions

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

#### Infrastructure verification (Nathes)

**Docker Compose.** After starting the services in section 6.2, run `docker compose ps`. PostgreSQL should show `healthy`, backend/worker/frontend should be running, and the frontend should load at [http://localhost:8080/login](http://localhost:8080/login). The integrated Compose app passed browser sign-up, document processing, and a document-to-answer test.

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

**Kubernetes verification (minikube).** From the repo root, start minikube, then build and load the three images expected by the local manifests.

```powershell
minikube -p minikube start --driver=docker
foreach ($component in @('frontend', 'backend', 'worker')) {
  $image = "ece1779-${component}:integration-v1"
  docker build -t $image "./$component"
  minikube -p minikube image load $image
}
```

In the default namespace, create `postgres-env` from a private environment file containing only `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. For AI answers, create `gemini-env` from a separate file containing `GEMINI_API_KEY`. Reuse the Secrets if they already exist.

```powershell
kubectl --context=minikube create secret generic postgres-env --from-env-file=PATH_TO_POSTGRES_ENV
kubectl --context=minikube create secret generic gemini-env --from-env-file=PATH_TO_GEMINI_ENV
```

Replace the file placeholders with your actual paths. Start PostgreSQL and check that `postgres-data` is `Bound`, then apply the schema and start the remaining workloads.

```powershell
kubectl --context=minikube apply -f kubernetes/postgres-pvc.yaml -f kubernetes/postgres-deployment.yaml -f kubernetes/postgres-service.yaml
kubectl --context=minikube rollout status deployment/postgres --timeout=120s
kubectl --context=minikube get pvc postgres-data
Get-Content -Raw ./backend/schema.sql |
  kubectl --context=minikube exec -i deployment/postgres -- sh -c 'psql -v ON_ERROR_STOP=1 --single-transaction -U $POSTGRES_USER -d $POSTGRES_DB -f -'
kubectl --context=minikube apply -f kubernetes/backend-service.yaml -f kubernetes/backend-deployment.yaml -f kubernetes/worker-deployment.yaml
kubectl --context=minikube rollout status deployment/backend --timeout=120s
kubectl --context=minikube apply -f kubernetes/frontend-configmap.yaml -f kubernetes/frontend-service.yaml -f kubernetes/frontend-deployment.yaml
kubectl --context=minikube rollout status deployment/frontend --timeout=120s
kubectl --context=minikube rollout status deployment/worker --timeout=120s
kubectl --context=minikube port-forward service/frontend 8081:80
```

With port forwarding running, open [localhost:8081](http://localhost:8081), register or sign in, and upload a small text file. Check that its status reaches **Completed**. If the Gemini Secret is set, select the document in AI Chat and ask a question that the document answers. The document-to-answer flow passed in minikube before the WebSocket rollout.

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

**DigitalOcean deployment and monitoring.** Follow the deployment steps in [section 7](#7-deployment-information). Confirm the deployments are ready and `postgres-data` is bound to DigitalOcean Block Storage. The cloud persistence test returned row `1779` after PostgreSQL pod replacement. The DigitalOcean cluster's **Insights** tab displayed CPU and memory data for the worker node.

**HTTPS and WebSockets.** Open the public app and verify that an HTTP request redirects to HTTPS. While signed in, open the workspace's Documents page. In browser DevTools, open **Network** and filter for WebSocket connections. Reload once to capture `workspace-updates`, then select **Messages** and upload a small text file. Verify that a new `refresh` message arrives and the file reaches **Completed** without another reload. This passed on DigitalOcean. If capturing evidence, omit the outgoing message containing the session token.

## 7. Deployment Information

**Live application** · [https://ece1779-team8.duckdns.org](https://ece1779-team8.duckdns.org)

Use a DigitalOcean Kubernetes cluster with an accepted `cilium` GatewayClass and connect it to the private DigitalOcean container registry. The cloud Deployment manifests reference the three images published for this deployment. If rebuilding them, push the new images to the registry and update the image references. Set the PowerShell variable `$doksConfig` to the path of your DigitalOcean kubeconfig and run the commands from the repo root.

In the `default` namespace, create `postgres-env` with `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. Create `gemini-env` with `GEMINI_API_KEY`. Use private environment files with `kubectl create secret generic --from-env-file` and keep the files outside Git.

**Deploy the app.** The PostgreSQL claim uses the cluster's default `do-block-storage` class. Wait for PostgreSQL, apply the schema, then start the API, worker, and frontend.

```powershell
kubectl --kubeconfig="$doksConfig" apply -f kubernetes/postgres-pvc.yaml -f kubernetes/postgres-deployment.yaml -f kubernetes/postgres-service.yaml
kubectl --kubeconfig="$doksConfig" rollout status deployment/postgres --timeout=180s
Get-Content -Raw ./backend/schema.sql |
  kubectl --kubeconfig="$doksConfig" exec -i deployment/postgres -- sh -c 'psql -v ON_ERROR_STOP=1 --single-transaction -U $POSTGRES_USER -d $POSTGRES_DB -f -'
kubectl --kubeconfig="$doksConfig" apply -f kubernetes/backend-service.yaml -f kubernetes/cloud/backend-deployment.yaml -f kubernetes/cloud/worker-deployment.yaml
kubectl --kubeconfig="$doksConfig" rollout status deployment/backend --timeout=180s
kubectl --kubeconfig="$doksConfig" apply -f kubernetes/frontend-configmap.yaml -f kubernetes/frontend-service.yaml -f kubernetes/cloud/frontend-deployment.yaml
kubectl --kubeconfig="$doksConfig" rollout status deployment/frontend --timeout=180s
kubectl --kubeconfig="$doksConfig" rollout status deployment/worker --timeout=180s
```

**Set up HTTPS on a new cluster.** Install cert-manager with Gateway API support:

```powershell
helm upgrade --install cert-manager oci://quay.io/jetstack/charts/cert-manager --version v1.21.3 --namespace cert-manager --create-namespace --set crds.enabled=true --set config.gatewayAPI.enabled=true --kubeconfig="$doksConfig" --wait --timeout 5m
```

For first-time certificate issuance, apply a temporary copy of `kubernetes/cloud/gateway.yaml` with only the HTTP listener on port 80. Wait for `kubectl --kubeconfig="$doksConfig" get gateway workspace-gateway` to show a public IP and `PROGRAMMED=True`. Point the Duck DNS hostname at that IP and confirm it resolves there. If you use a different hostname, update the hostname in the certificate, Gateway, and both route manifests.

```powershell
kubectl --kubeconfig="$doksConfig" apply -f kubernetes/cloud/certificate.yaml
kubectl --kubeconfig="$doksConfig" wait --for=condition=Ready certificate/workspace-tls --timeout=180s
kubectl --kubeconfig="$doksConfig" apply -f kubernetes/cloud/gateway.yaml -f kubernetes/cloud/frontend-route.yaml -f kubernetes/cloud/http-redirect.yaml
```

**Cloud verification.** HTTP returned a `301` redirect to HTTPS, and the HTTPS login page returned `200 OK`. The public app answered “Wednesday” from a test document and marked the request complete. PostgreSQL returned test row `1779` after pod replacement, and DigitalOcean Insights displayed CPU and memory metrics for the worker node.

After the WebSocket update, an authenticated client connected to the public HTTPS endpoint, uploaded a test document, and received refresh messages that showed the document move from `pending` to `completed` without polling.

## 8. AI Assistance & Verification

ChatGPT was used to assist with project planning, architectural decisions, frontend development, and debugging. During initial planning, AI helped explore potential features, including research assistance, code analysis, and document version tracking. The team evaluated these suggestions based on feasibility and project scope, ultimately deferring version tracking.

AI also supported React development, API design, and Docker/Nginx configuration. Suggested implementations were reviewed, modified where necessary, and verified through builds, automated tests, manual integration testing, and deployment checks.

During frontend development, an AI-generated implementation of the centralized REST API client introduced a TypeScript syntax incompatibility. The generated `ApiError` class used a parameter property (`public status: number`), which was not supported by the project's TypeScript configuration with `erasableSyntaxOnly` enabled. This caused the production build to fail with error `TS1294`. The issue was corrected by explicitly declaring and initializing the `status` property within the class. The correction was verified by successfully running `npm run build`, confirming that the frontend compiled without errors.

Representative interactions and their evaluation are documented in [ai-session.md](./ai-session.md).

## 9. Individual Contributions

### 9.1 Sidratul Muntaha — Frontend & Collaboration

Sidratul was responsible for developing the application's frontend using React, TypeScript, Vite, and CSS. This included implementing the dashboard, navigation, authentication interfaces, workspace and document management, member collaboration, AI chat, and activity history. Sidratul also developed reusable components, protected routing, and a centralized REST API client to support future backend integration.

To enable independent development, Sidratul implemented mock APIs and browser storage for testing frontend workflows before the backend was available. Additionally, Sidratul configured a multi-stage Dockerfile and Nginx for containerized frontend deployment. Responsibilities also included local testing, coordinating frontend-backend integration requirements, and preparing frontend documentation for the final report.

### 9.2 Lucas Musselman — Backend API & Database

Lucas wrote the Express routes for registration, sign-in, workspaces, files, and LLM queries, and designed the PostgreSQL schema. He designed file uploads such that the original file and the job to extract its text are saved together in PostgreSQL. He also wrote the download route that reads the original file bytes from PostgreSQL.

He connected the existing React UI pages to the Express API by replacing the mock files created by Sidratul, and updated how the frontend restores sessions and reads job status. Moreover, he added server checks for owner and member permissions to perform file actions and add/remove other members. He also implemented database triggers for the activity history and connected the existing worker and database schema to the local Docker Compose setup.

Finally, he implemented a WebSocket channel for real-time communication between the front and backends.

Lucas wrote the backend integration test, which verifies the following functionalities: 
- logging out invalidates a session
- users outside a workspace are denied access
- only owners can manage member roles
- files can be downloaded byte for byte 
- saved job status and activity history work as intended

Relevant Git commits are `bce7916`, `248ecd1`, and `2a02074`.

### 9.3 Nuo Cheng — LLM Integration & Background Processing

Nuo developed the background worker responsible for processing queued document extraction and LLM query jobs. This included extracting text from supported documents, integrating Google Gemini, saving generated responses and processing statuses in PostgreSQL, and handling failed or stalled jobs. The worker includes automated tests for document processing and LLM workflows.

### 9.4 Nathes Mehanathan — Deployment, Infrastructure & Security

Nathes was responsible for the project's deployment, infrastructure, and cloud security. Nathes extended the Docker Compose setup to run the frontend and API alongside PostgreSQL, packaged Lucas's API in a Docker image, and configured Nginx to route frontend API requests. Nathes integrated the team's combined code and verified that the frontend, API, PostgreSQL, and Nuo's worker ran together in Docker Compose and minikube.

Nathes then deployed the four components to DigitalOcean Kubernetes, published the application images to a private registry, and used Kubernetes Secrets for the database credentials and Gemini API key. Nathes provisioned persistent storage for PostgreSQL and verified it by replacing the database pod and reading back the same test row. Nathes also checked CPU and memory usage in DigitalOcean Insights, configured public HTTPS using Duck DNS, the Cilium Gateway, and Let's Encrypt, and verified an HTTP redirect and a successful document-to-AI answer through the public URL.

## 10. Lessons Learned & Conclusion

Developing LLM Context Workspace demonstrated the importance of modular architecture and coordination between independently developed components. Using mock APIs allowed frontend development to progress before backend availability, but integrating the services highlighted the need for consistent API contracts and end-to-end verification.

Separating the backend and background worker enabled asynchronous document processing without blocking regular application requests. PostgreSQL provided persistent application state, while Docker and Kubernetes supported reproducible deployment and container orchestration. Key challenges included coordinating service integration, configuring persistent storage, and establishing secure cloud access.

The local backend initially reached a Windows PostgreSQL process on port 5432. The Compose database accepted the same credentials when tested inside its container. Checking which process owned port 5432 exposed the conflict. Publishing the Compose database on `127.0.0.1:5433` fixed the host connection, while containers still used `db:5432` internally. This made the value of testing each connection separately clear.

Deploying WebSockets also required more than rebuilding the frontend and backend images. The PostgreSQL schema needed notification triggers and Nginx needed to forward the WebSocket upgrade. The final check was an authenticated connection through the public HTTPS endpoint that received updates while an uploaded document was processed.

Overall, the team successfully developed and deployed a cloud-native collaborative workspace integrating document management, AI-assisted queries, persistent storage, role-based access control, and real-time updates. The project demonstrated practical applications of containerization, orchestration, and cloud infrastructure management.

## 11. Video Demo

**Video URL:** https://www.youtube.com/watch?v=RQWL-hYhENE

## 12. Citations

[1]   Liu, N. F., Lin, K., Hewitt, J., Paranjape, A., Bevilacqua, M., Petroni, F., & Liang, P. (2024). Lost in the middle: How language models use long contexts. Transactions of the Association
      for Computational Linguistics, 12, 157–173. https://doi.org/10.1162/tacl_a_00638
