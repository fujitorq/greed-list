
import { getTelegramUser, supabaseAdmin } from "./_shared.js";

export default async function handler(req, res) {
  const user = getTelegramUser(req);

  if (!user) {
    return res.status(401).json({
      error: "Telegram авторизация не пройдена."
    });
  }

  const db = supabaseAdmin();

  try {
    /* Получение коллекции */

    if (req.method === "GET") {
      const { data, error } = await db
        .from("movies")
        .select("*")
        .eq("user_id", user.id)
        .order("id", { ascending: false });

      if (error) throw error;

      return res.status(200).json({
        movies: data || []
      });
    }

    /* Добавление фильма */

    if (req.method === "POST") {
      const {
        film_id,
        title,
        year,
        poster,
        description,
        genres,
        runtime
      } = req.body || {};

      if (!Number.isSafeInteger(Number(film_id)) || !title) {
        return res.status(400).json({
          error: "Некорректные данные фильма."
        });
      }

      const safeGenres = Array.isArray(genres)
        ? genres
            .filter(g => typeof g === "string")
            .map(g => g.trim().slice(0, 100))
            .filter(Boolean)
            .slice(0, 30)
        : [];

      const safeRuntime =
        Number.isInteger(runtime) && runtime > 0
          ? runtime
          : null;

      const row = {
        user_id: user.id,
        film_id: Number(film_id),
        title: String(title).slice(0, 300),
        year: year ? Number(year) : null,
        poster: poster ? String(poster).slice(0, 1500) : null,
        description: typeof description === "string"
          ? description.trim().slice(0, 10000) || null
          : null,
        genres: safeGenres,
        runtime: safeRuntime,
        status: "planned",
        liked: false
      };

      const { data, error } = await db
        .from("movies")
        .upsert(row, {
          onConflict: "user_id,film_id"
        })
        .select()
        .single();

      if (error) throw error;

      return res.status(200).json({
        movie: data
      });
    }

    /* Обновление фильма */

    if (req.method === "PATCH") {
      const {
        id,
        status,
        liked,
        rating,
        note,
        description
      } = req.body || {};

      const update = {};

      if (["planned", "watching", "watched"].includes(status)) {
        update.status = status;
      }

      if (typeof liked === "boolean") {
        update.liked = liked;
      }

      /* Личная оценка */

      if (rating === null) {
        update.rating = null;
      } else if (
        rating !== undefined &&
        Number.isInteger(rating) &&
        rating >= 1 &&
        rating <= 10
      ) {
        update.rating = rating;
      } else if (rating !== undefined) {
        return res.status(400).json({
          error: "Оценка должна быть целым числом от 1 до 10."
        });
      }

      /* Личная заметка */

      if (note === null) {
        update.note = null;
      } else if (typeof note === "string") {
        update.note = note.trim().slice(0, 5000) || null;
      } else if (note !== undefined) {
        return res.status(400).json({
          error: "Некорректный формат заметки."
        });
      }

      /* Описание фильма */

      if (description === null) {
        update.description = null;
      } else if (typeof description === "string") {
        update.description = description.trim().slice(0, 10000) || null;
      } else if (description !== undefined) {
        return res.status(400).json({
          error: "Некорректный формат описания."
        });
      }

      if (!Object.keys(update).length) {
        return res.status(400).json({
          error: "Нет допустимых изменений."
        });
      }

      const { data, error } = await db
        .from("movies")
        .update(update)
        .eq("id", id)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) throw error;

      return res.status(200).json({
        movie: data
      });
    }

    /* Удаление фильма */

    if (req.method === "DELETE") {
      const id = Number(req.query.id);

      if (!Number.isSafeInteger(id)) {
        return res.status(400).json({
          error: "Некорректный ID."
        });
      }

      const { error } = await db
        .from("movies")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;

      return res.status(200).json({
        ok: true
      });
    }

    return res.status(405).json({
      error: "Method not allowed"
    });

  } catch (e) {
    console.error("movies API:", e.message);

    return res.status(500).json({
      error: "Ошибка базы данных. Проверьте таблицу и переменные Vercel."
    });
  }
}
