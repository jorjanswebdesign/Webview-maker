// supabase/functions/callback/index.ts
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

console.log("Hello from callback!");

export default {
  fetch: withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    // Only allow POST from GitHub Actions
    if (req.method !== "POST") {
      return Response.json({ error: "Use POST" }, { status: 405 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    console.log("APK build callback:", body);

    const app_name = body.app_name || body.appName || "unknown";
    const apk_url = body.apk_url || body.apkUrl || body.download_url || null;
    const status = body.status || "done";

    // Use admin client - bypasses RLS, for server-to-server calls
    const { error } = await ctx.supabaseAdmin.from("builds").insert({
      app_name: app_name,
      apk_url: apk_url,
      status: status,
      payload: body,
    });

    if (error) {
      console.error("Insert failed:", error);
      return Response.json({ ok: false, error: error.message }, { status: 500 });
    }

    return Response.json({ ok: true, app_name, status });
  }),
};