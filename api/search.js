import { getTelegramUser } from "./_shared.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!getTelegramUser(req)) return res.status(401).json({ error: "Открой приложение внутри Telegram." });
  const query = String(req.query.q || "").trim().slice(0,120);
  if (query.length < 2) return res.status(200).json({ movies: [] });
  const key = process.env.KINOPOISK_API_KEY;
  if (!key) return res.status(503).json({ error: "Добавьте KINOPOISK_API_KEY в Vercel." });
  try {
    const url = new URL("https://api.kinopoisk.dev/v1.4/movie/search");
    url.searchParams.set("page","1"); url.searchParams.set("limit","15"); url.searchParams.set("query",query);
    const response = await fetch(url, { headers: { "X-API-KEY": key, "accept": "application/json" } });
    if (!response.ok) throw new Error(`Kinopoisk API ${response.status}`);
    const body = await response.json();
    const movies = (body.docs || []).map(m => ({
      id: m.id, name: m.name || m.alternativeName || "Без названия",
      year: m.year || null, poster: m.poster?.url || null,
      description: m.shortDescription || m.description || ""
    })).filter(m => m.id);
    return res.status(200).json({ movies });
  } catch (e) {
    console.error("search API:", e.message);
    return res.status(502).json({ error: "Не удалось выполнить поиск. Проверьте API-ключ Kinopoisk." });
  }
}
