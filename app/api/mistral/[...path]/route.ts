// Forwards requests to the Mistral API with the user's own key (sent from the browser in x-mistral-key).
// Only the endpoints the app uses are allowed. The key is never stored on the server.
const ALLOWED = new Set(["chat/completions", "embeddings", "ocr", "audio/transcriptions"]);

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join("/");
  if (!ALLOWED.has(path)) return Response.json({ error: "Unknown endpoint" }, { status: 404 });
  const key = req.headers.get("x-mistral-key");
  if (!key) return Response.json({ error: "No Mistral API key. Add one in Settings." }, { status: 401 });

  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  const type = req.headers.get("content-type");
  if (type) headers["Content-Type"] = type;

  const upstream = await fetch(`https://api.mistral.ai/v1/${path}`, {
    method: "POST",
    headers,
    body: req.body,
    // @ts-expect-error duplex is required by Node fetch for streamed request bodies
    duplex: "half",
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
  });
}
