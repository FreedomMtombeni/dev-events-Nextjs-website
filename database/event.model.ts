import mongoose, { Document, Model, Schema } from "mongoose";

// ── Types ────────────────────────────────────────────────────────────────────

export interface IEvent extends Document {
  title: string;
  slug: string;
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string;
  time: string;
  mode: "online" | "offline" | "hybrid";
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Converts a title into a URL-friendly slug, e.g. "Hello World!" → "hello-world" */
function toSlug(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "") // strip non-alphanumeric characters
    .replace(/\s+/g, "-")          // replace whitespace with hyphens
    .replace(/-+/g, "-");          // collapse consecutive hyphens
}

/**
 * Normalises a date string to ISO 8601 (YYYY-MM-DD).
 * Throws if the value cannot be parsed into a valid date.
 */
function toISODate(raw: string): string {
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: "${raw}"`);
  }
  return parsed.toISOString().split("T")[0]; // "YYYY-MM-DD"
}

/**
 * Normalises a time string to 24-hour HH:MM format.
 * Accepts "9:5", "09:05", "9:05 AM", "9:05 PM", etc.
 * Throws if the value does not match a recognisable pattern.
 */
function toNormalisedTime(raw: string): string {
  const trimmed = raw.trim();

  // Match optional AM/PM suffix
  const match = trimmed.match(/^(\d{1,2}):(\d{1,2})(?:\s*(AM|PM))?$/i);
  if (!match) {
    throw new Error(`Invalid time value: "${raw}". Expected formats: "HH:MM", "H:MM AM/PM"`);
  }

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === "PM" && hours !== 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Time out of range: "${raw}"`);
  }

  // Zero-pad to produce a consistent "HH:MM" string
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// ── Schema ───────────────────────────────────────────────────────────────────

const EventSchema = new Schema<IEvent>(
  {
    title:       { type: String, required: [true, "Title is required"],       trim: true },
    // Slug is derived from title via the pre-save hook; unique index enforced below.
    slug:        { type: String, unique: true,                                trim: true },
    description: { type: String, required: [true, "Description is required"], trim: true },
    overview:    { type: String, required: [true, "Overview is required"],    trim: true },
    image:       { type: String, required: [true, "Image is required"],       trim: true },
    venue:       { type: String, required: [true, "Venue is required"],       trim: true },
    location:    { type: String, required: [true, "Location is required"],    trim: true },
    // date/time are stored as normalised strings (ISO date + 24h time) set in pre-save.
    date:        { type: String, required: [true, "Date is required"] },
    time:        { type: String, required: [true, "Time is required"] },
    mode:        {
      type:     String,
      required: [true, "Mode is required"],
      enum:     {
        values:  ["online", "offline", "hybrid"],
        message: "Mode must be one of: online, offline, hybrid",
      },
    },
    audience:    { type: String, required: [true, "Audience is required"],   trim: true },
    agenda:      { type: [String], required: [true, "Agenda is required"],   default: [] },
    organizer:   { type: String, required: [true, "Organizer is required"],  trim: true },
    tags:        { type: [String], required: [true, "Tags are required"],    default: [] },
  },
  {
    timestamps: true, // auto-manages createdAt & updatedAt
  }
);

// ── Pre-save hook ────────────────────────────────────────────────────────────

EventSchema.pre<IEvent>("save", function (next) {
  // Regenerate slug only when title is new or has changed.
  if (this.isModified("title")) {
    this.slug = toSlug(this.title);
  }

  // Normalise date and time whenever they are set or modified.
  if (this.isModified("date")) {
    this.date = toISODate(this.date);
  }

  if (this.isModified("time")) {
    this.time = toNormalisedTime(this.time);
  }

  next();
});

// ── Model ────────────────────────────────────────────────────────────────────

// Guard against model re-registration during Next.js hot-reloads.
const Event: Model<IEvent> =
  (mongoose.models.Event as Model<IEvent>) ??
  mongoose.model<IEvent>("Event", EventSchema);

export default Event;
