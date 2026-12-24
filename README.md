# worker-js-terbox

Cloudflare Stream Worker for Mizofy TeraBox Player (offloads video playback & MP4 downloads from Render/Koyeb).

## Import into Cloudflare Workers
1. In Cloudflare Dashboard, open **Workers & Pages** -> **Create** -> **Import a repository**.
2. Select `worker-js-terbox` and click **Deploy** (no extra env variables needed; `WORKER_SECRET` defaults to `WORKER_SECRET` automatically across all worker accounts).
3. Copy the deployed `https://worker-js-terbox.<subdomain>.workers.dev` URL into your site's `/api/set/` **Cloudflare Stream Workers** pool.
