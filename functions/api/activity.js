import { listActivity } from "../_lib/activity.js";
import { json } from "../_lib/http.js";
import { authorize } from "../_lib/rbac.js";

export async function onRequestGet(context) {
  const gate = await authorize(context, "audit.read");
  if (gate.response) return gate.response;
  if (!context.env.DB) return json({ error: "D1 database is not bound." }, 500);

  const url = new URL(context.request.url);
  try {
    const result = await listActivity(context.env.DB, {
      userId: url.searchParams.get("userId") || "",
      action: url.searchParams.get("action") || "",
      detail: url.searchParams.get("detail") || "",
      q: url.searchParams.get("q") || "",
      from: url.searchParams.get("from") || "",
      to: url.searchParams.get("to") || "",
      limit: url.searchParams.get("limit"),
      offset: url.searchParams.get("offset")
    });
    return json(result);
  } catch (error) {
    console.error("list activity failed", error);
    return json({ error: "無法讀取操作記錄" }, 500);
  }
}
