const ORIGIN = "anaija.vercel.app";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const target = new URL(request.url);
    target.protocol = "https:";
    target.hostname = ORIGIN;
    target.port = "";

    const upstream = new Request(target, request);
    upstream.headers.set("x-forwarded-host", incoming.hostname);

    const res = await fetch(upstream, { redirect: "manual" });
    const out = new Response(res.body, res);

    // Keep redirects on the edge hostname instead of bouncing to vercel.app
    const loc = out.headers.get("location");
    if (loc) {
      try {
        const l = new URL(loc, target);
        if (l.hostname === ORIGIN) {
          l.hostname = incoming.hostname;
          out.headers.set("location", l.toString());
        }
      } catch {}
    }
    return out;
  },
};
