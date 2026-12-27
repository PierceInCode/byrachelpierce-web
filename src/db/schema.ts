/**
 * Database Schema — Drizzle ORM + Turso (libSQL / SQLite)
 *
 * This file defines every table in the database using Drizzle's
 * "sqliteTable" helper.  Each column maps to a SQLite type.
 *
 * Tables fall into two groups:
 *   1. Auth.js tables — required by @auth/drizzle-adapter for
 *      magic-link authentication (users, accounts, sessions,
 *      verificationTokens).
 *   2. App tables — our own business data (trailProgress, emailList).
 *
 * IMPORTANT: The Auth.js table shapes MUST match the adapter's expected
 * types exactly. The official reference schema is in the adapter source:
 * https://github.com/nextauthjs/next-auth/blob/main/packages/adapter-drizzle/src/lib/sqlite.ts
 *
 * Key differences from a typical schema:
 *   - sessions: sessionToken is the PRIMARY KEY (no separate id column)
 *   - accounts: composite primary key on (provider, providerAccountId)
 *   - timestamps use { mode: "timestamp_ms" } not "timestamp"
 *
 * After changing this file, run `npx drizzle-kit push` to sync the
 * schema to your Turso database.
 */

import { sqliteTable, text, integer, real, primaryKey, index } from 'drizzle-orm/sqlite-core';

/* ------------------------------------------------------------------ */
/*  AUTH.JS TABLES                                                     */
/*  These MUST match the shapes defined in @auth/drizzle-adapter.      */
/*  Changing column names, types, or primary keys will break auth.     */
/* ------------------------------------------------------------------ */

/**
 * users — one row per person who enters an email on the trail page.
 * Auth.js creates this automatically the first time someone signs in.
 */
export const users = sqliteTable('users', {
  /**
   * Primary key — text, auto-generated UUID.
   * The .$defaultFn() tells Drizzle to generate a random UUID when
   * inserting a new row, so the adapter doesn't have to supply one.
   */
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name'),
  email: text('email').unique(),
  /**
   * timestamp_ms mode stores milliseconds as an integer and converts
   * to/from JS Date objects. The adapter expects this exact mode.
   */
  emailVerified: integer('emailVerified', { mode: 'timestamp_ms' }),
  image: text('image'),
});

/**
 * accounts — links a user to an auth provider (e.g. "resend" email).
 *
 * IMPORTANT: No "id" column. The primary key is a composite of
 * (provider, providerAccountId). This is what the Drizzle adapter
 * expects for SQLite.
 */
export const accounts = sqliteTable(
  'accounts',
  {
    userId: text('userId')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // "email" for magic links
    provider: text('provider').notNull(), // "resend"
    providerAccountId: text('providerAccountId').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (account) => [
    /**
     * Composite primary key — the adapter identifies accounts by
     * the combination of provider + providerAccountId, not a UUID.
     */
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ],
);

/**
 * sessions — server-side session records.
 *
 * IMPORTANT: sessionToken is the PRIMARY KEY here — not a separate
 * "id" column. The Drizzle adapter's TypeScript types enforce this:
 * DefaultSQLiteSessionsTable requires sessionToken.isPrimaryKey = true.
 * Having a separate "id" as PK causes a type error at build time.
 */
export const sessions = sqliteTable('sessions', {
  /**
   * The session token IS the primary key. Auth.js generates this
   * value itself — we don't need a $defaultFn here.
   */
  sessionToken: text('sessionToken').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: integer('expires', { mode: 'timestamp_ms' }).notNull(),
});

/**
 * verificationTokens — short-lived tokens for magic-link emails.
 * Auth.js creates one when a magic link is sent, then deletes it
 * after the link is clicked (or when it expires).
 *
 * Uses a composite primary key on (identifier, token) — no separate
 * id column, matching the adapter's expected shape.
 */
export const verificationTokens = sqliteTable(
  'verificationTokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: integer('expires', { mode: 'timestamp_ms' }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })],
);

/* ------------------------------------------------------------------ */
/*  APP TABLES                                                         */
/*  Our own business data, not managed by Auth.js.                     */
/* ------------------------------------------------------------------ */

/**
 * trailProgress — tracks each user's mural selfie trail check-ins.
 *
 * One row per check-in. When a user checks in at a mural, we insert
 * a row with their userId and the muralId (1–14).  To see how many
 * check-ins a user has, we COUNT(*) their rows.
 *
 * The redemptionCode column is only set once — on the row that
 * triggers quest completion (i.e. when they hit the required number
 * of check-ins).  We reuse that code if they complete again later.
 */
export const trailProgress = sqliteTable('trail_progress', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Foreign key to users.id — the person checking in */
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** Which mural (1–14) was visited */
  muralId: integer('mural_id').notNull(),
  /** ISO-8601 timestamp of when the check-in happened */
  checkedInAt: text('checked_in_at').notNull(),
  /**
   * Unique redemption code, only populated on the check-in row
   * that completes the quest (e.g. "BRP-A1B2C3").
   * All other rows leave this null.
   */
  redemptionCode: text('redemption_code'),
});

/**
 * trailCompletions — one row per user who has finished the quest.
 *
 * Replaces the old "sentinel row" hack (a `trail_progress` row with
 * mural_id = 0 that carried the redemption code). That hack corrupted
 * every status read — the sentinel counted as a visited mural — and
 * let a completion race issue two codes (Architecture §4.2).
 *
 * The design guarantees "one completion per user" at the database
 * level: userId is the PRIMARY KEY, so a concurrent double-completion
 * collapses to a single INSERT … ON CONFLICT(user_id) DO NOTHING and
 * both requests read back the one surviving row (Architecture §3.2).
 *
 * For C# devs: userId-as-PK is like a one-to-one relationship enforced
 * by making the FK column the entity's own key — EF's shared-primary-key
 * pattern.
 */
export const trailCompletions = sqliteTable('trail_completions', {
  /** Foreign key AND primary key — one completion per user, enforced by the DB */
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** The redemption code shown at the register (e.g. "BRP-A1B2C3"), globally unique */
  redemptionCode: text('redemption_code').notNull().unique(),
  /** ISO-8601 timestamp of when the quest was completed */
  completedAt: text('completed_at').notNull(),
  /**
   * ISO-8601 timestamp of when the code was redeemed in person.
   * NULL until redeemed. The redemption UI is a next-release feature
   * (Architecture Appendix A.3) — the column ships now so that feature
   * needs no second migration (DECISIONS 004).
   */
  redeemedAt: text('redeemed_at'),
});

/**
 * emailList — newsletter / mailing list sign-ups.
 * Future feature: collect names + emails from visitors who want
 * updates about new murals, events, etc.
 */
export const emailList = sqliteTable('email_list', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name'),
  email: text('email').notNull().unique(),
  /** ISO-8601 timestamp of when they signed up */
  signedUpAt: text('signed_up_at').notNull(),
});

/**
 * contactMessages — every message sent through the contact and commission
 * forms. The row is written before any email goes out, so a mail failure
 * never loses a message. The rate limit counts rows by senderHash.
 */
export const contactMessages = sqliteTable(
  'contact_messages',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Stored as unix seconds */
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    kind: text('kind', { enum: ['contact', 'commission'] }).notNull(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    message: text('message').notNull(),
    // Commission form only; NULL on a plain contact message or when left blank.
    subject: text('subject'),
    sizeWanted: text('size_wanted'),
    neededBy: text('needed_by'),
    budget: text('budget'),
    /** The path the form was on: "/", "/contact" or "/custom" */
    page: text('page').notNull(),
    /** sha256 of the lower-cased email address */
    senderHash: text('sender_hash').notNull(),
    /** What became of the gallery's emailed copy; 'stored' means it was never attempted */
    status: text('status', { enum: ['stored', 'emailed', 'email_failed'] }).notNull(),
    /** Why the gallery's copy did not go out */
    error: text('error'),
  },
  (message) => [
    index('contact_messages_sender_hash_created_at_idx').on(message.senderHash, message.createdAt),
  ],
);

/* ------------------------------------------------------------------ */
/*  ART COLLECTION TABLES                                              */
/* ------------------------------------------------------------------ */

export const paintings = sqliteTable('paintings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  medium: text('medium'),
  formatType: text('format_type'),
  location: text('location'),
  physicalSize: text('physical_size'),
  // R4 (Architecture §3.3): numeric physical dimensions parsed from the
  // human-entered `physicalSize` string by scripts/ingest-content.ts. NULL
  // means unknown — the ingest never guesses. The future AR tool (§13) reads
  // ONLY these numeric columns, never the free-text `physicalSize`.
  widthIn: real('width_in'), // physical width, inches. NULL = unknown
  heightIn: real('height_in'), // physical height, inches. NULL = unknown
  depthIn: real('depth_in'), // canvas depth, inches. NULL = unknown (0.75 assumed for display)
  // Year the work was painted, as entered in the catalogue (free text such as "2024"). NULL = unknown.
  yearCreated: text('year_created'),
  availability: text('availability'),
  series: text('series'),
  notes: text('notes'),
  widthPx: integer('width_px'),
  heightPx: integer('height_px'),
  orientation: text('orientation'),
  webImagePath: text('web_image_path'),
  thumbPath: text('thumb_path'),
  createdAt: text('created_at'),
  updatedAt: text('updated_at'),
});

export const tagCategories = sqliteTable('tag_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const tags = sqliteTable('tags', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id')
    .notNull()
    .references(() => tagCategories.id),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const paintingTags = sqliteTable(
  'painting_tags',
  {
    paintingId: integer('painting_id')
      .notNull()
      .references(() => paintings.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    source: text('source'),
    confidence: real('confidence'),
  },
  (pt) => [primaryKey({ columns: [pt.paintingId, pt.tagId] })],
);
