import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";
import { relations } from "drizzle-orm";

export * from "./models/auth";

export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  role: text("role", { enum: ["trainer", "student"] }).default("student").notNull(),
  bio: text("bio"),
  goals: text("goals"),
  stats: jsonb("stats").$type<{
    height?: number; // cm
    weight?: number; // kg
    age?: number;
    activityLevel?: string;
    injuries?: string; // infortuni/dolori reported by the student during health onboarding
  }>(),
  // Set only by the trainer (never by the student) from the Students Control Center.
  // The student-facing "Premi" (rewards) section stays hidden until this is non-empty.
  rewardsText: text("rewards_text"),
  // Trainer-only: external payment link (Stripe Payment Link, PayPal.me, bank transfer info page, etc.)
  // students are redirected to from the subscription Paywall. Never settable by students.
  paymentLink: text("payment_link"),
  // Student-only: when this student's subscription access expires. Access is considered active
  // whenever this is set and in the future (checked at read-time, no cron needed). Null means
  // "never activated". Only ever written by the trainer's activation/deactivation endpoints,
  // never by the student directly. Gates access to routines/workouts/gamification on the client.
  subscriptionEndDate: timestamp("subscription_end_date"),
  // Student-only: set when the student clicks "I already paid" on the Paywall, so the trainer
  // sees a "payment reported, pending activation" badge. Cleared once activated (or dismissed).
  subscriptionPaymentPending: boolean("subscription_payment_pending").default(false).notNull(),
});

export const routineCategories = ["cross_training", "functional_postural", "body_recomposition"] as const;
export type RoutineCategory = typeof routineCategories[number];

// Muscle groups for the exercise library ("general" covers full-body/cardio moves with no single target)
export const muscleGroups = ["hombro", "pecho", "espalda", "pierna", "core", "biceps", "triceps", "general"] as const;
export type MuscleGroup = typeof muscleGroups[number];

// Sequential phase within a workout: warm-up, main block, or final stretch
export const exercisePhases = ["calentamiento", "principal", "estiramiento"] as const;
export type ExercisePhase = typeof exercisePhases[number];

export const routines = pgTable("routines", {
  id: serial("id").primaryKey(),
  trainerId: text("trainer_id").notNull(),
  studentId: text("student_id"),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category", { enum: routineCategories }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const routineExercises = pgTable("routine_exercises", {
  id: serial("id").primaryKey(),
  routineId: integer("routine_id").notNull().references(() => routines.id, { onDelete: 'cascade' }),
  day: text("day").notNull(),
  exerciseName: text("exercise_name").notNull(),
  sets: text("sets").notNull(),
  reps: text("reps").notNull(),
  weight: text("weight"),
  rest: text("rest"),
  notes: text("notes"),
  order: integer("order").notNull(),
  // Sequential phase within the workout (warm-up / main block / final stretch),
  // persisted per instance so display order follows the app's methodology
  // regardless of later changes to the exercise library.
  phase: text("phase", { enum: exercisePhases }).default("principal"),
  // Body part worked, required for "principal" phase entries (used to group the main block)
  muscleGroup: text("muscle_group", { enum: muscleGroups }),
});

export const guides = pgTable("guides", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  content: text("content").notNull(),
  category: text("category").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  senderId: text("sender_id").notNull(),
  receiverId: text("receiver_id").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  trainerId: text("trainer_id").notNull(),
  studentId: text("student_id").notNull(),
  amount: integer("amount").notNull(), // cents
  currency: text("currency").default("usd").notNull(),
  description: text("description").notNull(),
  periodType: text("period_type", { enum: ["class", "week", "month"] }).default("month"),
  status: text("status", { enum: ["pending", "paid", "cancelled"] }).default("pending").notNull(),
  paymentMethod: text("payment_method", { enum: ["card", "venmo", "zelle", "cash", "transfer", "other"] }),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  // Set for manual subscription activations recorded from the Students Control Center: how many
  // months this payment covers and the resulting access window (periodEnd == the student's new
  // profiles.subscriptionEndDate at the moment this payment was recorded).
  periodMonths: integer("period_months"),
  periodStart: timestamp("period_start"),
  periodEnd: timestamp("period_end"),
  createdAt: timestamp("created_at").defaultNow(),
  paidAt: timestamp("paid_at"),
});

// Trainer Premium Subscription
export const trainerSubscriptions = pgTable("trainer_subscriptions", {
  id: serial("id").primaryKey(),
  trainerId: text("trainer_id").notNull().unique(),
  isPremium: boolean("is_premium").default(false).notNull(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Daily Wellness Check-ins
export const wellnessCheckins = pgTable("wellness_checkins", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  sleepHours: integer("sleep_hours").notNull(),
  sleepQuality: integer("sleep_quality").notNull(), // 1-5
  stressLevel: integer("stress_level").notNull(), // 1-5
  energyLevel: integer("energy_level"), // 1-5
  notes: text("notes"),
  recommendedIntensity: text("recommended_intensity", { enum: ["low", "medium", "high"] }),
  createdAt: timestamp("created_at").defaultNow(),
});

// Student Points & Rewards
export const studentPoints = pgTable("student_points", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull().unique(),
  totalPoints: integer("total_points").default(0).notNull(),
  workoutsCompleted: integer("workouts_completed").default(0).notNull(),
  checkinsCompleted: integer("checkins_completed").default(0).notNull(),
  discountCouponsEarned: integer("discount_coupons_earned").default(0).notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Point Transactions Log
export const pointTransactions = pgTable("point_transactions", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull(),
  points: integer("points").notNull(),
  type: text("type", { enum: ["workout", "checkin", "bonus", "redeemed"] }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Workout Completions
export const workoutCompletions = pgTable("workout_completions", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull(),
  routineId: integer("routine_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Exercise Completions (individual exercise tracking for animations)
export const exerciseCompletions = pgTable("exercise_completions", {
  id: serial("id").primaryKey(),
  studentId: text("student_id").notNull(),
  routineId: integer("routine_id").notNull(),
  exerciseId: integer("exercise_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Exercise Library - persisted catalog of exercises by muscle group
export const exercisesLibrary = pgTable("exercises_library", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  muscleGroup: text("muscle_group", { enum: muscleGroups }).notNull(),
  category: text("category", { enum: routineCategories }), // Cross-Training / Functional & Postural / Body Recomposition
  phase: text("phase", { enum: exercisePhases }).default("principal").notNull(),
  demoType: text("demo_type", { enum: ["animation", "video"] }).default("animation").notNull(),
  videoUrl: text("video_url"), // optional demo video URL, used when demoType === 'video'
  createdBy: text("created_by"), // userId of trainer who added it, null for seeded exercises
  createdAt: timestamp("created_at").defaultNow(),
});

// Blog posts (education/tips feed)
export const blogPosts = pgTable("blog_posts", {
  id: serial("id").primaryKey(),
  authorId: text("author_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const blogLikes = pgTable("blog_likes", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => blogPosts.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const blogSaves = pgTable("blog_saves", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => blogPosts.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Global Exercise Templates (for bulk assignment)
export const exerciseTemplates = pgTable("exercise_templates", {
  id: serial("id").primaryKey(),
  trainerId: text("trainer_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  exercises: jsonb("exercises").$type<{
    exerciseName: string;
    sets: string;
    reps: string;
    weight?: string;
    rest?: string;
    notes?: string;
  }[]>(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Student invites - trainer generates a shareable link for a not-yet-registered student.
// The row stays "pending" (no real userId) until the invited person logs in via Replit Auth
// and claims it, at which point their real account is linked and marked as a student.
export const studentInvites = pgTable("student_invites", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  trainerId: text("trainer_id").notNull(),
  name: text("name").notNull(),
  category: text("category", { enum: routineCategories }),
  notes: text("notes"),
  status: text("status", { enum: ["pending", "claimed"] }).default("pending").notNull(),
  claimedUserId: text("claimed_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  claimedAt: timestamp("claimed_at"),
});

// Relations
export const profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, {
    fields: [profiles.userId],
    references: [users.id],
  }),
}));

export const routinesRelations = relations(routines, ({ many, one }) => ({
  exercises: many(routineExercises),
  trainer: one(users, {
    fields: [routines.trainerId],
    references: [users.id],
  }),
  student: one(users, {
    fields: [routines.studentId],
    references: [users.id],
  }),
}));

export const routineExercisesRelations = relations(routineExercises, ({ one }) => ({
  routine: one(routines, {
    fields: [routineExercises.routineId],
    references: [routines.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
  }),
  receiver: one(users, {
    fields: [messages.receiverId],
    references: [users.id],
  }),
}));

export const blogPostsRelations = relations(blogPosts, ({ many }) => ({
  likes: many(blogLikes),
  saves: many(blogSaves),
}));

// Schemas
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true });
export const insertExerciseLibrarySchema = createInsertSchema(exercisesLibrary).omit({ id: true, createdAt: true });
export const insertBlogPostSchema = createInsertSchema(blogPosts).omit({ id: true, createdAt: true });
export const insertRoutineSchema = createInsertSchema(routines).omit({ id: true, createdAt: true, updatedAt: true });
export const insertRoutineExerciseSchema = createInsertSchema(routineExercises).omit({ id: true, routineId: true });
export const insertGuideSchema = createInsertSchema(guides).omit({ id: true, createdAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, createdAt: true, paidAt: true });
export const insertWellnessCheckinSchema = createInsertSchema(wellnessCheckins).omit({ id: true, createdAt: true });
// What the client actually submits: studentId and date are always set server-side from the
// authenticated session, and sleepHours isn't collected by the check-in form (only sleepQuality
// is), so it can't be required here or every submission fails with a 400 "sleepHours Required".
export const wellnessCheckinInputSchema = insertWellnessCheckinSchema.omit({ studentId: true, date: true, sleepHours: true }).extend({
  sleepHours: z.number().optional(),
});
export const insertWorkoutCompletionSchema = createInsertSchema(workoutCompletions).omit({ id: true, completedAt: true });
export const insertExerciseCompletionSchema = createInsertSchema(exerciseCompletions).omit({ id: true, completedAt: true });
export const insertExerciseTemplateSchema = createInsertSchema(exerciseTemplates).omit({ id: true, createdAt: true });
export const insertStudentInviteSchema = createInsertSchema(studentInvites).omit({
  id: true,
  token: true,
  trainerId: true, // set server-side from the authenticated trainer's session, never from the client
  createdAt: true,
  claimedAt: true,
  status: true,
  claimedUserId: true,
});

// Types
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type InsertGuide = z.infer<typeof insertGuideSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type InsertWellnessCheckin = z.infer<typeof insertWellnessCheckinSchema>;
export type InsertWorkoutCompletion = z.infer<typeof insertWorkoutCompletionSchema>;

export type InsertExerciseLibrary = z.infer<typeof insertExerciseLibrarySchema>;
export type InsertBlogPost = z.infer<typeof insertBlogPostSchema>;

export type ExerciseLibraryItem = typeof exercisesLibrary.$inferSelect;
export type BlogPost = typeof blogPosts.$inferSelect;
export type BlogLike = typeof blogLikes.$inferSelect;
export type BlogSave = typeof blogSaves.$inferSelect;

export type Profile = typeof profiles.$inferSelect;
export type Routine = typeof routines.$inferSelect;
export type RoutineExercise = typeof routineExercises.$inferSelect;
export type Guide = typeof guides.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type TrainerSubscription = typeof trainerSubscriptions.$inferSelect;
export type WellnessCheckin = typeof wellnessCheckins.$inferSelect;
export type StudentPoints = typeof studentPoints.$inferSelect;
export type PointTransaction = typeof pointTransactions.$inferSelect;
export type WorkoutCompletion = typeof workoutCompletions.$inferSelect;
export type ExerciseCompletion = typeof exerciseCompletions.$inferSelect;
export type ExerciseTemplate = typeof exerciseTemplates.$inferSelect;
export type InsertExerciseCompletion = z.infer<typeof insertExerciseCompletionSchema>;
export type InsertExerciseTemplate = z.infer<typeof insertExerciseTemplateSchema>;
export type UserRole = "trainer" | "student";

export type StudentInvite = typeof studentInvites.$inferSelect;
export type InsertStudentInvite = z.infer<typeof insertStudentInviteSchema>;

// Trainer Alert Types
export type StudentAlert = {
  studentId: string;
  studentName: string;
  alertType: "high_stress" | "inactive";
  lastActivity?: Date;
  stressLevel?: number;
  checkinDate?: string;
};

// Gamification Constants
export const POINTS = {
  WORKOUT_COMPLETED: 25,
  DAILY_CHECKIN: 10,
} as const;

// XP / Level system — every level requires the same amount of accumulated points.
// Level 1 starts at 0 pts; every 150 pts earns a new level.
export const XP_PER_LEVEL = 150;

export function getLevelProgress(totalPoints: number) {
  const safePoints = Math.max(0, totalPoints || 0);
  const level = Math.floor(safePoints / XP_PER_LEVEL) + 1;
  const currentLevelPoints = safePoints % XP_PER_LEVEL;
  const progressPercent = Math.round((currentLevelPoints / XP_PER_LEVEL) * 100);
  return {
    level,
    totalPoints: safePoints,
    currentLevelPoints,
    pointsForNextLevel: XP_PER_LEVEL,
    progressPercent,
  };
}

// Wellness alert thresholds — used both server-side (trainer overview/alerts)
// and client-side (card glow / badges) so the definition of "critical" stays in sync.
export const WELLNESS_ALERT_THRESHOLDS = {
  HIGH_FATIGUE_STRESS_LEVEL: 4, // stressLevel >= 4 (1-5 scale) treated as high fatigue
  POOR_SLEEP_QUALITY: 2, // sleepQuality <= 2 (1-5 scale) treated as poor sleep
} as const;

export function getWellnessAlert(checkin: { stressLevel: number; sleepQuality: number } | null | undefined) {
  if (!checkin) return null;
  if (checkin.stressLevel >= WELLNESS_ALERT_THRESHOLDS.HIGH_FATIGUE_STRESS_LEVEL) {
    return { type: "high_fatigue" as const, message: `Atención: Fatiga Alta (${checkin.stressLevel}/5)` };
  }
  if (checkin.sleepQuality <= WELLNESS_ALERT_THRESHOLDS.POOR_SLEEP_QUALITY) {
    return { type: "poor_sleep" as const, message: `Atención: Sueño Deficiente (${checkin.sleepQuality}/5)` };
  }
  return null;
}

// Trainer "Control Center" summary types
export type StudentOverview = {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  totalPoints: number;
  level: number;
  progressPercent: number;
  workoutsCompleted: number;
  checkinsCompleted: number;
  latestCheckin: WellnessCheckin | null;
  adherencePercent: number; // % of last 7 days with a workout or check-in
  alert: { type: "high_fatigue" | "poor_sleep"; message: string } | null;
  subscriptionActive: boolean;
  subscriptionEndDate: Date | null;
  subscriptionPaymentPending: boolean;
};

// Manual subscription activation (trainer types the amount/method/duration each time).
export const paymentMethods = ["card", "venmo", "zelle", "cash", "transfer", "other"] as const;
export type PaymentMethod = typeof paymentMethods[number];

export const activateSubscriptionSchema = z.object({
  amount: z.number().positive().max(100000), // dollars, converted to cents server-side
  method: z.enum(paymentMethods),
  months: z.number().int().positive().max(24),
});
export type ActivateSubscriptionInput = z.infer<typeof activateSubscriptionSchema>;

// Whether a student's access should currently be unlocked, computed at read-time so
// subscriptions expire on their own without needing a background job.
export function isSubscriptionActive(subscriptionEndDate: Date | string | null | undefined): boolean {
  if (!subscriptionEndDate) return false;
  return new Date(subscriptionEndDate).getTime() > Date.now();
}

export type StudentDetail = {
  profile: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
    goals: string | null;
    stats: { height?: number; weight?: number; age?: number; activityLevel?: string; injuries?: string } | null;
    rewardsText: string | null;
  };
  points: StudentPoints;
  level: number;
  progressPercent: number;
  wellnessHistory: WellnessCheckin[];
  weeklyPoints: { weekLabel: string; points: number }[];
  routines: (Routine & { exercises: RoutineExercise[]; completed: boolean; completedAt: Date | null })[];
};

export const REWARDS = {
  HEALTHY_SNACKS_PDF: { points: 100, name: "Guía PDF de Snacks Saludables", slug: "snacks-pdf" },
  SECRET_AB_ROUTINE: { points: 300, name: "Rutina Secreta de Abdominales", slug: "abs-routine" },
  DISCOUNT_COUPON: { points: 680, name: "Cupón $5 de Descuento", slug: "discount-coupon" },
} as const;

export const TRAINER_PREMIUM = {
  MONTHLY_COST_CENTS: 1000, // $10.00
  FREE_STUDENT_LIMIT: 3,
} as const;

export type CreateRoutineRequest = z.infer<typeof insertRoutineSchema> & {
  exercises: z.infer<typeof insertRoutineExerciseSchema>[];
};
