# MediQueue: complete cloud demo backend on Vercel

This is a drop-in overlay for the InnovateHack-Beta repository at the version supplied in chat (ddceac8 plus the initial Vercel status/display patch). It does not replace the UI or the local Node server. Apply on fix/cloud-deployment, not Ethan's main branch.

## 1. Install the overlay

Download MediQueue-Vercel-Patch.zip. In a VS Code terminal opened at the repository root:

    git branch --show-current
    git status

Confirm you are on fix/cloud-deployment; commit or back up unrelated changes first. The archive overwrites only the listed files. If downloaded to Downloads:

    unzip -o ~/Downloads/MediQueue-Vercel-Patch.zip
    npm test
    npm run build

The archive contains api/ (11 route handlers), cloud/ (shared handler and storage), supabase/mediqueue-demo.sql, src/useBoard.js, src/Staff.jsx, src/City.jsx, tests/cloud-api.test.mjs and this guide. Keep your existing package.json, package-lock.json, src/model.mjs, src/operations.mjs, src/handoff.mjs, gemini.mjs, server.mjs and assets. No new npm dependencies.

## 2. Create or reuse the Supabase project

Use one team-owned Supabase project, or have the project owner run the setup. In its SQL Editor, open a New query, paste the complete contents of supabase/mediqueue-demo.sql, and Run. This creates a dedicated state table without deleting existing tables or data. The table is not accessible to browser anon/authenticated roles; only Vercel's server-side credential may read/write it.

From Supabase project settings obtain the Project URL (https://PROJECT.supabase.co) and a server-side secret API key (sb_secret_...). If the project uses legacy keys, use service_role instead. Do not use the publishable/anon key. Never paste the secret in chat, source code, the frontend, a VITE_ variable or a commit.

## 3. Vercel environment variables

In innovate-hack-beta > Settings > Environment Variables, add the following to both Preview and Production. Use separate MQ_BOARD_ID values so preview testing does not reset production.

- SUPABASE_URL: project URL.
- SUPABASE_SECRET_KEY: server-only Supabase secret key. Or set SUPABASE_SERVICE_ROLE_KEY for the legacy service_role JWT instead (not both).
- MQ_BOARD_ID: mediqueue-demo-preview (Preview only) or mediqueue-demo-production (Production only).
- MQ_STAFF_SECRET: strong demo staff access code, at least 16 and at most 128 characters.
- MQ_CITY_SECRET: different strong demo city access code, at least 16 and at most 128 characters.
- GEMINI_API_KEY: optional for normal reports; needed for AI shift-handoff generation. Use your existing team-approved Gemini key.

Generate distinct random access codes privately by running 'openssl rand -hex 16' twice in your terminal. Save the output securely and enter it in Vercel. Share the role-appropriate code privately with authorized demo testers only. The old public 4-digit local PINs still work on localhost but are not accepted by the cloud handler. This is role-level demo authentication, not actual hospital identity management. All staff-code holders can select a simulated facility.

Use Vite preset / npm run build / dist. No Render, no Docker, no new Vercel project. Do not include secrets in Git.

## 4. Push the branch

    git add api cloud supabase src/useBoard.js src/Staff.jsx src/City.jsx tests/cloud-api.test.mjs VERCEL-SETUP.md
    git diff --cached --stat
    git commit -m "Migrate MediQueue demo backend to Vercel and Supabase"
    git push -u origin fix/cloud-deployment

Check Vercel Deployments for the new Preview build. Inspect the functions/build logs. If the preview was created before setting environment variables, redeploy it.

## 5. Verify BEFORE production

- Open preview /api/status and /api/display: JSON with data for six facilities.
- Open the home page: reports appear, no connection-lost warning.
- Sign in to staff using MQ_STAFF_SECRET; select Carmen. In a separate browser or private window keep the public board open.
- Change a crowd report, reload both browsers; updates should arrive within roughly 10 seconds, plus network latency.
- Sign in to City with MQ_CITY_SECRET (use a separate session if needed). Request verification of a desk and check staff receives it. A crowd update resolves the request.
- Submit simulated patient feedback and check city dashboard counts.
- Sign out; ensure staff/city routes no longer return protected data. Incorrect codes should fail.
- Test offline pending staff changes: disconnect and reconnect, verify a fresh valid revision is published; stale updates should be rejected.
- If the simulated day has passed closing hours, reset it through the city dashboard.
- Generate an AI handoff after configuring a valid Gemini key and verifying your provider model access. Missing key must not break normal facility reports.
- Verify a second device sees persistent changes. A Vercel redeploy should not erase Supabase state; the original daily demo reset behavior still applies.

When Preview checks pass, deploy the same commit to Production (e.g. promote the successful deployment with production settings or merge the reviewed branch to your fork's production branch). Ensure the production deployment uses its production environment variables, and test again in an incognito window using the production domain. Keep production publicly accessible for the patient view, but keep staff/city access codes private.

## What changed and what is still unverified

All existing API actions are implemented: status, display, login, logout, update, feedback, handoff, city/login, city/logout, city/request, city/reset. Instead of the persistent local /api/events SSE connection, the cloud UI polls its real shared state every 10 seconds. Local SSE remains unchanged. Data and hashed session tokens live in the Supabase state row. Optimistic compare-and-set protects concurrent writes and existing revision checks prevent stale staff updates. Gemini continues to use the existing server-side provider code; shared caching and rate limits reduce duplicate calls.

30 tests passed locally against uploaded sources: 25 original tests + 5 new cloud tests. The new cloud tests use a simulated database/provider and test route imports, authorization, concurrent writes, verification, feedback, reset, logout, day rollover and caching. No real Supabase or Vercel credentials were available, so hosted integration, actual Vite build, browser UI, and live Gemini model/quota must still be verified. The tests do not establish production security or medical accuracy.

This is a functional shared SIMULATED healthcare demo, not a production healthcare system. No real patient information, real availability reports, or confidential staff information. The existing demo clock advances from 10:10 AM and resets at the next Manila date or by authorized city reset. Shared role codes, global rate limits and one JSON state row are appropriate only for the team's demo; a real deployment needs individual identity, organization membership, structured audited tables, privacy and operational review.
