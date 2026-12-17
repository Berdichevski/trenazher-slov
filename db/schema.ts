import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    displayName: text('display_name').notNull(),
    dailyGoal: integer('daily_goal').notNull().default(20),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [uniqueIndex('idx_users_email').on(table.email)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_sessions_token_hash').on(table.tokenHash),
    index('idx_sessions_user_id').on(table.userId),
    index('idx_sessions_expires_at').on(table.expiresAt),
  ],
);

export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    sourceLanguage: text('source_language').notNull().default('Изучаемый язык'),
    targetLanguage: text('target_language').notNull().default('Русский'),
    color: text('color').notNull().default('#a9dcff'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_lessons_user_updated').on(table.userId, table.updatedAt),
  ],
);

export const cards = sqliteTable(
  'cards',
  {
    id: text('id').primaryKey(),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    term: text('term').notNull(),
    definition: text('definition').notNull(),
    example: text('example').notNull().default(''),
    note: text('note').notNull().default(''),
    tags: text('tags').notNull().default('[]'),
    favorite: integer('favorite', { mode: 'boolean' }).notNull().default(false),
    box: integer('box').notNull().default(0),
    ease: real('ease').notNull().default(2.5),
    intervalDays: integer('interval_days').notNull().default(0),
    dueAt: integer('due_at').notNull(),
    reviewCount: integer('review_count').notNull().default(0),
    lapses: integer('lapses').notNull().default(0),
    correctStreak: integer('correct_streak').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_cards_user_due').on(table.userId, table.dueAt),
    index('idx_cards_lesson').on(table.lessonId),
    index('idx_cards_user_favorite').on(table.userId, table.favorite),
  ],
);

export const reviewEvents = sqliteTable(
  'review_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cardId: text('card_id')
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    mode: text('mode').notNull(),
    grade: integer('grade').notNull(),
    responseMs: integer('response_ms').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_reviews_user_created').on(table.userId, table.createdAt),
    index('idx_reviews_card_created').on(table.cardId, table.createdAt),
  ],
);
