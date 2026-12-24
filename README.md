# worker-js-terbox

Cloudflare Stream Worker for Mizofy TeraBox Player (offloads video playback & MP4 downloads from Render/Koyeb).

## Import into Cloudflare Workers
1. In Cloudflare Dashboard, open **Workers & Pages** -> **Create** -> **Import a repository**.
2. Select `worker-js-terbox` (`wrangler.toml` and `src/index.js` are already configured).
3. After deploy, go to **Settings -> Variables and Secrets** and add `WORKER_SECRET` matching your backend `WORKER_SECRET`.
4. Copy the deployed `https://worker-js-terbox.<subdomain>.workers.dev` URL into your site's `/api/set/` **Cloudflare Stream Workers** pool.
