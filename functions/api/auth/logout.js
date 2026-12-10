import { recordActivity } from "../../_lib/activity.js";
import { clearSessionCookie, readSession } from "../../_lib/auth.js";
import { clientIp, json } from "../../_lib/http.js";

export async function onRequestPost(context) {
  try {
    const session = await readSession(context.request, context.env);
    if (context.env.DB && session?.id && session.id !== "env-admin") {
      await recordActivity(context.env.DB, {
        userId: session.id,
        username: session.username,
        displayName: session.displayName || "",
        action: "logout",
        detail: "",
        ip: clientIp(context.request),
        userAgent: context.request.headers.get("user-agent") || ""
      });
    }
  } catch (error) {
    console.error("logout log failed", error);
  }
  const cookie = clearSessionCookie(context.env);
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
