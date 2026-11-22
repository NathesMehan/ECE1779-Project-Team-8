const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { readFile } = require("node:fs/promises");
const net = require("node:net");
const path = require("node:path");
const test = require("node:test");
const { setTimeout: sleep } = require("node:timers/promises");
const { Pool } = require("pg");

const databaseUrl = process.env.BACKEND_TEST_DATABASE_URL;

async function freePort() {
    const server = net.createServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address();
    await new Promise(resolve => server.close(resolve));
    return port;
}

test("persistent authenticated workspace, document, query, and collaboration API", {
    skip: !databaseUrl,
    timeout: 60000
}, async t => {
    const url = new URL(databaseUrl);
    const databaseName = decodeURIComponent(url.pathname.slice(1));
    assert.match(databaseName, /^backend_test_/, "Use a disposable backend_test_* database");

    const db = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
    let backend;
    t.after(async () => {
        try {
            if (backend?.pid && backend.exitCode == null && backend.signalCode == null) {
                const exited = once(backend, "exit");
                backend.kill("SIGKILL");
                await exited;
            }
        } finally {
            await db.end();
        }
    });

    const { rows: [preflight] } = await db.query(`
        SELECT current_database() AS name,
               EXISTS(SELECT 1 FROM pg_tables WHERE schemaname = 'public') AS has_tables
    `);
    assert.match(preflight.name, /^backend_test_/);
    assert.equal(preflight.has_tables, false, "Refusing to modify a database containing public tables");
    await db.query(await readFile(path.join(__dirname, "../schema.sql"), "utf8"));

    const port = await freePort();
    let diagnostics = "";
    let spawnError;
    backend = spawn(process.execPath, [path.join(__dirname, "../app.js")], {
        cwd: path.join(__dirname, ".."),
        // Never inherit a real database configuration or provider API keys.
        env: {
            PATH: process.env.PATH,
            PORT: String(port),
            DB_HOST: url.hostname,
            DB_PORT: url.port || "5432",
            DB_USER: decodeURIComponent(url.username),
            DB_PASSWORD: decodeURIComponent(url.password),
            DB_NAME: databaseName
        },
        stdio: ["ignore", "pipe", "pipe"]
    });
    backend.on("error", error => { spawnError = error; });
    backend.stdout.resume();
    backend.stderr.setEncoding("utf8").on("data", chunk => {
        diagnostics = (diagnostics + chunk).slice(-10000);
    });

    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
        if (spawnError) throw spawnError;
        assert.equal(backend.exitCode, null, `Backend exited during startup: ${diagnostics}`);
        ready = await fetch(base + "/health/db", { signal: AbortSignal.timeout(1000) })
            .then(response => response.ok, () => false);
        if (ready) break;
        await sleep(100);
    }
    assert.ok(ready, `Backend did not become ready: ${diagnostics}`);

    let owner;
    async function request(route, options = {}) {
        const { expected = 200, token = owner?.token } = options;
        let { body } = options;
        const method = options.method ?? (body === undefined ? "GET" : "POST");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        if (body !== undefined && !(body instanceof FormData)) {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify(body);
        }
        const response = await fetch(base + "/api" + route, {
            method, headers, body, signal: AbortSignal.timeout(5000)
        });
        assert.equal(response.status, expected,
            `${method} ${route}: ${await response.clone().text()}`);
        return response;
    }
    async function api(route, options) {
        const response = await request(route, options);
        return response.status === 204 ? undefined : response.json();
    }
    async function registerAndLogin(name, email) {
        const password = "integration-test-password";
        const user = await api("/auth/register", {
            token: null, expected: 201, body: { name, email, password }
        });
        const session = await api("/auth/login", {
            token: null, body: { email, password }
        });
        assert.deepEqual(session.user, user);
        assert.ok(session.token);
        return session;
    }

    await api("/workspaces", { token: null, expected: 401 });
    owner = await registerAndLogin("Workspace Owner", "owner@example.test");
    const member = await registerAndLogin("Workspace Member", "member@example.test");
    const outsider = await registerAndLogin("Outside User", "outsider@example.test");
    assert.deepEqual(await api("/auth/me"), owner.user);
    await api("/auth/login", {
        token: null, expected: 401,
        body: { email: owner.user.email, password: "incorrect-password" }
    });

    const workspace = await api("/workspaces", {
        expected: 201,
        body: { name: "Shared context", description: "Persistent integration fixture" }
    });
    const workspacePath = `/workspaces/${workspace.id}`;
    assert.equal(workspace.role, "owner");
    assert.deepEqual(await api("/workspaces"), [workspace]);
    assert.deepEqual(await api(workspacePath), workspace);
    await api(workspacePath, { token: outsider.token, expected: 404 });
    await api(workspacePath + "/files", { token: outsider.token, expected: 404 });

    const outsideWorkspace = await api("/workspaces", {
        token: outsider.token, expected: 201,
        body: { name: "Private outside workspace", description: "Must remain isolated" }
    });
    await api(`/workspaces/${outsideWorkspace.id}`, { expected: 404 });

    const added = await api(workspacePath + "/members", {
        expected: 201, body: { email: member.user.email.toUpperCase() }
    });
    assert.equal(added.id, member.user.id);
    assert.equal(added.name, member.user.name);
    assert.equal(added.email, member.user.email);
    assert.equal(added.role, "member");
    assert.equal(added.workspaceId, workspace.id);
    assert.ok(Number.isFinite(Date.parse(added.joinedAt)));
    assert.equal((await api(workspacePath, { token: member.token })).role, "member");
    const members = await api(workspacePath + "/members", { token: member.token });
    assert.equal(members.length, 2);
    assert.equal(members.find(user => user.id === owner.user.id).role, "owner");
    await api(workspacePath + "/members", {
        expected: 409, body: { email: member.user.email }
    });
    await api(workspacePath + "/members", {
        expected: 404, body: { email: "not-registered@example.test" }
    });
    await api(workspacePath + "/members", {
        token: member.token, expected: 403, body: { email: outsider.user.email }
    });
    await api(workspacePath + `/members/${member.user.id}`, {
        token: member.token, method: "DELETE", expected: 403
    });
    await api(workspacePath + `/members/${owner.user.id}`, {
        method: "DELETE", expected: 403
    });

    const bytes = Buffer.from("Integration context marker: PostgreSQL stores project data.\n");
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: "text/plain" }), "context.txt");
    const file = await api(workspacePath + "/files", { expected: 201, body: form });
    assert.equal(file.status, "pending");
    assert.ok(file.processingJobId);
    assert.equal(file.size, bytes.length);
    const [pendingFile] = await api(workspacePath + "/files");
    assert.equal(pendingFile.id, file.id);
    assert.equal(pendingFile.name, "context.txt");
    assert.equal(pendingFile.status, "pending");
    assert.equal(pendingFile.errorMessage, null);
    const download = await request(workspacePath + `/files/${file.id}/download`, {
        token: member.token
    });
    assert.match(download.headers.get("content-disposition"), /attachment;.*context\.txt/);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
    await api(workspacePath + `/files/${file.id}/download`, {
        token: outsider.token, expected: 404
    });

    const queriesPath = workspacePath + "/queries";
    const question = "Where does project data live?";
    const queryInput = { question, documentIds: [file.id] };
    const premature = await api(queriesPath, { expected: 400, body: queryInput });
    assert.match(premature.error, /completed content extraction/i);

    // Emulate worker writebacks without making external provider calls.
    await db.query(
        `UPDATE processing_jobs SET status = 'failed', error_message = $2,
             updated_at = clock_timestamp() WHERE id = $1`,
        [file.processingJobId, "Synthetic extraction failure"]
    );
    const [failedFile] = await api(workspacePath + "/files");
    assert.equal(failedFile.status, "failed");
    assert.equal(failedFile.errorMessage, "Synthetic extraction failure");
    await db.query(
        `UPDATE processing_jobs SET status = 'completed', extracted_text = $2,
             error_message = NULL, updated_at = clock_timestamp() WHERE id = $1`,
        [file.processingJobId, bytes.toString("utf8")]
    );
    assert.equal((await api(workspacePath + "/files"))[0].status, "completed");
    assert.equal((await api(workspacePath + `/jobs/${file.processingJobId}`)).status, "completed");

    const failedQuery = await api(queriesPath, { expected: 202, body: queryInput });
    assert.equal(failedQuery.status, "pending");
    assert.equal(failedQuery.answer, null);
    assert.equal(failedQuery.errorMessage, null);
    assert.deepEqual(failedQuery.documentIds, [file.id]);
    assert.deepEqual(failedQuery.documentNames, [file.name]);
    await db.query(
        `UPDATE query_jobs SET status = 'failed', error_message = $2,
             updated_at = clock_timestamp() WHERE id = $1`,
        [failedQuery.id, "Synthetic query failure"]
    );
    const failedResult = await api(queriesPath + "/" + failedQuery.id);
    assert.equal(failedResult.status, "failed");
    assert.equal(failedResult.errorMessage, "Synthetic query failure");
    assert.equal(failedResult.answer, null);

    const completedQuery = await api(queriesPath, {
        token: member.token, expected: 202, body: queryInput
    });
    await db.query(
        `UPDATE query_jobs SET status = 'processing', updated_at = clock_timestamp()
         WHERE id = $1`, [completedQuery.id]
    );
    assert.equal((await api(queriesPath + "/" + completedQuery.id)).status, "processing");
    await db.query(
        `UPDATE query_jobs SET status = 'completed', answer = $2,
             error_message = NULL, updated_at = clock_timestamp() WHERE id = $1`,
        [completedQuery.id, "Project data lives in PostgreSQL."]
    );
    const completedResult = await api(queriesPath + "/" + completedQuery.id);
    assert.equal(completedResult.status, "completed");
    assert.equal(completedResult.answer, "Project data lives in PostgreSQL.");
    assert.equal(completedResult.errorMessage, null);
    const history = await api(queriesPath, { token: member.token });
    assert.equal(history.length, 2);
    assert.equal(history.find(job => job.id === failedQuery.id).status, "failed");
    assert.equal(history.find(job => job.id === completedQuery.id).answer, completedResult.answer);
    await api(queriesPath, { token: outsider.token, expected: 404 });
    await api(queriesPath + "/" + completedQuery.id, { token: outsider.token, expected: 404 });

    // Repeated completed writebacks must not duplicate completed-query activity.
    await db.query("UPDATE query_jobs SET status = 'completed' WHERE id = $1", [completedQuery.id]);
    const activityPath = `/activities?workspaceId=${workspace.id}`;
    const initialActivity = await api(activityPath);
    for (const type of ["workspace_created", "member_added", "document_uploaded", "ai_completed"]) {
        assert.equal(initialActivity.filter(event => event.type === type).length, 1, type);
    }
    assert.ok((await api("/activities")).every(event => event.workspaceId === workspace.id));
    assert.deepEqual(await api(activityPath, { token: outsider.token }), []);

    await api(workspacePath + `/files/${file.id}`, { method: "DELETE", expected: 204 });
    assert.deepEqual(await api(workspacePath + "/files"), []);
    await api(workspacePath + `/files/${file.id}/download`, { expected: 404 });
    await api(workspacePath + `/jobs/${file.processingJobId}`, { expected: 404 });
    assert.equal((await api(queriesPath + "/" + completedQuery.id)).answer, completedResult.answer);
    await api(workspacePath + `/members/${member.user.id}`, { method: "DELETE", expected: 204 });
    assert.deepEqual((await api(workspacePath + "/members")).map(user => user.id), [owner.user.id]);
    for (const route of [workspacePath, workspacePath + "/files", workspacePath + "/members", queriesPath]) {
        await api(route, { token: member.token, expected: 404 });
    }
    assert.deepEqual(await api(activityPath, { token: member.token }), []);
    const durableActivity = await api(activityPath);
    for (const type of ["document_uploaded", "document_deleted", "member_added", "member_removed", "ai_completed"]) {
        assert.equal(durableActivity.filter(event => event.type === type).length, 1, type);
    }
    const { rows: [persisted] } = await db.query(
        `SELECT count(*)::int AS count FROM workspace_activities WHERE workspace_id = $1`,
        [workspace.id]
    );
    assert.equal(persisted.count, durableActivity.length);

    await api("/auth/logout", { method: "POST", expected: 204 });
    await api("/auth/me", { expected: 401 });
    await api("/workspaces", { expected: 401 });
    assert.deepEqual(await api("/auth/me", { token: outsider.token }), outsider.user);
});
