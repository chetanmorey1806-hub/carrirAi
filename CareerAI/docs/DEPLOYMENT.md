# Deployment

## 1. GitHub

```bash
cd CareerAI
git init && git add . && git commit -m "CareerAI"
git remote add origin https://github.com/<you>/careerai.git
git branch -M main && git push -u origin main
```

`.env` files, uploads and signing keys are already in `.gitignore`. Check `git status` before the first push.

## 2. Database

Create a managed MySQL 8 database. From your computer, put its details in `server/.env` with `DB_SSL=true`, then run `npm run db:setup` and `npm run create-admin` once. Turn on automatic backups.

## 3. API

Use any host that runs Node.js 20+ and offers a **persistent disk**. Uploaded files are stored in `server/uploads`, so a host with temporary storage would lose them on every deploy.

- Root directory `server`, build `npm ci --omit=dev`, start `npm start`, health check `/api/health`
- Environment: everything in `.env.example`, with

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | a new random value, different from development |
| `DB_SSL` | `true` |
| `CLIENT_URL` | `https://www.example.com` |
| `CORS_ORIGINS` | `https://www.example.com,https://localhost` (the second is the Android app) |
| `TRUST_PROXY` | `1` behind one proxy; needed for correct rate limiting |
| `SMTP_*`, `MAIL_FROM` | your email provider; required in production |
| `REQUIRE_EMAIL_VERIFICATION` | `true` recommended |

Logs go to standard output, so use your host's log viewer. Run a single instance: rate limits are kept in memory.

## 4. Website

Deploy `client` to Vercel, Netlify or similar: build `npm run build`, output `dist`.

**Recommended:** serve the API from the same site, so the session cookie is first-party. On Vercel, replace `client/vercel.json` with this, using your API address and leave `VITE_API_URL` empty:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://api.example.com/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Alternatively set `VITE_API_URL=https://api.example.com/api`. Keep `COOKIE_SAMESITE=lax` if both are on `example.com`. If they are on unrelated domains, use `none`, but some browsers block such cookies.

Add the custom domain in the host's settings, create the DNS record it shows, and wait for its HTTPS certificate.

## 5. Android

Install [Android Studio](https://developer.android.com/studio), which includes the SDK and Java.

```bash
cd client
cp .env.android.example .env.android   # VITE_API_URL=https://api.example.com/api
npm run android:sync                   # builds the site and copies it into the Android project
npm run android:open
```

The build stops if the URL is missing, not HTTPS, or points to localhost. Run `android:sync` after every web change.

- **Debug APK:** Build > Build APK(s), or `cd android && ./gradlew assembleDebug`. Output: `android/app/build/outputs/apk/debug/`
- **Signed AAB or release APK:** Build > Generate Signed App Bundle or APK, create a keystore, choose *release*. Keep the keystore and its password backed up and out of Git, because updates need the same key.
- **Before each Play Store upload**, raise `versionCode` and `versionName` in `android/app/build.gradle`. Choose your own `appId` in `capacitor.config.json` and `applicationId` before the first upload; it cannot be changed later.

The Play Store also needs a privacy policy and a Data safety form. State that profile and resume content is sent to Google Gemini.

## After deployment

- [ ] `/api/health` responds over HTTPS
- [ ] Register, sign in, refresh: still signed in
- [ ] Reset email arrives
- [ ] Admin > Settings shows Gemini and email as configured
- [ ] Admin > Resources: review links awaiting approval
