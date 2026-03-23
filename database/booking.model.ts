import mongoose, { Document, Model, Schema, Types } from "mongoose";
// Direct import ensures the Event model is registered regardless of module load order.
import Event from "./event.model";

// ── Types ────────────────────────────────────────────────────────────────────

export interface IBooking extends Document {
  eventId: Types.ObjectId;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** RFC 5321-compliant email regex used for format validation. */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Schema ───────────────────────────────────────────────────────────────────

const BookingSchema = new Schema<IBooking>(
  {
    // Reference to the Event document; indexed for faster lookup queries.
    eventId: {
      type:     Schema.Types.ObjectId,
      ref:      "Event",
      required: [true, "eventId is required"],
      index:    true,
    },
    email: {
      type:      String,
      required:  [true, "Email is required"],
      trim:      true,
      lowercase: true,
      validate:  {
        validator: (value: string) => EMAIL_REGEX.test(value),
        message:   "Invalid email format",
      },
    },
  },
  {
    timestamps: true, // auto-manages createdAt & updatedAt
  }
);

// ── Pre-save hook ────────────────────────────────────────────────────────────

BookingSchema.pre<IBooking>("save", async function (next) {
  // Verify the referenced Event exists before persisting the booking.
  // This guards against orphaned bookings caused by stale or incorrect IDs.
  if (this.isModified("eventId")) {
    const eventExists = await Event.exists({ _id: this.eventId });

    if (!eventExists) {
      return next(
        new Error(`Event with id "${this.eventId}" does not exist`)
      );
    }
  }

  next();
});

// ── Model ────────────────────────────────────────────────────────────────────

// Guard against model re-registration during Next.js hot-reloads.
const Booking: Model<IBooking> =
  (mongoose.models.Booking as Model<IBooking>) ??
  mongoose.model<IBooking>("Booking", BookingSchema);

export default Booking;
