# CareerAI

Discover Your Future. Build Your Career.

A career guidance platform for students, job seekers and professionals: assessments, explainable career matching, skill-gap analysis, learning roadmaps, resume review, interview practice, an AI assistant, project ideas, a job board and an admin panel.

**Stack:** React 19, Vite, Tailwind CSS 4, MUI 9 | Node.js, Express 5 | MySQL 8 | Google Gemini | Capacitor 8 (Android)

## Run it locally

You need Node.js 20 or newer and MySQL 8 or newer.

**Quick start on Linux:** `./run-local.sh` creates a separate MySQL instance on port 3307, writes `server/.env`, and starts everything at http://localhost:5173. Its data is in `~/tmp/careerai-mysql`; do not delete that folder. Then run `npm run create-admin` in `server`. To use your own MySQL instead, follow the steps below.

**1. Create a database user** (in `sudo mysql` or phpMyAdmin; choose your own password)

```sql
CREATE DATABASE careerai_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'careerai'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON careerai_db.* TO 'careerai'@'localhost';
```

**2. Start the API**

```bash
cd server
npm install
cp .env.example .env        # fill in DB_PASSWORD, JWT_SECRET and GEMINI_API_KEY
npm run db:setup            # imports database/careerai.sql and database/seed.sql
npm run create-admin        # creates the first administrator
npm run dev                 # http://localhost:5000/api
```

Generate `JWT_SECRET` with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Get a Gemini key from [Google AI Studio](https://aistudio.google.com/apikey).

With phpMyAdmin you can import `database/careerai.sql` and then `database/seed.sql` instead of running `db:setup`. Importing `careerai.sql` again erases all CareerAI data.

**3. Start the website** (second terminal)

```bash
cd client
npm install
npm run dev                 # http://localhost:5173
```

Administrators sign in at `/admin/login`. Without SMTP settings, verification and reset links are printed in the API terminal.

## What works without a Gemini key

| Works | Needs the key |
| --- | --- |
| Assessments, career matching, skill-gap comparison, resume checklist, jobs, admin panel | Roadmaps, interviews, project ideas, chat, and the written AI advice added to matching, skill gap and resume results |

## How match scores work

Scores are calculated in [matcher.js](server/services/career/matcher.js), not by the AI. Factors: skills 45%, interests 25%, education 10%, test results 10%, goals and preferences 10%. Factors with no data are left out, and the total is reduced when evidence is thin. The AI only explains the result. Work-style answers are never scored. Scores are indicative and are not a probability of employment.

## Project layout

```
client/src    components, pages, context, hooks, services, routes, utils
client/android  Android Studio project
server        config, middleware, routes, controllers, models, services (ai, career), scripts, tests
database      careerai.sql (schema), seed.sql (careers, skills, questions, resources)
docs          API.md, TESTING.md, DEPLOYMENT.md, CareerAI.postman_collection.json
```

Five tables were added to the 30 in the specification: `user_tokens`, `career_skills`, `saved_careers`, `skill_gap_analyses` and `app_settings`.

## Security

- Browser sessions use an HttpOnly, SameSite cookie. The Android app uses a bearer token encrypted with the Android Keystore.
- Role and account status are read from the database on every request. Public registration cannot create an admin.
- Every query is parameterised, and every user record is loaded by owner.
- Uploads are checked by extension, signature and size, stored outside any public folder, and served only to their owner.
- User text is sent to Gemini as delimited data, never as instructions. The model has no tools, and its output is checked against a JSON Schema. Names, emails and phone numbers are not added to prompts, and emails and phone numbers are removed from resume text.
- Helmet, CORS allow-list, rate limits, per-user daily AI limit, CSRF header.

## Not included

Voice interviews, Android push notifications, emailed notifications (only verification and reset emails are sent) and automatic job feeds. Listings are added by an administrator.
