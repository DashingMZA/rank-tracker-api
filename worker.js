// Cloudflare Workers entry point for rank-tracker-api.
//
// Wraps the same Express app used locally (index.js) so it can run on
// the Workers runtime. Requires the `nodejs_compat` compatibility flag
// (see wrangler.toml). The port is an internal routing detail only —
// the Worker is reached at its *.workers.dev URL, not on port 3000.
//
// SERPAPI_API_KEY must be set as a Cloudflare secret (`wrangler
// secret put SERPAPI_API_KEY`) or in `.dev.vars` for local dev:
// searchengine.js exits at import time if the key is missing.
import { httpServerHandler } from "cloudflare:node";
import { app } from "./index.js";

app.listen(3000);

export default httpServerHandler({ port: 3000 });
