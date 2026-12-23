
import { getTelegramUser } from "./_shared.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  if (!getTelegramUser(req)) {
    return res.status(401).json({
      error: "Открой приложение внутри Telegram."
    });
  }

  const query = String(req.query.q || "").trim().slice(0, 120);

  if (query.length < 2) {
    return res.status(200).json({ movies: [] });
  }

  const key = process.env.KINOPOISK_API_KEY;

  if (!key) {
    return res.status(503).json({
      error: "Добавьте KINOPOISK_API_KEY в Vercel."
    });
  }

  try {
    const url = new URL(
      "https://kinopoiskapiunofficial.tech/api/v2.1/films/search-by-keyword"
    );

    url.searchParams.set("keyword", query);
    url.searchParams.set("page", "1");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    let response;

    try {
      response = await fetch(url, {
        method: "GET",
        headers: {
          "X-API-KEY": key,
          "Content-Type": "application/json"
        },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      console.error("Kinopoisk API:", response.status);

      return res.status(502).json({
        error: `Kinopoisk API вернул ошибку ${response.status}.`
      });
    }

    const body = await response.json();

    const movies = (body.films || [])
      .map(m => ({
        id: m.filmId || m.kinopoiskId,
        name: m.nameRu || m.nameEn || "Без названия",
        year: m.year || null,
        poster: m.posterUrl || m.posterUrlPreview || null,
        description: m.description || "",
        genres: (m.genres || [])
          .map(g => g.genre)
          .filter(Boolean),
        runtime: m.filmLength || null
      }))
      .filter(m => m.id);

    return res.status(200).json({ movies });

  } catch (error) {
    if (error.name === "AbortError") {
      console.error("Kinopoisk API: request timed out");

      return res.status(504).json({
        error: "Кинопоиск отвечает слишком долго. Попробуйте ещё раз."
      });
    }

    console.error("Search API:", error.message);

    return res.status(502).json({
      error: "Не удалось выполнить поиск фильмов."
    });
  }
}
