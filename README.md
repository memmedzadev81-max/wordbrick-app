<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/cf2b2293-c75a-4202-8989-b07952a1d8af

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
4. Production build:
   `npm run build` and then `npm start` (serves the built `dist` folder)

Optional settings (`GEMINI_MODEL`, `AI_RATE_LIMIT`, `PORT`) are described in `.env.example`.

## Deploy to Netlify

The project is ready for Netlify (`netlify.toml` is included):

- The frontend is built with `npm run build` and served from `dist`.
- The AI API (`/api/health`, `/api/gemini/*`) runs as a Netlify Function (`netlify/functions/api.mts`), which uses the same route code as the local server (`api/routes.ts`).
- Add `GEMINI_API_KEY` in **Site configuration → Environment variables** on Netlify, then redeploy.
