// Supabase Edge Function (Deno runtime) - NOT part of the Expo/TypeScript app build,
// excluded from the root tsconfig.json. Deploy with:
//   supabase functions deploy login-with-username --no-verify-jwt
// "Verify JWT" must be OFF: people calling this aren't logged in yet. No extra secrets needed.
//
// Supabase Auth logs in by email only, and emails are hidden from visitors. This looks the email
// up on the server, checks the password, and returns only the session - never the email. A wrong
// username and a wrong password give the same answer.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const INVALID_LOGIN = "Invalid login credentials";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

/** Keys are provided by Supabase: the classic variable, or the newer JSON one ({"default": "..."}). */
function getKey(classicName: string, newName: string): string {
  const classic = Deno.env.get(classicName);
  if (classic) return classic;
  const key = JSON.parse(Deno.env.get(newName) ?? "{}").default;
  if (!key) throw new Error(`${classicName} is not available`);
  return key;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let username: string;
  let password: string;
  try {
    const body = await req.json();
    if (typeof body.username !== "string" || typeof body.password !== "string") throw new Error();
    username = body.username.toLowerCase();
    password = body.password;
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  if (!/^[a-z0-9_]{3,20}$/.test(username) || !password) return json({ error: INVALID_LOGIN }, 400);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const admin = createClient(url, getKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), options);

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: INVALID_LOGIN }, 400);

    const { data: account, error: accountError } = await admin.auth.admin.getUserById(profile.id);
    if (accountError) throw accountError;
    if (!account.user?.email) return json({ error: INVALID_LOGIN }, 400);

    // A separate client with the public key, so this is an ordinary login with its usual checks.
    const visitor = createClient(url, getKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS"), options);
    const { data, error } = await visitor.auth.signInWithPassword({ email: account.user.email, password });
    if (error || !data.session) return json({ error: error?.message ?? INVALID_LOGIN }, 400);

    return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch (err) {
    console.error("login-with-username failed:", err);
    return json({ error: "Login failed" }, 500);
  }
});
