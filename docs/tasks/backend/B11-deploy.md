# B11 — Live deploy: MongoDB Atlas + Render (with Adarsh)

**Depends on:** B10 merged · **Do this together with Adarsh on a call** (he deploys the web app on Vercel at the same time).

No code changes are expected. If a code change is needed, open a PR `feat/B11-deploy-fixes`.
**Never paste connection strings or keys into the repo, chat logs, or PRs.**

## 1. MongoDB Atlas (free)
1. https://cloud.mongodb.com → create a free **M0** cluster, region **Mumbai (ap-south-1)**.
2. Database Access → add user `blood_app` with a generated password (save it in your password manager).
3. Network Access → add `0.0.0.0/0` (Render's IPs change; fine for a prototype).
4. Connect → Drivers → copy the URI, set database name `blood`:
   `mongodb+srv://blood_app:<password>@<cluster>.mongodb.net/blood?retryWrites=true&w=majority`

## 2. Render (free web service)
1. https://render.com → New → **Web Service** → connect GitHub repo `kushagra31-coder/voice-first`.
2. Settings:
   - Runtime: **Docker**
   - Dockerfile path: `apps/api/Dockerfile`
   - Docker build context: `.` (repo root)
   - Branch: `main`
   - Instance: Free
   - Health check path: `/api/health`
3. Environment variables:
   | Key | Value |
   |---|---|
   | `MONGO_URL` | Atlas URI from step 1 |
   | `CORS_ORIGIN` | the Vercel URL Adarsh gives you, e.g. `https://voice-first.vercel.app` |
   | `PUBLIC_WEB_URL` | same Vercel URL |
   | `SEED_ON_START` | `true` |
   | `AUTO_VERIFY` | `true` |
   | `DEMO_AUTO_ACCEPT` | `false` |
4. Deploy. Copy the service URL, e.g. `https://voice-first-api.onrender.com`, and send it to Adarsh (he sets `NEXT_PUBLIC_API_URL` on Vercel and redeploys).

## 3. Verify
```bash
curl -s https://<render-url>/api/health          # {"ok":true,"db":"up"}
curl -s https://<render-url>/api/config
curl -s -X POST https://<render-url>/api/demo/reset
```
Then on a **phone** (mobile data, not Wi-Fi): open the Vercel URL → mic and GPS permission prompts appear → full demo flow works.

## Notes
- Render free instances sleep after ~15 min idle; first request then takes ~50 s. **Open `/api/health` 2 minutes before recording the video or before judging starts.**
- Socket.io works on Render (WebSockets supported).

## Done when
- [ ] health + config OK on Render
- [ ] Vercel web talks to Render API (no CORS errors in browser console)
- [ ] full flow works on a real phone over HTTPS
- [ ] URLs posted in team chat
