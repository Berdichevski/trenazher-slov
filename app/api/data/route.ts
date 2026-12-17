import { getRawDb, getSessionUser, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const STARTER_LESSON_TITLE = 'Первый урок';
const STARTER_LESSON_DESCRIPTION =
  'Примеры, с которых удобно начать знакомство с RenMember';

type CardInput = {
  term?: string;
  definition?: string;
  example?: string;
  note?: string;
  tags?: string[];
};
type ActionBody = {
  action?: string;
  lessonId?: string;
  cardId?: string;
  term?: string;
  definition?: string;
  example?: string;
  title?: string;
  description?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  color?: string;
  cards?: CardInput[];
  favorite?: boolean;
  grade?: number;
  mode?: string;
  responseMs?: number;
  dailyGoal?: number;
};

async function requireUser(request: Request) {
  return getSessionUser(request);
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return json({ error: 'Требуется вход' }, 401);
  const db = getRawDb();
  const [
    lessonResult,
    cardResult,
    activityResult,
    sharedLessonResult,
    sharedCardResult,
  ] = await db.batch([
    db
      .prepare(
        `SELECT l.id, l.title, l.description, l.source_language AS sourceLanguage, l.target_language AS targetLanguage, l.color, l.created_at AS createdAt, l.updated_at AS updatedAt, COUNT(c.id) AS cardCount, COALESCE(SUM(CASE WHEN c.review_count > 0 THEN 1 ELSE 0 END), 0) AS studiedCount FROM lessons l LEFT JOIN cards c ON c.lesson_id = l.id WHERE l.user_id = ? GROUP BY l.id ORDER BY l.updated_at DESC`,
      )
      .bind(user.id),
    db
      .prepare(
        `SELECT id, lesson_id AS lessonId, term, definition, example, note, tags, favorite, box, ease, interval_days AS intervalDays, due_at AS dueAt, review_count AS reviewCount, lapses, correct_streak AS correctStreak, created_at AS createdAt, updated_at AS updatedAt FROM cards WHERE user_id = ? ORDER BY created_at DESC`,
      )
      .bind(user.id),
    db
      .prepare(
        `SELECT created_at AS createdAt, grade, mode FROM review_events WHERE user_id = ? AND created_at >= ? ORDER BY created_at DESC`,
      )
      .bind(user.id, Date.now() - 30 * 86400000),
    db
      .prepare(
        `SELECT l.id, l.title, l.description, l.source_language AS sourceLanguage, l.target_language AS targetLanguage, l.color, l.created_at AS createdAt, l.updated_at AS updatedAt, u.display_name AS ownerName, COUNT(c.id) AS cardCount FROM lessons l JOIN users u ON u.id = l.user_id LEFT JOIN cards c ON c.lesson_id = l.id WHERE l.user_id != ? AND NOT (l.title = ? AND l.description = ?) GROUP BY l.id, u.display_name ORDER BY l.updated_at DESC`,
      )
      .bind(user.id, STARTER_LESSON_TITLE, STARTER_LESSON_DESCRIPTION),
    db
      .prepare(
        `SELECT c.id, c.lesson_id AS lessonId, c.term, c.definition, c.example FROM cards c JOIN lessons l ON l.id = c.lesson_id WHERE l.user_id != ? AND NOT (l.title = ? AND l.description = ?) ORDER BY c.created_at ASC`,
      )
      .bind(user.id, STARTER_LESSON_TITLE, STARTER_LESSON_DESCRIPTION),
  ]);
  return json({
    user,
    lessons: lessonResult.results,
    cards: cardResult.results,
    activity: activityResult.results,
    sharedLessons: sharedLessonResult.results,
    sharedCards: sharedCardResult.results,
  });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user) return json({ error: 'Требуется вход' }, 401);
  const body = (await request.json().catch(() => ({}))) as ActionBody;
  const db = getRawDb();
  const now = Date.now();

  if (body.action === 'createLesson') {
    const title = (body.title ?? '').trim().slice(0, 100);
    if (!title) return json({ error: 'Укажите название урока' }, 400);
    const id = crypto.randomUUID();
    await db
      .prepare(
        'INSERT INTO lessons (id, user_id, title, description, source_language, target_language, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        user.id,
        title,
        (body.description ?? '').trim().slice(0, 500),
        (body.sourceLanguage ?? 'Изучаемый язык').slice(0, 40),
        (body.targetLanguage ?? 'Русский').slice(0, 40),
        (body.color ?? '#a9dcff').slice(0, 20),
        now,
        now,
      )
      .run();
    return json({ ok: true, id }, 201);
  }

  if (body.action === 'updateLesson' && body.lessonId) {
    const lesson = await db
      .prepare(
        'SELECT title, description, source_language AS sourceLanguage, target_language AS targetLanguage, color FROM lessons WHERE id = ? AND user_id = ?',
      )
      .bind(body.lessonId, user.id)
      .first<{
        title: string;
        description: string;
        sourceLanguage: string;
        targetLanguage: string;
        color: string;
      }>();
    if (!lesson) return json({ error: 'Урок не найден' }, 404);
    const title = (body.title ?? lesson.title).trim().slice(0, 100);
    if (!title) return json({ error: 'Укажите название урока' }, 400);
    await db
      .prepare(
        'UPDATE lessons SET title = ?, description = ?, source_language = ?, target_language = ?, color = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      )
      .bind(
        title,
        (body.description ?? lesson.description).trim().slice(0, 500),
        (body.sourceLanguage ?? lesson.sourceLanguage).trim().slice(0, 40),
        (body.targetLanguage ?? lesson.targetLanguage).trim().slice(0, 40),
        (body.color ?? lesson.color).trim().slice(0, 20),
        now,
        body.lessonId,
        user.id,
      )
      .run();
    return json({ ok: true });
  }

  if (body.action === 'deleteLesson' && body.lessonId) {
    const owned = await db
      .prepare('SELECT id FROM lessons WHERE id = ? AND user_id = ?')
      .bind(body.lessonId, user.id)
      .first();
    if (!owned) return json({ error: 'Урок не найден' }, 404);
    await db.batch([
      db
        .prepare(
          'DELETE FROM review_events WHERE lesson_id = ? AND user_id = ?',
        )
        .bind(body.lessonId, user.id),
      db
        .prepare('DELETE FROM cards WHERE lesson_id = ? AND user_id = ?')
        .bind(body.lessonId, user.id),
      db
        .prepare('DELETE FROM lessons WHERE id = ? AND user_id = ?')
        .bind(body.lessonId, user.id),
    ]);
    return json({ ok: true });
  }

  if (body.action === 'importCards' && body.lessonId) {
    const lesson = await db
      .prepare('SELECT id FROM lessons WHERE id = ? AND user_id = ?')
      .bind(body.lessonId, user.id)
      .first();
    if (!lesson) return json({ error: 'Урок не найден' }, 404);
    const incoming = (body.cards ?? [])
      .slice(0, 500)
      .map((card) => ({
        term: (card.term ?? '').trim().slice(0, 300),
        definition: (card.definition ?? '').trim().slice(0, 600),
        example: (card.example ?? '').trim().slice(0, 1000),
        note: (card.note ?? '').trim().slice(0, 1000),
        tags: Array.isArray(card.tags)
          ? card.tags.slice(0, 12).map((tag) => String(tag).slice(0, 40))
          : [],
      }))
      .filter((card) => card.term && card.definition);
    if (!incoming.length)
      return json(
        { error: 'Не найдено ни одной пары «слово — значение»' },
        400,
      );
    const statements = incoming.map((card) =>
      db
        .prepare(
          'INSERT INTO cards (id, lesson_id, user_id, term, definition, example, note, tags, favorite, box, ease, interval_days, due_at, review_count, lapses, correct_streak, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          crypto.randomUUID(),
          body.lessonId,
          user.id,
          card.term,
          card.definition,
          card.example,
          card.note,
          JSON.stringify(card.tags),
          0,
          0,
          2.5,
          0,
          now,
          0,
          0,
          0,
          now,
          now,
        ),
    );
    statements.push(
      db
        .prepare(
          'UPDATE lessons SET updated_at = ? WHERE id = ? AND user_id = ?',
        )
        .bind(now, body.lessonId, user.id),
    );
    await db.batch(statements);
    return json({ ok: true, imported: incoming.length }, 201);
  }

  if (body.action === 'copyLesson' && body.lessonId) {
    const sourceLesson = await db
      .prepare(
        'SELECT title, description, source_language AS sourceLanguage, target_language AS targetLanguage, color FROM lessons WHERE id = ? AND user_id != ? LIMIT 1',
      )
      .bind(body.lessonId, user.id)
      .first<{
        title: string;
        description: string;
        sourceLanguage: string;
        targetLanguage: string;
        color: string;
      }>();
    if (!sourceLesson) return json({ error: 'Общий урок не найден' }, 404);
    const sourceCards = await db
      .prepare(
        'SELECT term, definition, example, note, tags FROM cards WHERE lesson_id = ? ORDER BY created_at ASC',
      )
      .bind(body.lessonId)
      .all<{
        term: string;
        definition: string;
        example: string;
        note: string;
        tags: string;
      }>();
    const lessonId = crypto.randomUUID();
    const statements = [
      db
        .prepare(
          'INSERT INTO lessons (id, user_id, title, description, source_language, target_language, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          lessonId,
          user.id,
          sourceLesson.title,
          sourceLesson.description,
          sourceLesson.sourceLanguage,
          sourceLesson.targetLanguage,
          sourceLesson.color,
          now,
          now,
        ),
      ...sourceCards.results.map((card) =>
        db
          .prepare(
            'INSERT INTO cards (id, lesson_id, user_id, term, definition, example, note, tags, favorite, box, ease, interval_days, due_at, review_count, lapses, correct_streak, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(
            crypto.randomUUID(),
            lessonId,
            user.id,
            card.term,
            card.definition,
            card.example,
            card.note,
            card.tags,
            0,
            0,
            2.5,
            0,
            now,
            0,
            0,
            0,
            now,
            now,
          ),
      ),
    ];
    await db.batch(statements);
    return json(
      { ok: true, id: lessonId, imported: sourceCards.results.length },
      201,
    );
  }

  if (body.action === 'deleteCard' && body.cardId) {
    await db
      .prepare('DELETE FROM cards WHERE id = ? AND user_id = ?')
      .bind(body.cardId, user.id)
      .run();
    return json({ ok: true });
  }

  if (body.action === 'updateCard' && body.cardId) {
    const card = await db
      .prepare(
        'SELECT lesson_id AS lessonId, term, definition, example FROM cards WHERE id = ? AND user_id = ?',
      )
      .bind(body.cardId, user.id)
      .first<{
        lessonId: string;
        term: string;
        definition: string;
        example: string;
      }>();
    if (!card) return json({ error: 'Карточка не найдена' }, 404);
    const term = (body.term ?? card.term).trim().slice(0, 300);
    const definition = (body.definition ?? card.definition)
      .trim()
      .slice(0, 600);
    if (!term || !definition)
      return json({ error: 'Заполните слово или фразу и его значение' }, 400);
    await db.batch([
      db
        .prepare(
          'UPDATE cards SET term = ?, definition = ?, example = ?, updated_at = ? WHERE id = ? AND user_id = ?',
        )
        .bind(
          term,
          definition,
          (body.example ?? card.example).trim().slice(0, 1000),
          now,
          body.cardId,
          user.id,
        ),
      db
        .prepare(
          'UPDATE lessons SET updated_at = ? WHERE id = ? AND user_id = ?',
        )
        .bind(now, card.lessonId, user.id),
    ]);
    return json({ ok: true });
  }

  if (body.action === 'toggleFavorite' && body.cardId) {
    await db
      .prepare(
        'UPDATE cards SET favorite = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      )
      .bind(body.favorite ? 1 : 0, now, body.cardId, user.id)
      .run();
    return json({ ok: true });
  }

  if (body.action === 'updateGoal') {
    const goal = Math.max(5, Math.min(100, Number(body.dailyGoal) || 20));
    await db
      .prepare('UPDATE users SET daily_goal = ? WHERE id = ?')
      .bind(goal, user.id)
      .run();
    return json({ ok: true, dailyGoal: goal });
  }

  if (body.action === 'review' && body.cardId) {
    const card = await db
      .prepare(
        'SELECT id, lesson_id AS lessonId, box, ease, interval_days AS intervalDays, review_count AS reviewCount, lapses, correct_streak AS correctStreak FROM cards WHERE id = ? AND user_id = ?',
      )
      .bind(body.cardId, user.id)
      .first<{
        id: string;
        lessonId: string;
        box: number;
        ease: number;
        intervalDays: number;
        reviewCount: number;
        lapses: number;
        correctStreak: number;
      }>();
    if (!card) return json({ error: 'Карточка не найдена' }, 404);
    const grade = Math.max(0, Math.min(3, Math.round(Number(body.grade) || 0)));
    let intervalDays = 0;
    let ease = card.ease;
    let box = card.box;
    let lapses = card.lapses;
    let streak = card.correctStreak;
    if (grade === 0) {
      intervalDays = 0;
      ease = Math.max(1.3, ease - 0.2);
      box = 0;
      lapses += 1;
      streak = 0;
    }
    if (grade === 1) {
      intervalDays = Math.max(
        1,
        Math.round(Math.max(1, card.intervalDays) * 1.2),
      );
      ease = Math.max(1.3, ease - 0.08);
      box = Math.max(1, box);
      streak = 0;
    }
    if (grade === 2) {
      intervalDays =
        card.intervalDays < 1
          ? 2
          : Math.max(2, Math.round(card.intervalDays * ease));
      box = Math.min(6, box + 1);
      streak += 1;
    }
    if (grade === 3) {
      intervalDays =
        card.intervalDays < 1
          ? 4
          : Math.max(4, Math.round(card.intervalDays * (ease + 0.65)));
      ease = Math.min(3.2, ease + 0.12);
      box = Math.min(6, box + 2);
      streak += 1;
    }
    const dueAt =
      grade === 0 ? now + 10 * 60 * 1000 : now + intervalDays * 86400000;
    await db.batch([
      db
        .prepare(
          'UPDATE cards SET box = ?, ease = ?, interval_days = ?, due_at = ?, review_count = ?, lapses = ?, correct_streak = ?, updated_at = ? WHERE id = ? AND user_id = ?',
        )
        .bind(
          box,
          ease,
          intervalDays,
          dueAt,
          card.reviewCount + 1,
          lapses,
          streak,
          now,
          card.id,
          user.id,
        ),
      db
        .prepare(
          'INSERT INTO review_events (id, user_id, card_id, lesson_id, mode, grade, response_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          crypto.randomUUID(),
          user.id,
          card.id,
          card.lessonId,
          (body.mode ?? 'cards').slice(0, 30),
          grade,
          Math.max(0, Math.min(300000, Number(body.responseMs) || 0)),
          now,
        ),
    ]);
    return json({ ok: true, dueAt, intervalDays, box });
  }

  return json({ error: 'Неизвестное действие' }, 400);
}
