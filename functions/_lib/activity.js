const ACTIONS = new Set(["login.success", "login.failure", "logout"]);
const DETAILS = new Set(["bad_password", "disabled", "unknown"]);

export function clipUsername(value) {
  return String(value || "").trim().slice(0, 100);
}

function taipeiStart(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ""))) return "";
  const ms = Date.parse(`${day}T00:00:00+08:00`);
  if (Number.isNaN(ms)) return "";
  return new Date(ms).toISOString();
}

export async function recordActivity(db, input = {}) {
  if (!db) return;
  try {
    const action = String(input.action || "");
    if (!ACTIONS.has(action)) return;
    const detail = action === "login.failure" && DETAILS.has(input.detail) ? input.detail : "";
    await db
      .prepare(`INSERT INTO admin_activity_logs (
        id, user_id, username, display_name, action, detail, ip, user_agent, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        crypto.randomUUID(),
        String(input.userId || ""),
        clipUsername(input.username),
        String(input.displayName || "").trim().slice(0, 80),
        action,
        detail,
        String(input.ip || "").slice(0, 128),
        String(input.userAgent || "").slice(0, 500),
        new Date().toISOString()
      )
      .run();
  } catch (error) {
    console.error("activity log failed", error);
  }
}

function mapRow(row) {
  return {
    id: row.id,
    userId: row.user_id || "",
    username: row.username || "",
    displayName: row.display_name || "",
    action: row.action,
    detail: row.detail || "",
    ip: row.ip || "",
    userAgent: row.user_agent || "",
    createdAt: row.created_at
  };
}

export async function listActivity(db, query = {}) {
  const where = [];
  const params = [];

  const userId = String(query.userId || "").trim();
  if (userId) {
    where.push("user_id = ?");
    params.push(userId);
  }
  if (ACTIONS.has(query.action)) {
    where.push("action = ?");
    params.push(query.action);
  }
  if (DETAILS.has(query.detail)) {
    where.push("detail = ?");
    params.push(query.detail);
  }
  const needle = String(query.q || "").trim().toLowerCase();
  if (needle) {
    where.push("(lower(username) LIKE ? OR lower(display_name) LIKE ? OR lower(ip) LIKE ?)");
    const like = `%${needle}%`;
    params.push(like, like, like);
  }
  const fromIso = taipeiStart(query.from);
  if (fromIso) {
    where.push("created_at >= ?");
    params.push(fromIso);
  }
  const toStart = taipeiStart(query.to);
  if (toStart) {
    where.push("created_at < ?");
    params.push(new Date(Date.parse(toStart) + 86400000).toISOString());
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const offset = Math.max(Number(query.offset) || 0, 0);

  const list = await db
    .prepare(`SELECT id, user_id, username, display_name, action, detail, ip, user_agent, created_at
      FROM admin_activity_logs
      ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT ? OFFSET ?`)
    .bind(...params, limit, offset)
    .all();
  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM admin_activity_logs ${whereSql}`)
    .bind(...params)
    .first();

  return {
    total: Number(totalRow?.total || 0),
    limit,
    offset,
    subject: await resolveSubject(db, userId),
    items: (list.results || []).map(mapRow)
  };
}

async function resolveSubject(db, userId) {
  if (!userId) return null;
  const user = await db
    .prepare("SELECT id, username, display_name FROM admin_users WHERE id = ?")
    .bind(userId)
    .first();
  if (user) {
    return {
      id: user.id,
      username: user.username || "",
      displayName: user.display_name || ""
    };
  }
  const snap = await db
    .prepare(`SELECT username, display_name FROM admin_activity_logs
      WHERE user_id = ? AND (username != '' OR display_name != '')
      ORDER BY created_at DESC, id DESC LIMIT 1`)
    .bind(userId)
    .first();
  if (!snap) return null;
  return {
    id: userId,
    username: snap.username || "",
    displayName: snap.display_name || ""
  };
}
