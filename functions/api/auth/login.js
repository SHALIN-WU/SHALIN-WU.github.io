import { recordActivity } from "../../_lib/activity.js";
import { authenticateUser, createSessionCookie } from "../../_lib/auth.js";
import { clientIp, json, readJson } from "../../_lib/http.js";

function attemptedUsername(value) {
  return String(value || "").trim().slice(0, 100).toLowerCase();
}

function requestMeta(request) {
  return {
    ip: clientIp(request),
    userAgent: request.headers.get("user-agent") || ""
  };
}

export async function onRequestPost(context) {
  const body = await readJson(context.request);
  if (!body) return json({ error: "Invalid JSON." }, 400);

  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) {
    return json({ error: "請輸入帳號與密碼。" }, 400);
  }

  try {
    const result = await authenticateUser(context.env, username, password);
    if (!result?.ok) {
      if (result?.reason && context.env.DB) {
        const known = result.user;
        const meta = requestMeta(context.request);
        await recordActivity(context.env.DB, {
          userId: known?.id || "",
          username: known?.username || attemptedUsername(username),
          displayName: known?.displayName || "",
          action: "login.failure",
          detail: result.reason,
          ip: meta.ip,
          userAgent: meta.userAgent
        });
      }
      return json({ error: "帳號或密碼錯誤。" }, 401);
    }

    const user = result.user;
    if (context.env.DB && user.id !== "env-admin") {
      const meta = requestMeta(context.request);
      await recordActivity(context.env.DB, {
        userId: user.id,
        username: user.username,
        displayName: user.displayName || "",
        action: "login.success",
        detail: "",
        ip: meta.ip,
        userAgent: meta.userAgent
      });
    }
    const cookie = await createSessionCookie(context.env, user);
    return json({
      ok: true,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      id: user.id
    }, 200, { "Set-Cookie": cookie });
  } catch (error) {
    console.error("login failed", error);
    return json({ error: "登入失敗，請稍後再試。" }, 500);
  }
}
