// Vercel serverless entry point for rank-tracker-api.
//
// Vercel treats files under api/ as Serverless Functions, so this thin
// adapter re-exports the Express app from index.js. vercel.json rewrites
// every request to /api, so the same app serves both the Web UI (via
// express.static) and POST /api/rankings. No `app.listen()` here —
// Vercel runs the exported app as a Function.
//
// SERPAPI_API_KEY must be set in the Vercel project (Settings ->
// Environment Variables): searchengine.js exits at import time if the
// key is missing, so a deployment without it will fail to start.
import { app } from "../index.js";

export default app;
