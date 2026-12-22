import { getTelegramUser } from "./_shared.js";
export default function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = getTelegramUser(req);
  if (!user) return res.status(401).json({ error: "Открой GREED LIST внутри Telegram." });
  return res.status(200).json({ user });
}
