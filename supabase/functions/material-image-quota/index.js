// This digest verifies the server credential without storing its plaintext.
const credentialDigest = "4a6fa08d80ba0d572c5a03659b4169a69e053b0c1e97f0d7f3da404d451af7d4";

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const credential = request.headers.get("x-quota-secret") ?? "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(credential));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== credentialDigest) return new Response(null, { status: 401 });
  try {
    const { action, device, requestId } = await request.json();
    if (!["status", "reserve", "release"].includes(action) || !/^[a-f0-9]{64}$/.test(device)) {
      return new Response(null, { status: 400 });
    }
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/next_material_image_quota`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_action: action, p_device: device, p_request: requestId ?? null })
    });
    if (!response.ok) return new Response(null, { status: 503 });
    return new Response(await response.text(), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
});
