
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

  const id = String(req.query.id || "").trim();

  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: "Некорректный ID фильма."
    });
  }

  const key = process.env.KINOPOISK_API_KEY;

  if (!key) {
    return res.status(503).json({
      error: "Не найден ключ Kinopoisk API в Vercel."
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(
      `https://kinopoiskapiunofficial.tech/api/v2.2/films/${id}`,
      {
        method: "GET",
        headers: {
          "X-API-KEY": key,
          "Content-Type": "application/json"
        },
        signal: controller.signal
      }
    );

    if (!response.ok) {
      console.error("Kinopoisk film API:", response.status);

      return res.status(502).json({
        error: `Kinopoisk API вернул ошибку ${response.status}.`
      });
    }

    const film = await response.json();

    return res.status(200).json({
      movie: {
        id: film.kinopoiskId || film.filmId || Number(id),
        title: film.nameRu || film.nameEn || "Без названия",
        year: film.year || null,
        poster: film.posterUrl || film.posterUrlPreview || null,
        description: film.description || "",
        genres: (film.genres || [])
          .map(g => g.genre)
          .filter(Boolean),
        runtime: film.filmLength || null
      }
    });

  } catch (error) {
    if (error.name === "AbortError") {
      return res.status(504).json({
        error: "Кинопоиск отвечает слишком долго. Попробуйте ещё раз."
      });
    }

    console.error("Film API:", error.message);

    return res.status(502).json({
      error: "Не удалось загрузить информацию о фильме."
    });

  } finally {
    clearTimeout(timeout);
  }
}
