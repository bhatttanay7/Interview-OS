CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile_number TEXT NOT NULL DEFAULT '';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
DROP INDEX IF EXISTS users_single_master_admin_idx;
UPDATE users SET role = 'user' WHERE role <> 'user';
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'user';
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role = 'user');

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'login_success', 'login_failure', 'interview_request', 'interview_approved',
    'interview_rejected', 'interview_restricted', 'interview_reminder',
    'interview_start', 'interview_score', 'interview_next_stage', 'interview_dismissed',
    'interview_mode_change', 'interview_mode_response', 'technical_submission',
    'interview_result', 'hiring_offer', 'offer_response'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  event_key TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'login_success', 'login_failure', 'interview_request', 'interview_approved',
    'interview_rejected', 'interview_restricted', 'interview_reminder',
    'interview_start', 'interview_score', 'interview_next_stage', 'interview_dismissed',
    'interview_mode_change', 'interview_mode_response', 'technical_submission',
    'interview_result', 'hiring_offer', 'offer_response'
  ));
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_key TEXT;

CREATE TABLE IF NOT EXISTS notification_event_dedup (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_key)
);

CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  location TEXT NOT NULL,
  website TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS company_user_restrictions (
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restricted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS technical_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS company_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  file_data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS interview_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  company TEXT NOT NULL,
  position TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  qualification TEXT NOT NULL DEFAULT '',
  certificate_filename TEXT,
  certificate_content_type TEXT CHECK (certificate_content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  certificate_size_bytes INTEGER CHECK (certificate_size_bytes BETWEEN 1 AND 5242880),
  certificate_file_data BYTEA,
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'approved', 'scheduled', 'rejected', 'restricted', 'completed')),
  preferred_mode TEXT NOT NULL DEFAULT 'live'
    CHECK (preferred_mode IN ('live', 'local')),
  proposed_mode TEXT
    CHECK (proposed_mode IN ('live', 'local')),
  mode_change_status TEXT NOT NULL DEFAULT 'none'
    CHECK (mode_change_status IN ('none', 'pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE interview_requests DROP CONSTRAINT IF EXISTS interview_requests_status_check;
ALTER TABLE interview_requests ADD CONSTRAINT interview_requests_status_check
  CHECK (status IN ('requested', 'approved', 'scheduled', 'rejected', 'restricted', 'completed'));

ALTER TABLE interview_requests
  ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies(id) ON DELETE SET NULL;
ALTER TABLE interview_requests DROP CONSTRAINT IF EXISTS interview_requests_company_id_fkey;
ALTER TABLE interview_requests ADD CONSTRAINT interview_requests_company_id_fkey
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS qualification TEXT NOT NULL DEFAULT '';
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS certificate_filename TEXT;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS certificate_content_type TEXT;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS certificate_size_bytes INTEGER;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS certificate_file_data BYTEA;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS preferred_mode TEXT NOT NULL DEFAULT 'live';
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS proposed_mode TEXT;
ALTER TABLE interview_requests ADD COLUMN IF NOT EXISTS mode_change_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE interview_requests DROP CONSTRAINT IF EXISTS interview_requests_preferred_mode_check;
ALTER TABLE interview_requests ADD CONSTRAINT interview_requests_preferred_mode_check
  CHECK (preferred_mode IN ('live', 'local'));
ALTER TABLE interview_requests DROP CONSTRAINT IF EXISTS interview_requests_proposed_mode_check;
ALTER TABLE interview_requests ADD CONSTRAINT interview_requests_proposed_mode_check
  CHECK (proposed_mode IN ('live', 'local'));
ALTER TABLE interview_requests DROP CONSTRAINT IF EXISTS interview_requests_mode_change_status_check;
ALTER TABLE interview_requests ADD CONSTRAINT interview_requests_mode_change_status_check
  CHECK (mode_change_status IN ('none', 'pending', 'accepted', 'declined'));

CREATE TABLE IF NOT EXISTS interview_phases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES interview_requests(id) ON DELETE CASCADE,
  phase_type TEXT NOT NULL CHECK (phase_type IN ('online', 'oral', 'technical')),
  title TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('online', 'in_person')),
  starts_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
  location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled', 'dismissed')),
  score INTEGER CHECK (score >= 0),
  total_points INTEGER CHECK (total_points > 0),
  passed BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE interview_phases DROP CONSTRAINT IF EXISTS interview_phases_status_check;
ALTER TABLE interview_phases ADD CONSTRAINT interview_phases_status_check
  CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled', 'dismissed'));

ALTER TABLE interview_phases ADD COLUMN IF NOT EXISTS score INTEGER;
ALTER TABLE interview_phases ADD COLUMN IF NOT EXISTS total_points INTEGER;
ALTER TABLE interview_phases ADD COLUMN IF NOT EXISTS passed BOOLEAN;

CREATE TABLE IF NOT EXISTS question_libraries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  parent_id UUID REFERENCES question_libraries(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE question_libraries
  ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE question_libraries DROP CONSTRAINT IF EXISTS question_libraries_created_by_fkey;
ALTER TABLE question_libraries ADD CONSTRAINT question_libraries_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_id UUID NOT NULL REFERENCES question_libraries(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'short', 'long', 'code')),
  prompt TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  expected_answer TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 100),
  timer_seconds INTEGER NOT NULL DEFAULT 60 CHECK (timer_seconds BETWEEN 10 AND 7200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phase_questions (
  phase_id UUID NOT NULL REFERENCES interview_phases(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (phase_id, question_id),
  UNIQUE (phase_id, position)
);

CREATE TABLE IF NOT EXISTS assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id UUID NOT NULL REFERENCES interview_phases(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'graded', 'awaiting_review')),
  score INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  UNIQUE (phase_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS assessment_answers (
  attempt_id UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL DEFAULT '',
  is_correct BOOLEAN,
  awarded_points INTEGER NOT NULL DEFAULT 0,
  reviewed BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (attempt_id, question_id)
);

ALTER TABLE assessment_answers
  ADD COLUMN IF NOT EXISTS reviewed BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS technical_submissions (
  phase_id UUID PRIMARY KEY REFERENCES interview_phases(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_code TEXT NOT NULL CHECK (length(source_code) BETWEEN 1 AND 100000),
  archive_filename TEXT,
  archive_content_type TEXT CHECK (archive_content_type IN ('application/zip', 'application/x-zip-compressed')),
  archive_size_bytes INTEGER CHECK (archive_size_bytes BETWEEN 1 AND 10485760),
  archive_data BYTEA,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((archive_filename IS NULL AND archive_content_type IS NULL AND archive_size_bytes IS NULL AND archive_data IS NULL)
      OR (archive_filename IS NOT NULL AND archive_content_type IS NOT NULL AND archive_size_bytes IS NOT NULL AND archive_data IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS hiring_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES interview_requests(id) ON DELETE CASCADE,
  phase_id UUID NOT NULL UNIQUE REFERENCES interview_phases(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joining_date DATE,
  salary TEXT NOT NULL CHECK (length(trim(salary)) BETWEEN 1 AND 100),
  joining_mode TEXT NOT NULL CHECK (joining_mode IN ('local', 'live', 'later')),
  address TEXT NOT NULL DEFAULT '',
  document_filename TEXT,
  document_content_type TEXT CHECK (document_content_type IN ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  document_size_bytes INTEGER CHECK (document_size_bytes BETWEEN 1 AND 10485760),
  document_data BYTEA,
  response TEXT NOT NULL DEFAULT 'pending' CHECK (response IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  CHECK ((document_filename IS NULL AND document_content_type IS NULL AND document_size_bytes IS NULL AND document_data IS NULL)
      OR (document_filename IS NOT NULL AND document_content_type IS NOT NULL AND document_size_bytes IS NOT NULL AND document_data IS NOT NULL)),
  CHECK (joining_mode <> 'local' OR length(trim(address)) > 0),
  CHECK (joining_mode <> 'later' OR document_filename IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS interview_phases_request_type_idx
  ON interview_phases(request_id, phase_type);
CREATE UNIQUE INDEX IF NOT EXISTS notifications_user_event_idx
  ON notifications(user_id, event_key) WHERE event_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS interview_requests_candidate_idx
  ON interview_requests(candidate_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS interview_requests_company_idx
  ON interview_requests(company_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS company_media_company_idx
  ON company_media(company_id, created_at);
CREATE INDEX IF NOT EXISTS technical_tasks_company_idx
  ON technical_tasks(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS company_user_restrictions_user_idx
  ON company_user_restrictions(user_id, company_id);
CREATE INDEX IF NOT EXISTS interview_requests_status_idx
  ON interview_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS interview_phases_request_idx
  ON interview_phases(request_id, starts_at);
CREATE INDEX IF NOT EXISTS users_mobile_number_normalized_idx
  ON users ((regexp_replace(mobile_number, '[^0-9]', '', 'g')));
CREATE INDEX IF NOT EXISTS question_libraries_parent_idx
  ON question_libraries(parent_id);
CREATE INDEX IF NOT EXISTS question_libraries_company_idx
  ON question_libraries(company_id, name);
CREATE INDEX IF NOT EXISTS questions_library_idx
  ON questions(library_id, created_at DESC);
CREATE INDEX IF NOT EXISTS assessment_attempts_candidate_idx
  ON assessment_attempts(candidate_id, started_at DESC);
