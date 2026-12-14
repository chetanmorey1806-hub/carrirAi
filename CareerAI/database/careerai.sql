-- CareerAI database schema (MySQL 8+)
-- Import this first, then seed.sql. WARNING: re-importing DROPS all CareerAI tables.
CREATE DATABASE IF NOT EXISTS careerai_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE careerai_db;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS users, user_tokens, student_profiles, education_details, work_experience, skills, user_skills,
  career_categories, career_skills, saved_careers, assessments, assessment_questions, assessment_results,
  assessment_answers, career_recommendations, skill_gap_analyses, learning_roadmaps, roadmap_modules, roadmap_progress,
  resumes, interview_sessions, interview_questions, interview_answers, chat_sessions, chat_history,
  project_recommendations, saved_projects, job_opportunities, saved_jobs, job_applications, notifications,
  user_activity_logs, ai_usage_logs, learning_resources, app_settings;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('student','professional','job_seeker','admin') NOT NULL DEFAULT 'student',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  email_verified_at DATETIME NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Bumped to invalidate every issued JWT',
  last_login_at DATETIME NULL,
  last_active_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role, is_active),
  KEY idx_users_active (last_active_at)
) ENGINE=InnoDB;

-- Only a SHA-256 hash of each emailed token is stored.
CREATE TABLE user_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  purpose ENUM('verify_email','reset_password') NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_token_hash (token_hash),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE student_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  phone VARCHAR(20) NULL,
  date_of_birth DATE NULL,
  gender ENUM('female','male','non_binary','other','prefer_not_to_say') NULL,
  photo_file VARCHAR(100) NULL,
  country VARCHAR(80) NULL,
  state VARCHAR(80) NULL,
  city VARCHAR(80) NULL,
  education_level ENUM('school','high_school','diploma','bachelors','masters','doctorate','other') NULL,
  qualification VARCHAR(150) NULL,
  institution VARCHAR(190) NULL,
  graduation_year SMALLINT UNSIGNED NULL,
  experience_years DECIMAL(4,1) NULL,
  current_job_role VARCHAR(120) NULL,
  interests JSON NULL,
  hobbies JSON NULL,
  career_goals TEXT NULL,
  preferred_industry VARCHAR(80) NULL,
  preferred_location VARCHAR(120) NULL,
  expected_salary VARCHAR(60) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE education_details (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  institution VARCHAR(190) NOT NULL,
  degree VARCHAR(150) NOT NULL,
  field_of_study VARCHAR(150) NULL,
  start_year SMALLINT UNSIGNED NULL,
  end_year SMALLINT UNSIGNED NULL,
  grade VARCHAR(30) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_edu_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE work_experience (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  company VARCHAR(190) NOT NULL,
  job_title VARCHAR(150) NOT NULL,
  start_date DATE NULL,
  end_date DATE NULL COMMENT 'NULL = current role',
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_exp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE skills (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type ENUM('technical','soft') NOT NULL DEFAULT 'technical',
  category VARCHAR(60) NOT NULL DEFAULT 'General',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_skills_name (name),
  KEY idx_skills_type (type, category)
) ENGINE=InnoDB;

CREATE TABLE user_skills (
  user_id INT UNSIGNED NOT NULL,
  skill_id INT UNSIGNED NOT NULL,
  level TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '1 beginner, 2 intermediate, 3 advanced',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, skill_id),
  KEY idx_us_skill (skill_id),
  CONSTRAINT ck_us_level CHECK (level BETWEEN 1 AND 3),
  CONSTRAINT fk_us_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_us_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE career_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  industry VARCHAR(80) NOT NULL,
  interest_area VARCHAR(40) NOT NULL COMMENT 'Matches an interest assessment category',
  qualifications TEXT NULL,
  opportunities TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_career_title (title),
  KEY idx_career_industry (industry)
) ENGINE=InnoDB;

CREATE TABLE career_skills (
  career_id INT UNSIGNED NOT NULL,
  skill_id INT UNSIGNED NOT NULL,
  required_level TINYINT UNSIGNED NOT NULL DEFAULT 2,
  importance TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1 useful, 2 important, 3 core',
  PRIMARY KEY (career_id, skill_id),
  KEY idx_cs_skill (skill_id),
  CONSTRAINT ck_cs CHECK (required_level BETWEEN 1 AND 3 AND importance BETWEEN 1 AND 3),
  CONSTRAINT fk_cs_career FOREIGN KEY (career_id) REFERENCES career_categories(id) ON DELETE CASCADE,
  CONSTRAINT fk_cs_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE saved_careers (
  user_id INT UNSIGNED NOT NULL,
  career_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, career_id),
  CONSTRAINT fk_sc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sc_career FOREIGN KEY (career_id) REFERENCES career_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE assessments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  type ENUM('aptitude','technical','interest','personality') NOT NULL,
  description TEXT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_assessment_title (title),
  KEY idx_assessment_type (type, is_active)
) ENGINE=InnoDB;

CREATE TABLE assessment_questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  category VARCHAR(60) NOT NULL,
  question_text TEXT NOT NULL,
  options JSON NOT NULL COMMENT 'Array of option strings',
  correct_option TINYINT UNSIGNED NULL COMMENT '0-based; NULL for interest/personality rating scales',
  explanation TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_q_assessment (assessment_id, is_active, category),
  CONSTRAINT fk_q_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- One row per attempt. The question set is frozen when the attempt starts.
CREATE TABLE assessment_results (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  assessment_id INT UNSIGNED NOT NULL,
  status ENUM('in_progress','completed','expired') NOT NULL DEFAULT 'in_progress',
  question_ids JSON NOT NULL,
  score DECIMAL(5,2) NULL COMMENT 'Percent correct; NULL for interest/personality',
  correct_count SMALLINT UNSIGNED NULL,
  total_questions SMALLINT UNSIGNED NOT NULL,
  category_scores JSON NULL,
  suggestions JSON NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  KEY idx_ar_user (user_id, status, completed_at),
  KEY idx_ar_assessment (assessment_id),
  CONSTRAINT fk_ar_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE assessment_answers (
  result_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  selected_option TINYINT UNSIGNED NULL,
  is_correct TINYINT(1) NULL,
  PRIMARY KEY (result_id, question_id),
  KEY idx_aa_question (question_id),
  CONSTRAINT fk_aa_result FOREIGN KEY (result_id) REFERENCES assessment_results(id) ON DELETE CASCADE,
  CONSTRAINT fk_aa_question FOREIGN KEY (question_id) REFERENCES assessment_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE career_recommendations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  career_id INT UNSIGNED NOT NULL,
  batch_id CHAR(36) NOT NULL COMMENT 'Groups the top 5 of one run',
  rank_position TINYINT UNSIGNED NOT NULL,
  match_score TINYINT UNSIGNED NOT NULL COMMENT 'Indicative 0-100, computed by the rules engine',
  score_breakdown JSON NOT NULL,
  details JSON NOT NULL,
  source ENUM('rules','ai') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cr_batch (batch_id, rank_position),
  KEY idx_cr_user (user_id, created_at),
  CONSTRAINT fk_cr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cr_career FOREIGN KEY (career_id) REFERENCES career_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE skill_gap_analyses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  career_id INT UNSIGNED NOT NULL,
  readiness TINYINT UNSIGNED NOT NULL,
  result JSON NOT NULL,
  source ENUM('rules','ai') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sga_user (user_id, career_id, created_at),
  CONSTRAINT fk_sga_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sga_career FOREIGN KEY (career_id) REFERENCES career_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE learning_roadmaps (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(190) NOT NULL,
  target_role VARCHAR(120) NOT NULL,
  level ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
  hours_per_week TINYINT UNSIGNED NOT NULL DEFAULT 10,
  summary TEXT NULL,
  duration_weeks SMALLINT UNSIGNED NOT NULL,
  previous_roadmap_id INT UNSIGNED NULL COMMENT 'Set when regenerated from an older roadmap',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_lr_user (user_id, created_at),
  CONSTRAINT fk_lr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_prev FOREIGN KEY (previous_roadmap_id) REFERENCES learning_roadmaps(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- One row per trackable topic, grouped into phases.
CREATE TABLE roadmap_modules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  roadmap_id INT UNSIGNED NOT NULL,
  phase_number TINYINT UNSIGNED NOT NULL,
  phase_title VARCHAR(190) NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  topic VARCHAR(190) NOT NULL,
  content JSON NOT NULL,
  estimated_hours SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  UNIQUE KEY uq_rm_position (roadmap_id, position),
  CONSTRAINT fk_rm_roadmap FOREIGN KEY (roadmap_id) REFERENCES learning_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE roadmap_progress (
  module_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (module_id, user_id),
  KEY idx_rp_user (user_id, completed_at),
  CONSTRAINT fk_rp_module FOREIGN KEY (module_id) REFERENCES roadmap_modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE resumes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  original_name VARCHAR(190) NOT NULL,
  stored_name VARCHAR(100) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  extracted_text MEDIUMTEXT NULL,
  score TINYINT UNSIGNED NULL,
  analysis JSON NULL,
  analysis_source ENUM('rules','ai') NULL,
  analyzed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_resume_file (stored_name),
  KEY idx_resume_user (user_id, created_at),
  CONSTRAINT fk_resume_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE interview_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  career_role VARCHAR(120) NOT NULL,
  experience_level ENUM('fresher','junior','mid','senior') NOT NULL,
  interview_type ENUM('technical','hr','behavioral','coding') NOT NULL,
  status ENUM('in_progress','completed') NOT NULL DEFAULT 'in_progress',
  overall_score TINYINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  KEY idx_is_user (user_id, created_at),
  CONSTRAINT fk_is_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE interview_questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  question_text TEXT NOT NULL,
  focus_area VARCHAR(120) NULL,
  UNIQUE KEY uq_iq_position (session_id, position),
  CONSTRAINT fk_iq_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE interview_answers (
  question_id INT UNSIGNED PRIMARY KEY,
  answer_text TEXT NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  feedback JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ia_question FOREIGN KEY (question_id) REFERENCES interview_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE chat_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_chat_user (user_id, updated_at),
  CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE chat_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  role ENUM('user','assistant') NOT NULL,
  content MEDIUMTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ch_session (session_id, id),
  CONSTRAINT fk_ch_session FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE project_recommendations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(190) NOT NULL,
  description TEXT NOT NULL,
  difficulty ENUM('beginner','intermediate','advanced') NOT NULL,
  category VARCHAR(80) NOT NULL,
  details JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pr_user (user_id, created_at),
  CONSTRAINT fk_pr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE saved_projects (
  user_id INT UNSIGNED NOT NULL,
  project_id INT UNSIGNED NOT NULL,
  status ENUM('saved','in_progress','completed') NOT NULL DEFAULT 'saved',
  progress TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, project_id),
  CONSTRAINT ck_sp_progress CHECK (progress <= 100),
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_project FOREIGN KEY (project_id) REFERENCES project_recommendations(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE job_opportunities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type ENUM('job','internship') NOT NULL DEFAULT 'job',
  title VARCHAR(190) NOT NULL,
  company VARCHAR(190) NOT NULL,
  company_about TEXT NULL,
  company_website VARCHAR(500) NULL,
  location VARCHAR(150) NOT NULL,
  work_mode ENUM('onsite','remote','hybrid') NOT NULL DEFAULT 'onsite',
  experience_level ENUM('fresher','junior','mid','senior') NOT NULL DEFAULT 'fresher',
  salary_text VARCHAR(100) NULL,
  description TEXT NOT NULL,
  skills JSON NULL COMMENT 'Array of skill names',
  apply_url VARCHAR(500) NOT NULL,
  deadline DATE NULL,
  status ENUM('draft','published','closed') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_job_list (status, type, created_at),
  KEY idx_job_filter (experience_level, location)
) ENGINE=InnoDB;

CREATE TABLE saved_jobs (
  user_id INT UNSIGNED NOT NULL,
  job_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, job_id),
  CONSTRAINT fk_sj_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sj_job FOREIGN KEY (job_id) REFERENCES job_opportunities(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Self-reported tracker. CareerAI never submits applications itself.
CREATE TABLE job_applications (
  user_id INT UNSIGNED NOT NULL,
  job_id INT UNSIGNED NOT NULL,
  status ENUM('applied','interviewing','offer','rejected','withdrawn') NOT NULL DEFAULT 'applied',
  notes VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, job_id),
  CONSTRAINT fk_ja_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ja_job FOREIGN KEY (job_id) REFERENCES job_opportunities(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  type ENUM('recommendation','assessment','roadmap','learning','interview','job','announcement') NOT NULL,
  title VARCHAR(190) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  link VARCHAR(255) NULL,
  read_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, read_at, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_activity_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  action VARCHAR(60) NOT NULL,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ual_user (user_id, created_at),
  CONSTRAINT fk_ual_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE ai_usage_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  feature VARCHAR(40) NOT NULL,
  model VARCHAR(80) NOT NULL,
  prompt_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  output_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  duration_ms INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('success','error','invalid_response') NOT NULL,
  error_message VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ai_created (created_at),
  KEY idx_ai_user (user_id, created_at),
  CONSTRAINT fk_ai_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE learning_resources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(190) NOT NULL,
  provider VARCHAR(120) NOT NULL,
  url VARCHAR(500) NOT NULL,
  type ENUM('course','documentation','tutorial','practice','video','book') NOT NULL DEFAULT 'course',
  level ENUM('beginner','intermediate','advanced','all') NOT NULL DEFAULT 'all',
  skill_id INT UNSIGNED NULL,
  is_free TINYINT(1) NOT NULL DEFAULT 1,
  is_approved TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Only approved links are shown to users',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_lres (is_approved, skill_id),
  CONSTRAINT fk_lres_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE app_settings (
  setting_key VARCHAR(60) PRIMARY KEY,
  setting_value VARCHAR(1000) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
INSERT INTO app_settings VALUES
 ('registration_enabled','true',NOW()), ('ai_enabled','true',NOW()), ('ai_daily_limit','40',NOW());
