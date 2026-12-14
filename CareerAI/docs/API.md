# API reference

Base URL: `http://localhost:5000/api`. Import `CareerAI.postman_collection.json` to try every call.

## Conventions

- **Success:** `{ "success": true, "data": ... }`
- **Error:** `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { "email": "Enter a valid email" } } }`
- **Browser sign-in:** login sets an HttpOnly cookie. Every POST, PUT and DELETE must send `X-Requested-With: CareerAI`.
- **Mobile sign-in:** send `X-Client-Type: mobile` to login. The response contains `token`; send it as `Authorization: Bearer <token>`.
- **Paged lists** accept `page` and `limit`, and return `items`, `total`, `page`, `limit`, `pages`.

| Status | Meaning |
| --- | --- |
| 401 | Not signed in, or session expired |
| 403 | Role not allowed, or missing CSRF header |
| 404 | Not found, or belongs to someone else |
| 409 | Conflict, such as a duplicate or an attempt already submitted |
| 422 | Invalid input; see `details` |
| 429 | Rate limit or daily AI limit |
| 502, 503 | AI failed, or AI is not configured |

## Examples

`POST /auth/login`
```json
{ "email": "asha@example.com", "password": "Passw0rd1" }
```
```json
{ "success": true, "data": { "user": { "id": 1, "full_name": "Asha Patil", "email": "asha@example.com", "role": "student", "email_verified": false } } }
```

`POST /career/recommend` returns the top five matches. `notice` is present when AI was unavailable and the rules-based text was used.
```json
{ "success": true, "data": { "items": [ {
  "id": 1, "career_id": 3, "title": "Frontend Developer", "rank_position": 1, "match_score": 54, "source": "ai",
  "score_breakdown": [ { "factor": "skills", "score": 15, "weight": 45 } ],
  "details": { "explanation": "...", "missing_skills": ["CSS"], "resources": [], "next_steps": ["..."] }
} ] } }
```

`POST /assessments/1/start` returns `attempt_id`, `seconds_left` and `questions`, without correct answers. Send the same `attempt_id` to `submit`.

## Endpoints

### Auth

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/auth/register` | `{"full_name": "Asha Patil", "email": "asha@example.com", "password": "Passw0rd1", "role": "student"}` |
| POST | `/auth/login` | `{"email": "asha@example.com", "password": "Passw0rd1"}` |
| POST | `/auth/admin/login` | `{"email": "admin@example.com", "password": "your_password"}` |
| GET | `/auth/me` |  |
| PUT | `/auth/password` | `{"current_password": "Passw0rd1", "password": "NewPassw0rd1"}` |
| POST | `/auth/forgot-password` | `{"email": "asha@example.com"}` |
| POST | `/auth/reset-password` | `{"token": "64-character token", "password": "NewPassw0rd1"}` |
| POST | `/auth/verify-email` | `{"token": "64-character token"}` |
| POST | `/auth/resend-verification` | `{"email": "asha@example.com"}` |
| POST | `/auth/logout` |  |

### Profile

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/profile` |  |
| PUT | `/profile` | `{"country": "India", "city": "Pune", "education_level": "bachelors", "qualification": "BCA", "interests": ["Technology"], "career_goals": "Become a frontend developer"}` |
| POST | `/profile/skills` | `{"skills": [{"skill_id": 1, "level": 2}]}` |
| POST | `/profile/education` | `{"institution": "Example College", "degree": "BCA", "start_year": 2022, "end_year": 2025}` |
| PUT | `/profile/education/:entryId` | `{"institution": "Example College", "degree": "BCA"}` |
| DELETE | `/profile/education/:entryId` |  |
| POST | `/profile/experience` | `{"company": "Example Ltd", "job_title": "Intern", "start_date": "2025-01-01"}` |
| PUT | `/profile/experience/:entryId` | `{"company": "Example Ltd", "job_title": "Intern"}` |
| DELETE | `/profile/experience/:entryId` |  |
| GET | `/profile/photo` |  |
| POST | `/profile/photo` | file field `photo` |
| DELETE | `/profile` | `{"password": "Passw0rd1"}` |

### Dashboard and notifications

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/dashboard` |  |
| GET | `/notifications?page=1` |  |
| PUT | `/notifications/read-all` |  |
| PUT | `/notifications/:notificationId/read` |  |
| DELETE | `/notifications/:notificationId` |  |

### Assessments

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/assessments` |  |
| GET | `/assessments/:assessmentId` |  |
| POST | `/assessments/:assessmentId/start` |  |
| POST | `/assessments/:assessmentId/submit` | `{"attempt_id": 1, "answers": [{"question_id": 1, "selected_option": 2}]}` |
| GET | `/assessments/results` |  |
| GET | `/assessments/results/:resultId` |  |

### Careers and skills

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/career/categories` |  |
| GET | `/career/categories/:careerId` |  |
| POST | `/career/categories/:careerId/save` |  |
| DELETE | `/career/categories/:careerId/save` |  |
| POST | `/career/recommend` |  |
| GET | `/career/recommendations` |  |
| GET | `/skills` |  |
| POST | `/skills/analyze` | `{"career_id": 3}` |
| GET | `/skills/analyses` |  |

### Roadmaps

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/roadmaps/generate` | `{"target_role": "React Developer", "level": "beginner", "hours_per_week": 10}` |
| GET | `/roadmaps` |  |
| GET | `/roadmaps/:roadmapId` |  |
| PUT | `/roadmaps/:roadmapId/progress` | `{"module_id": 1, "completed": true}` |
| GET | `/roadmaps/:roadmapId/pdf` |  |
| DELETE | `/roadmaps/:roadmapId` |  |

### Resumes

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/resumes/upload` | file field `resume` |
| POST | `/resumes/analyze` | `{"resume_id": 1, "target_career_id": 3}` |
| GET | `/resumes` |  |
| GET | `/resumes/template` |  |
| GET | `/resumes/:resumeId/file` |  |
| DELETE | `/resumes/:resumeId` |  |

### Interviews

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/interviews/start` | `{"career_role": "Frontend Developer", "experience_level": "fresher", "interview_type": "technical"}` |
| POST | `/interviews/answer` | `{"question_id": 1, "answer": "My answer"}` |
| GET | `/interviews/history` |  |
| GET | `/interviews/:interviewId` |  |
| DELETE | `/interviews/:interviewId` |  |

### Chat

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/chat` | `{"message": "What should I learn after JavaScript?", "session_id": null}` |
| GET | `/chat/sessions` |  |
| GET | `/chat/:sessionId` |  |
| DELETE | `/chat/:sessionId` |  |

### Projects

| Method | Path | Example body |
| --- | --- | --- |
| POST | `/projects/generate` | `{"goal": "Frontend Developer", "difficulty": "beginner"}` |
| GET | `/projects` |  |
| PUT | `/projects/:projectId` | `{"status": "in_progress", "progress": 40}` |
| DELETE | `/projects/:projectId` |  |

### Jobs

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/jobs?search=developer&skills=react&page=1` |  |
| GET | `/jobs/:jobId` |  |
| POST | `/jobs/save` | `{"job_id": 1, "saved": true}` |
| GET | `/jobs/saved` |  |
| PUT | `/jobs/:jobId/application` | `{"status": "applied", "notes": "Applied on company site"}` |
| GET | `/jobs/applications` |  |

### Admin

| Method | Path | Example body |
| --- | --- | --- |
| GET | `/admin/dashboard` |  |
| GET | `/admin/users?search=&role=student&page=1` |  |
| GET | `/admin/users/:userId` |  |
| PUT | `/admin/users/:userId` | `{"full_name": "Asha Patil", "role": "student", "is_active": true}` |
| DELETE | `/admin/users/:userId` |  |
| GET | `/admin/careers` |  |
| GET | `/admin/careers/export` |  |
| POST | `/admin/careers` | `{"title": "Game Designer", "description": "Designs games", "industry": "Games", "interest_area": "Design", "skills": [{"skill_id": 1, "required_level": 2, "importance": 3}]}` |
| PUT | `/admin/careers/:careerId` | `{"title": "Game Designer", "description": "Designs games", "industry": "Games", "interest_area": "Design"}` |
| DELETE | `/admin/careers/:careerId` |  |
| GET | `/admin/roadmaps` |  |
| DELETE | `/admin/roadmaps/:roadmapId` |  |
| GET | `/admin/ai-usage` |  |
| GET | `/admin/notifications` |  |
| POST | `/admin/notifications` | `{"title": "New feature", "message": "Try interview practice", "link": "/app/interviews", "role": "student"}` |
| GET | `/admin/reports/users?format=csv` |  |
| GET | `/admin/settings` |  |
| PUT | `/admin/settings` | `{"ai_daily_limit": 40, "ai_enabled": true, "registration_enabled": true}` |

`/admin/careers` shows the pattern shared by `/admin/skills`, `/admin/assessments`, `/admin/questions`, `/admin/resources` and `/admin/jobs` (including internships): list, `/export`, create, update and delete. Reports: `users`, `assessments`, `recommendations`, `skills`, `ai_usage`.
