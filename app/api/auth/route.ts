import {
  clearSessionCookie,
  createSession,
  deleteSession,
  getRawDb,
  getSessionUser,
  hashPassword,
  json,
  normalizeEmail,
  verifyPassword,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

type AuthBody = {
  action?: string;
  email?: string;
  password?: string;
  displayName?: string;
};

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  return user ? json({ user }) : json({ user: null }, 401);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as AuthBody;
  const email = normalizeEmail(body.email ?? '');
  const password = body.password ?? '';
  if (!/^\S+@\S+\.\S+$/.test(email))
    return json({ error: 'Введите корректный email' }, 400);
  if (password.length < 8)
    return json({ error: 'Пароль должен содержать не менее 8 символов' }, 400);

  const db = getRawDb();
  if (body.action === 'register') {
    const exists = await db
      .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
      .bind(email)
      .first();
    if (exists)
      return json({ error: 'Аккаунт с таким email уже существует' }, 409);
    const displayName =
      (body.displayName ?? '').trim().slice(0, 60) || email.split('@')[0];
    const { hash, salt } = await hashPassword(password);
    const userId = crypto.randomUUID();
    const lessonId = crypto.randomUUID();
    const now = Date.now();
    const examples = [
      [
        'to make progress',
        'добиваться успеха',
        'Small steps help us make progress.',
      ],
      ['curious', 'любознательный', 'Stay curious and keep asking questions.'],
      [
        'to figure out',
        'разобраться, понять',
        'I need to figure out how it works.',
      ],
      ['effort', 'усилие', 'Every effort brings the goal closer.'],
      ['reliable', 'надёжный', 'This is a reliable way to remember words.'],
      ['at your own pace', 'в своём темпе', 'Learn at your own pace.'],
    ];
    const statements = [
      db
        .prepare(
          'INSERT INTO users (id, email, password_hash, password_salt, display_name, daily_goal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(userId, email, hash, salt, displayName, 20, now),
      db
        .prepare(
          'INSERT INTO lessons (id, user_id, title, description, source_language, target_language, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          lessonId,
          userId,
          'Первый урок',
          'Примеры, с которых удобно начать знакомство с RenMember',
          'English',
          'Русский',
          '#a9dcff',
          now,
          now,
        ),
      ...examples.map(([term, definition, example]) =>
        db
          .prepare(
            'INSERT INTO cards (id, lesson_id, user_id, term, definition, example, note, tags, favorite, box, ease, interval_days, due_at, review_count, lapses, correct_streak, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(
            crypto.randomUUID(),
            lessonId,
            userId,
            term,
            definition,
            example,
            '',
            '[]',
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
    const cookie = await createSession(userId, request);
    return json(
      { user: { id: userId, email, displayName, dailyGoal: 20 } },
      201,
      { 'Set-Cookie': cookie },
    );
  }

  if (body.action === 'login') {
    const user = await db
      .prepare(
        'SELECT id, email, password_hash AS passwordHash, password_salt AS passwordSalt, display_name AS displayName, daily_goal AS dailyGoal FROM users WHERE email = ? LIMIT 1',
      )
      .bind(email)
      .first<{
        id: string;
        email: string;
        passwordHash: string;
        passwordSalt: string;
        displayName: string;
        dailyGoal: number;
      }>();
    if (
      !user ||
      !(await verifyPassword(password, user.passwordSalt, user.passwordHash))
    ) {
      return json({ error: 'Неверный email или пароль' }, 401);
    }
    const cookie = await createSession(user.id, request);
    return json(
      {
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          dailyGoal: user.dailyGoal,
        },
      },
      200,
      { 'Set-Cookie': cookie },
    );
  }
  return json({ error: 'Неизвестное действие' }, 400);
}

export async function DELETE(request: Request) {
  await deleteSession(request);
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
}
