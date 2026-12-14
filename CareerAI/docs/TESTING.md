# Testing

## Automated API tests

The suite starts the real Express app against a real MySQL database. A local stand-in replaces the Gemini service, so no key is used. **It erases the test database on every run**, and refuses any name that does not end in `_test`.

```sql
CREATE DATABASE careerai_test;
GRANT ALL PRIVILEGES ON careerai_test.* TO 'careerai'@'localhost';
```

```bash
cd server
TEST_DB_USER=careerai TEST_DB_PASSWORD=your_password npm test
```

Covered: registration, login, cookies and mobile tokens, forged tokens, CSRF, roles, password reset, profile CRUD, photo and resume validation, assessment scoring and timing, career matching, AI validation and fallback, roadmaps and PDF, interviews, chat isolation, projects, jobs, admin CRUD, CSV safety, account deletion.

## Postman

Import `CareerAI.postman_collection.json`, set `baseUrl`, then run **Register** or **Login**. Postman keeps the session cookie. Set the collection variables `assessmentId`, `roadmapId` and so on from earlier responses.

## Manual checklist

Run this before each release, with a real Gemini key.

- [ ] Register, open the verification link, sign out, sign in
- [ ] Forgot password: the link arrives, works once, and signs out other devices
- [ ] A student cannot open `/admin`
- [ ] Complete a profile and all four assessments; let one timer run out
- [ ] Career matches: five results, AI explanations read sensibly
- [ ] Skill gap, then raise a skill and analyse again
- [ ] Generate a roadmap, complete a topic, download the PDF, generate an update
- [ ] Upload a real PDF and a real DOCX resume; try a scanned PDF and a 6 MB file
- [ ] Finish one interview of each type
- [ ] Chat: new session, history, copy, delete; ask something off-topic
- [ ] Project ideas: save, change progress, complete
- [ ] Admin: add, edit and delete one record in every module; export a CSV
- [ ] Publish a job and confirm that a user with a matching skill is notified
- [ ] Dark mode, keyboard-only navigation, and a 360 px wide screen
- [ ] Android: sign in, stay signed in after restart, back button, resume upload, PDF share, airplane mode
