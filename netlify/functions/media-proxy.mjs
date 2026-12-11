// Same-origin copy of cover art / audio, so the share card canvas is not blocked by CORS.
const ALLOWED = /(^|\.)(saavncdn\.com|ytimg\.com|googleusercontent\.com|ggpht\.com)$/i;
const ok = (u) => { try { const x = new URL(u); return x.protocol === "https:" && ALLOWED.test(x.hostname); } catch { return false; } };

export default async (req) => {
  const url = new URL(req.url).searchParams.get("u");
  if (!ok(url)) return new Response("Not allowed", { status: 400 });
  const res = await fetch(url);
  if (!res.ok || !ok(res.url)) return new Response("Fetch failed", { status: 502 });
  return new Response(res.body, {
    headers: { "Content-Type": res.headers.get("content-type") || "application/octet-stream", "Cache-Control": "public, max-age=86400" },
  });
};
