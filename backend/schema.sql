-- Create psql db to store files, metadata, extracted text, AI responses, and user permissions
-- Initial schema for a fresh db:

-- uuid = universally unique identifier
CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    hashed_password text NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id uuid REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('owner', 'member')),
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
    hashed_token text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

-- Context for Annie: 
-- -> This table stores uploaded files and their metadata
-- -> The content contains the original file bytes as bytea
-- -> workspace_id identifies the workspace; uploaded_by identifies the person who uploaded the file

-- File size < 10 MB
-- bytea store binary data
CREATE TABLE IF NOT EXISTS files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    uploaded_by uuid NOT NULL REFERENCES users(id),
    name text NOT NULL,
    media_type text NOT NULL,
    size int NOT NULL CHECK (size BETWEEN 1 AND 10485760),
    content bytea NOT NULL,
    uploaded_at timestamptz NOT NULL DEFAULT now()
);

-- More Context for Annie: 
-- -> The upload API creates one pending extraction job per file (the job for the processing worker to pull text from the file for the LLM)
-- -> file_id references files.id
-- -> This table provides fields for status, extracted_text, error_message
-- -> Deleting a file automatically deletes its extraction job 
-- -> updated_at defaults to creation time. It does NOT update automatically

CREATE TABLE IF NOT EXISTS processing_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id uuid NOT NULL UNIQUE REFERENCES files(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    extracted_text text,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Even More Context for Annie: 
-- -> This table stores submitted questions and the file IDs for the files the user wants as context for the LLM
-- -> The API checks workspace membership and if the text has been extracted from the files before inserting into this table
-- -> New jobs always begin as "pending", and thus the answer field starts as null
-- -> requested_by identifies the user who sent the question
-- -> file_ids is an array containing the ids of all context files

CREATE TABLE IF NOT EXISTS query_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    requested_by uuid NOT NULL REFERENCES users(id),
    question text NOT NULL,
    file_ids uuid[] NOT NULL,
    file_names text[] NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    answer text,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Record future activity:
ALTER TABLE workspace_members
    ADD COLUMN IF NOT EXISTS joined_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS workspace_members_user_idx
    ON workspace_members (user_id);

CREATE TABLE IF NOT EXISTS workspace_activities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    type text NOT NULL CHECK (type IN (
        'workspace_created', 'document_uploaded', 'document_deleted',
        'member_added', 'member_removed', 'ai_completed'
    )),
    description text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_activities_history_idx
    ON workspace_activities (workspace_id, created_at DESC);

CREATE OR REPLACE FUNCTION record_workspace_activity()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    target_workspace uuid;
    event_type text;
    event_description text;
    member_name text;
    member_email text;
BEGIN
    IF TG_TABLE_NAME = 'workspaces' THEN
        target_workspace := NEW.id;
        event_type := 'workspace_created';
        event_description := format('Created workspace "%s"', NEW.name);

    ELSIF TG_TABLE_NAME = 'files' THEN
        IF TG_OP = 'INSERT' THEN
            target_workspace := NEW.workspace_id;
            event_type := 'document_uploaded';
            event_description := format('Uploaded document "%s"', NEW.name);
        ELSE
            target_workspace := OLD.workspace_id;
            event_type := 'document_deleted';
            event_description := format('Deleted document "%s"', OLD.name);
        END IF;

    ELSIF TG_TABLE_NAME = 'workspace_members' THEN
        IF TG_OP = 'INSERT' THEN
            IF NEW.role = 'owner' THEN RETURN NULL; END IF;

            target_workspace := NEW.workspace_id;
            event_type := 'member_added';

            SELECT name, email INTO member_name, member_email
            FROM users WHERE id = NEW.user_id;
        ELSE
            IF OLD.role = 'owner' THEN RETURN NULL; END IF;

            target_workspace := OLD.workspace_id;
            event_type := 'member_removed';

            SELECT name, email INTO member_name, member_email
            FROM users WHERE id = OLD.user_id;
        END IF;

        event_description := format(
            '%s member "%s" (%s)',
            CASE WHEN TG_OP = 'INSERT' THEN 'Added' ELSE 'Removed' END,
            COALESCE(member_name, 'Deleted account'),
            COALESCE(member_email, 'account removed')
        );

    ELSIF TG_TABLE_NAME = 'query_jobs' THEN
        IF NEW.status <> 'completed'
           OR OLD.status IS NOT DISTINCT FROM NEW.status THEN
            RETURN NULL;
        END IF;

        target_workspace := NEW.workspace_id;
        event_type := 'ai_completed';
        event_description := format(
            'Completed AI query: "%s"', left(NEW.question, 100)
        );
    END IF;

    -- Skip events caused by deleting the entire workspace.
    IF target_workspace IS NOT NULL
       AND EXISTS (SELECT 1 FROM workspaces WHERE id = target_workspace) THEN
        INSERT INTO workspace_activities (workspace_id, type, description)
        VALUES (target_workspace, event_type, event_description);
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS workspace_activity ON workspaces;
CREATE TRIGGER workspace_activity
AFTER INSERT ON workspaces
FOR EACH ROW EXECUTE FUNCTION record_workspace_activity();

DROP TRIGGER IF EXISTS document_activity ON files;
CREATE TRIGGER document_activity
AFTER INSERT OR DELETE ON files
FOR EACH ROW EXECUTE FUNCTION record_workspace_activity();

DROP TRIGGER IF EXISTS member_activity ON workspace_members;
CREATE TRIGGER member_activity
AFTER INSERT OR DELETE ON workspace_members
FOR EACH ROW EXECUTE FUNCTION record_workspace_activity();

DROP TRIGGER IF EXISTS query_activity ON query_jobs;
CREATE TRIGGER query_activity
AFTER UPDATE OF status ON query_jobs
FOR EACH ROW EXECUTE FUNCTION record_workspace_activity();

-- Triggers to notify WebSocket clients of workspace updates (job add/delete, status change, etc.)
CREATE OR REPLACE FUNCTION notify_workspace_update()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    target_workspace uuid;
BEGIN
    IF TG_TABLE_NAME = 'processing_jobs' THEN
        SELECT workspace_id INTO target_workspace
        FROM files WHERE id = NEW.file_id;
    ELSIF TG_OP = 'DELETE' THEN
        target_workspace := OLD.workspace_id;
    ELSE
        target_workspace := NEW.workspace_id;
    END IF;

    IF target_workspace IS NOT NULL THEN
        PERFORM pg_notify('workspace_updates', target_workspace::text);
    END IF;

    RETURN NULL;
END;
$$;

CREATE OR REPLACE TRIGGER file_workspace_update
AFTER INSERT OR DELETE ON files
FOR EACH ROW EXECUTE FUNCTION notify_workspace_update();

CREATE OR REPLACE TRIGGER processing_workspace_update
AFTER UPDATE OF status ON processing_jobs
FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION notify_workspace_update();

CREATE OR REPLACE TRIGGER query_workspace_update
AFTER INSERT OR UPDATE OF status ON query_jobs
FOR EACH ROW EXECUTE FUNCTION notify_workspace_update();