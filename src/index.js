// Cloudflare Worker: Offloads Mizofy video playback & MP4 downloads from Render/Koyeb.
// Set Worker Environment Secret/Variable: WORKER_SECRET (must match backend WORKER_SECRET).

const ANDROID_UA =
  "dubox;4.31.0;RMX3870;android-android;16;JSbridge1.0.10;jointbridge;1.1.39;";

const ALLOWED_HOST_SUFFIXES = [
  "terabox.com",
  "terabox.app",
  "nephobox.com",
  "1024terabox.com",
  "1024tera.com",
  "teraboxcdn.com",
  "freeterabox.com",
];

function b64UrlToBytes(b64u) {
  const pad = "=".repeat((4 - (b64u.length % 4)) % 4);
  const b64 = (b64u + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Content-Type",
    "Access-Control-Expose-Headers":
      "Content-Length, Content-Range, Accept-Ranges, Content-Disposition",
    ...extra,
  };
}

async function verifyToken(token, secret) {
  if (!token || !secret) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    b64UrlToBytes(sigB64),
    enc.encode(payloadB64)
  );
  if (!ok) return null;

  const payload = JSON.parse(new TextDecoder().decode(b64UrlToBytes(payloadB64)));
  if (!payload || !payload.u) return null;
  if (payload.exp && Math.floor(Date.now() / 1000) > Number(payload.exp)) {
    return { expired: true };
  }
  const host = new URL(payload.u).hostname.toLowerCase();
  if (!ALLOWED_HOST_SUFFIXES.some((sfx) => host.endsWith(sfx))) {
    return null;
  }
  return payload;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === "/" || reqUrl.pathname === "/health") {
      return new Response(
        JSON.stringify({ ok: true, service: "mizofy-stream-worker" }),
        { headers: corsHeaders({ "Content-Type": "application/json" }) }
      );
    }

    if (reqUrl.pathname !== "/s") {
      return new Response("Not found", { status: 404, headers: corsHeaders() });
    }

    const secret = (env.WORKER_SECRET || "WORKER_SECRET").trim();
    const token = reqUrl.searchParams.get("t") || "";
    const data = await verifyToken(token, secret);
    if (!data) {
      return new Response("Invalid stream token", {
        status: 403,
        headers: corsHeaders(),
      });
    }
    if (data.expired) {
      return new Response("Stream link expired. Click the video again to refresh.", {
        status: 410,
        headers: corsHeaders(),
      });
    }

    const upHeaders = new Headers({ "User-Agent": ANDROID_UA });
    const rangeHdr = request.headers.get("Range");
    if (rangeHdr) upHeaders.set("Range", rangeHdr);

    const upstream = await fetch(data.u, {
      method: request.method === "HEAD" ? "HEAD" : "GET",
      headers: upHeaders,
      redirect: "follow",
    });

    if (upstream.status === 403 || upstream.status === 410) {
      return new Response("Upstream CDN link expired. Click the video again.", {
        status: 410,
        headers: corsHeaders(),
      });
    }

    const outHeaders = new Headers(corsHeaders());
    for (const h of [
      "Content-Type",
      "Content-Length",
      "Content-Range",
      "ETag",
      "Last-Modified",
    ]) {
      const val = upstream.headers.get(h);
      if (val) outHeaders.set(h, val);
    }
    outHeaders.set("Accept-Ranges", upstream.headers.get("Accept-Ranges") || "bytes");
    outHeaders.set("Cache-Control", "private, max-age=1800");

    const isDl = reqUrl.searchParams.get("dl") === "1";
    const filename = String(data.f || "video.mp4");
    const asciiName = filename.replace(/[^\x20-\x7E]/g, "").replace(/"/g, "") || "video.mp4";
    const dispType = isDl ? "attachment" : "inline";
    outHeaders.set(
      "Content-Disposition",
      `${dispType}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`
    );

    return new Response(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  },
};
