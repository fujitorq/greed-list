import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server environment variables");
  return createClient(url, key, { auth: { persistSession: false } });
}

export function verifyTelegramInitData(initData) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || Math.abs(Date.now()/1000 - authDate) > 86400) return null;

  const dataCheckString = [...params.entries()]
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([k,v]) => `${k}=${v}`).join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const a = Buffer.from(calculated, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return null;

  try {
    const user = JSON.parse(params.get("user") || "{}");
    const id = Number(user.id);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    return { id, first_name: user.first_name || "Друг" };
  } catch { return null; }
}

export function getTelegramUser(req) {
  const header = req.headers["x-telegram-init-data"];
  return verifyTelegramInitData(Array.isArray(header) ? header[0] : header);
}

export function methodNotAllowed(res) {
  res.status(405).json({ error: "Method not allowed" });
}
