# NASU AI Cloud Deployment (Render.com Free Tier — No Credit Card)

Dockerized 24/7 runtime for **NASU AI** (`@nasu_instinct_ai_bot`) and its **Admin Bot** (`@nasu_instinct_ai_admin_bot`), pre-loaded with the CVS Knowledge Vault (`data/nasu.sqlite`), 14-group schedule engine, 20 study playlists, and 6-tier free AI routing.

## Deploy in 3 Steps (Zero Credit Card)

1. Push this `bot/` directory to a **Private** GitHub repository (`.gitignore` already excludes `.env`, logs, and temp files).
2. On [render.com](https://render.com), click **New + -> Web Service**, connect your private repo, pick the **Free** plan, and paste the keys from your local `.env` using **Add from .env** in Render Environment Variables.
3. Once deployed, copy `https://<your-service>.onrender.com/health` and add an automated HTTP GET ping every **10 minutes** on [cron-job.org](https://cron-job.org) (free) so Render stays awake 24/7 within the 750 free monthly hours.
