import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Missing } from "../ideas";
import type { Ask } from "../occasions";
import type { Swatch } from "../style/colour";

/** A tidy picture with a see-through background, made from a photo. No status means nobody asked for one. */
const cutout = () => ({
  cutoutId: uuid("cutout_id"),
  cutoutStatus: renderStatus("cutout_status"),
  cutoutStartedAt: at("cutout_started_at"),
  cutoutAttempts: integer("cutout_attempts").notNull().default(0),
});

const at = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").primaryKey().defaultRandom();

// ---- Accounts. Better Auth expects these four tables and column names. ----

export const user = pgTable("user", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  isAnonymous: boolean("is_anonymous").default(false),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

const owner = () =>
  uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const session = pgTable(
  "session",
  {
    id: id(),
    token: text("token").notNull().unique(),
    userId: owner(),
    expiresAt: at("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: id(),
    userId: owner(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: at("expires_at").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Slows down anyone creating guest accounts in bulk. Rows are deleted after an hour. */
export const guestSignup = pgTable(
  "guest_signup",
  { id: id(), address: text("address").notNull(), createdAt: at("created_at").notNull().defaultNow() },
  (t) => [index("guest_signup_address_idx").on(t.address, t.createdAt)],
);

// ---- The closet. ----

export const garmentCategory = pgEnum("garment_category", [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "shoes",
  "accessory",
]);
export const renderStatus = pgEnum("render_status", ["queued", "running", "done", "failed"]);

export const garment = pgTable(
  "garment",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    category: garmentCategory("category").notNull(),
    /** What it is more exactly, from src/lib/clothing-types.ts. "other" means none of those fits; null, that nobody has said. */
    type: text("type"),
    wornBy: text("worn_by", { enum: ["men", "women", "unisex"] }),
    photoId: uuid("photo_id").notNull(),
    ...cutout(),
    /** The colours in the cut-out, measured from its pixels. Null until it has been cut out and looked at. */
    swatches: jsonb("swatches").$type<Swatch[]>(),
    sourceUrl: text("source_url"),
    colour: text("colour"),
    brand: text("brand"),
    size: text("size"),
    /** On the wishlist: seen in a shop, not owned yet. */
    wished: boolean("wished").notNull().default(false),
    price: text("price"),
    /** Whose it really is, when this is a friend's piece being tried on or borrowed. Goes when they do. */
    lentBy: uuid("lent_by").references(() => user.id, { onDelete: "cascade" }),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("garment_user_idx").on(t.userId, t.createdAt.desc()),
    unique("garment_owner_key").on(t.userId, t.id),
    check("garment_name_length", sql`char_length(${t.name}) between 1 and 120`),
  ],
);

/** What was worn on a day, or is planned for one that hasn't come yet. */
export const diary = pgTable(
  "diary",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    garmentIds: uuid("garment_ids").array().notNull(),
    lookId: uuid("look_id").references(() => render.id, { onDelete: "set null" }),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("diary_user_day_idx").on(t.userId, t.day)],
);

/** What someone is taking on a trip. One at a time: packing the next one starts afresh. */
export const suitcase = pgTable("suitcase", {
  userId: owner().primaryKey(),
  /** The looks they kept, each a list of garment ids. */
  looks: jsonb("looks").$type<string[][]>().notNull(),
  /** Everything to take: what's in the looks, and anything brought along besides. */
  garmentIds: uuid("garment_ids").array().notNull(),
  /** The ones already in the case. */
  packed: uuid("packed").array().notNull().default(sql`'{}'`),
  at: at("at").notNull().defaultNow(),
});

/** Suggestions someone turned down, so they don't come back. */
export const turnedDown = pgTable(
  "turned_down",
  {
    id: id(),
    userId: owner(),
    garmentIds: uuid("garment_ids").array().notNull(),
    at: at("at").notNull().defaultNow(),
  },
  (t) => [index("turned_down_user_idx").on(t.userId, t.at)],
);

/** Measurements, in centimetres, if someone chose to give them. For size advice, and heights in a look together. */
export const measurements = pgTable("measurements", {
  userId: owner().primaryKey(),
  height: real("height"),
  chest: real("chest"),
  waist: real("waist"),
  hips: real("hips"),
  foot: real("foot"),
  section: text("section", { enum: ["men", "women"] }).notNull(),
  fit: text("fit", { enum: ["fitted", "regular", "loose"] }).notNull(),
});

export const bodyPhoto = pgTable("body_photo", {
  userId: owner().primaryKey(),
  photoId: uuid("photo_id").notNull(),
  ...cutout(),
  consentedAt: at("consented_at").notNull().defaultNow(),
  /** Whether they let OpenAI have it too. Off for photos from before we asked. */
  onOpenai: boolean("on_openai").notNull().default(false),
  /** No longer used: Meta's AI made looks for one afternoon. A yes to them isn't a yes to anyone else. */
  onMeta: boolean("on_meta").notNull().default(false),
});

export const render = pgTable(
  "render",
  {
    id: id(),
    userId: owner(),
    /** Hash of the body photo, garments and model: the same look is never paid for twice. */
    cacheKey: text("cache_key").notNull(),
    status: renderStatus("status").notNull().default("queued"),
    provider: text("provider").notNull(),
    /** How they stand in it, from src/lib/poses.ts. Null in looks from before there was a choice: as in their photo. */
    pose: text("pose"),
    /** One of our outfits from src/lib/first-outfits.ts, tried on before they had clothes of their own here. */
    sample: text("sample"),
    photoId: uuid("photo_id"),
    /** True when the picture has a see-through background, so any backdrop can go behind it. */
    isCutout: boolean("is_cutout").notNull().default(false),
    /** Anyone with a link containing this can see the look. Null means nobody but its owner can. */
    shareToken: text("share_token").unique(),
    /**
     * Friends' pieces in it that they hadn't lent when it was made. No public link or sticker until this is empty. Kept here,
     * not worked out from the clothes, so that a piece being deleted or a friendship ending doesn't open it up.
     */
    notLent: uuid("not_lent").array().notNull().default(sql`'{}'`),
    favourite: boolean("favourite").notNull().default(false),
    /** Who in the app can see it. "besties" includes a partner. The share link is separate. */
    audience: text("audience", { enum: ["me", "besties", "friends"] }).notNull().default("me"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(1),
    createdAt: at("created_at").notNull().defaultNow(),
    startedAt: at("started_at").notNull().defaultNow(),
  },
  (t) => [
    index("render_user_idx").on(t.userId, t.createdAt.desc()),
    index("render_started_idx").on(t.startedAt),
    unique("render_cache_key").on(t.userId, t.cacheKey),
    unique("render_owner_key").on(t.userId, t.id),
  ],
);

/** Not used any more: src/lib/style/gaps.ts works this out on the spot. Kept so that no one's rows are dropped. */
export const suggestion = pgTable("suggestion", {
  userId: owner().primaryKey(),
  shopsFor: text("shops_for", { enum: ["men", "women", "both"] }).notNull(),
  items: jsonb("items").$type<Suggestion[]>().notNull(),
  /** The pieces it was based on, to tell when the closet has moved on. */
  basedOn: text("based_on").notNull(),
});
export type Suggestion = {
  name: string;
  category: (typeof garmentCategory.enumValues)[number];
  why: string;
  /** Pieces it would go with. */
  goesWith: string[];
};

/** The last thing someone asked for ideas about, and what would have helped. */
export const ideaAsk = pgTable("idea_ask", {
  userId: owner().primaryKey(),
  ask: jsonb("ask").$type<Ask>().notNull(),
  missing: jsonb("missing").$type<Missing>(),
});

/** Outfits put together for an occasion. A new question replaces the ones nobody saved. */
export const idea = pgTable(
  "idea",
  {
    id: id(),
    userId: owner(),
    ask: jsonb("ask").$type<Ask>().notNull(),
    name: text("name").notNull(),
    why: text("why").notNull(),
    garmentIds: uuid("garment_ids").array().notNull(),
    saved: boolean("saved").notNull().default(false),
    /** Keeps the stylist's order, best first. */
    place: integer("place").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("idea_user_idx").on(t.userId, t.createdAt.desc())],
);

// ---- Sharing closets. ----

export const friendKind = pgEnum("friend_kind", ["partner", "friend", "bestie"]);

/** A link one person sends another. Only a hash is kept, so a copy of the database opens nobody's closet. */
export const friendInvite = pgTable(
  "friend_invite",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: owner(),
    kind: friendKind("kind").notNull(),
    expiresAt: at("expires_at").notNull(),
  },
  (t) => [index("friend_invite_user_idx").on(t.userId)],
);

/**
 * Two rows per pair, one each way. They are always added and removed together. Each row's `kind` is what
 * `userId` calls the other one, and it decides which of `userId`'s looks the other may see.
 */
export const friendship = pgTable(
  "friendship",
  {
    userId: owner(),
    friendId: uuid("friend_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: friendKind("kind").notNull(),
    since: at("since").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.friendId] }),
    index("friendship_friend_idx").on(t.friendId),
    check("friendship_not_self", sql`${t.userId} <> ${t.friendId}`),
  ],
);

/**
 * A friend's piece in someone else's closet. Trying it on needs no yes, since they can already see it. Then it's
 * asked for, and lent. The borrower works with a copy of the cut-out, so nothing else of the owner's opens up.
 */
export const loan = pgTable(
  "loan",
  {
    id: id(),
    garmentId: uuid("garment_id")
      .notNull()
      .references(() => garment.id, { onDelete: "cascade" }),
    borrowerId: uuid("borrower_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    copyId: uuid("copy_id")
      .notNull()
      .references(() => garment.id, { onDelete: "cascade" }),
    askedAt: at("asked_at"),
    lentAt: at("lent_at"),
    /** When it should be back, if anyone said. */
    until: date("until"),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [
    unique("loan_once_key").on(t.garmentId, t.borrowerId),
    // One dress can't be in two places.
    uniqueIndex("loan_out_key").on(t.garmentId).where(sql`${t.lentAt} is not null`),
    index("loan_borrower_idx").on(t.borrowerId),
    index("loan_copy_idx").on(t.copyId),
  ],
);

/** Extra pictures of a look: all round, in other poses, or as stickers. One AI picture makes four, kept in order. */
export const lookView = pgTable(
  "look_view",
  {
    userId: uuid("user_id").notNull(),
    renderId: uuid("render_id").notNull(),
    kind: text("kind", { enum: ["turn", "poses", "stickers"] }).notNull(),
    status: renderStatus("status").notNull().default("running"),
    startedAt: at("started_at").notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(1),
    /** Still the earlier ones while new ones are being made. */
    photoIds: uuid("photo_ids").array(),
    /** The pose in each picture, from src/lib/poses.ts. Null for the first sets, which are always the ones in src/lib/views.ts. */
    poses: text("poses").array(),
    /** The app made these by itself, so that two looks don't stand alike. Not counted against their pictures. */
    onUs: boolean("on_us").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.renderId, t.kind] }),
    foreignKey({
      name: "look_view_render_fk",
      columns: [t.userId, t.renderId],
      foreignColumns: [render.userId, render.id],
    }).onDelete("cascade"),
  ],
);

/** Someone who was shown a look and loved it. */
export const lookLove = pgTable(
  "look_love",
  {
    renderId: uuid("render_id")
      .notNull()
      .references(() => render.id, { onDelete: "cascade" }),
    userId: owner(),
    at: at("at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.renderId, t.userId] })],
);

/** "Which one?": a few looks put to a vote, for anyone holding the link. */
export const poll = pgTable(
  "poll",
  {
    id: id(),
    userId: owner(),
    token: text("token").notNull().unique(),
    renderIds: uuid("render_ids").array().notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("poll_user_idx").on(t.userId)],
);

/** One per browser. The voter is a random number in a cookie, which says nothing about who they are. */
export const pollVote = pgTable(
  "poll_vote",
  {
    pollId: uuid("poll_id")
      .notNull()
      .references(() => poll.id, { onDelete: "cascade" }),
    voter: uuid("voter").notNull(),
    renderId: uuid("render_id").notNull(),
    /** Only if they chose to say. */
    name: text("name"),
    at: at("at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.pollId, t.voter] })],
);

/** Two or three people in one picture. The picture is kept with the person who started it. */
export const together = pgTable(
  "together",
  {
    id: id(),
    userId: owner(),
    occasion: text("occasion").notNull(),
    /** Null while people are still choosing what to wear. */
    status: renderStatus("status"),
    photoId: uuid("photo_id"),
    attempts: integer("attempts").notNull().default(0),
    startedAt: at("started_at").notNull().defaultNow(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("together_user_idx").on(t.userId)],
);

/** Being asked isn't agreeing: nobody's photo is used until `readyAt` is set by that person. */
export const togetherMember = pgTable(
  "together_member",
  {
    togetherId: uuid("together_id")
      .notNull()
      .references(() => together.id, { onDelete: "cascade" }),
    userId: owner(),
    garmentIds: uuid("garment_ids").array().notNull().default(sql`'{}'`),
    readyAt: at("ready_at"),
  },
  (t) => [primaryKey({ columns: [t.togetherId, t.userId] }), index("together_member_user_idx").on(t.userId)],
);

/** A wedding, a birthday, a trip: something friends dress for together, with one or more parts. */
export const event = pgTable(
  "event",
  { id: id(), userId: owner(), name: text("name").notNull(), createdAt: at("created_at").notNull().defaultNow() },
  (t) => [index("event_user_idx").on(t.userId)],
);

export const eventPart = pgTable(
  "event_part",
  {
    id: id(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    day: date("day"),
    /** One of the occasions in src/lib/occasions.ts, for the picks. */
    occasion: text("occasion").notNull(),
    place: integer("place").notNull(),
  },
  (t) => [index("event_part_event_idx").on(t.eventId, t.place)],
);

/** Being asked isn't joining: nothing of theirs shows until `joinedAt` is set by that person. */
export const eventGuest = pgTable(
  "event_guest",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    userId: owner(),
    joinedAt: at("joined_at"),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] }), index("event_guest_user_idx").on(t.userId)],
);

/** What someone is wearing to one part. Seen by everyone who joined. */
export const eventOutfit = pgTable(
  "event_outfit",
  {
    partId: uuid("part_id")
      .notNull()
      .references(() => eventPart.id, { onDelete: "cascade" }),
    userId: owner(),
    garmentIds: uuid("garment_ids").array().notNull(),
  },
  (t) => [primaryKey({ columns: [t.partId, t.userId] })],
);

/** AI use each day, across everyone. Kept apart from accounts, so deleting one never frees up budget. */
export const renderTally = pgTable("render_tally", {
  day: date("day").primaryKey(),
  /** Pictures: try-ons and cut-outs, about $0.046 each. */
  n: integer("n").notNull(),
  /** Pictures people had bought. Paid for, so they don't count against our budget. */
  bought: integer("bought").notNull().default(0),
  /** Photos read for colour, brand and so on, about $0.0005 each. */
  reads: integer("reads").notNull().default(0),
  /** Photos checked before they were saved, about $0.0005 each. */
  checks: integer("checks").notNull().default(0),
});

/** Every question to the AI: what for, how long it took and what it cost. Says nothing about who asked. */
export const aiCall = pgTable(
  "ai_call",
  {
    id: id(),
    at: at("at").notNull().defaultNow(),
    what: text("what").notNull(),
    ok: boolean("ok").notNull(),
    ms: integer("ms").notNull(),
    /** In millionths of a dollar. */
    cost: integer("cost").notNull(),
  },
  (t) => [index("ai_call_at_idx").on(t.at)],
);

/** Things that went wrong on the server. */
export const problem = pgTable(
  "problem",
  {
    id: id(),
    at: at("at").notNull().defaultNow(),
    /** Which part of the app, in plain words or as a route. */
    place: text("place").notNull(),
    message: text("message").notNull(),
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [index("problem_at_idx").on(t.at)],
);

/** The days each person opened the app, and nothing about what they did. */
export const visit = pgTable("visit", { userId: owner(), day: date("day").notNull() }, (t) => [
  primaryKey({ columns: [t.userId, t.day] }),
]);

/** AI pictures each person has had. Goes when the account does; the shared count above doesn't. */
export const pictureUse = pgTable("picture_use", {
  userId: owner().primaryKey(),
  /** Free ones used. */
  n: integer("n").notNull(),
  /** Ones they bought, ever, and how many of those they've used. */
  bought: integer("bought").notNull().default(0),
  boughtUsed: integer("bought_used").notNull().default(0),
});

/** A pack someone went to pay for. Kept without their name when they delete their account, as a record of the payment. */
export const purchase = pgTable(
  "purchase",
  {
    id: id(),
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    /** From src/lib/packs.ts, with what it held and cost at the time. */
    pack: text("pack").notNull(),
    pictures: integer("pictures").notNull(),
    paise: integer("paise").notNull(),
    status: text("status", { enum: ["open", "paid", "refunded"] }).notNull().default("open"),
    /** Made with Razorpay's test keys, so no real money moved. */
    isTest: boolean("is_test").notNull(),
    /** Razorpay's names for the page they pay on and the payment itself. */
    linkId: text("link_id").unique(),
    paymentId: text("payment_id").unique(),
    createdAt: at("created_at").notNull().defaultNow(),
    paidAt: at("paid_at"),
    refundedAt: at("refunded_at"),
  },
  (t) => [index("purchase_user_idx").on(t.userId, t.createdAt)],
);

/** Both links include the owner, so the database itself refuses a look made of someone else's clothes. */
export const renderGarment = pgTable(
  "render_garment",
  { userId: uuid("user_id").notNull(), renderId: uuid("render_id").notNull(), garmentId: uuid("garment_id").notNull() },
  (t) => [
    primaryKey({ columns: [t.renderId, t.garmentId] }),
    index("render_garment_garment_idx").on(t.garmentId),
    foreignKey({
      name: "render_garment_render_fk",
      columns: [t.userId, t.renderId],
      foreignColumns: [render.userId, render.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "render_garment_garment_fk",
      columns: [t.userId, t.garmentId],
      foreignColumns: [garment.userId, garment.id],
    }).onDelete("cascade"),
  ],
);
