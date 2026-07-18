import { db } from "./db";
import { eq, desc, and, or, sql } from "drizzle-orm";
import {
  profiles, routines, routineExercises, guides, users, messages, payments,
  wellnessCheckins, studentPoints, pointTransactions, workoutCompletions, trainerSubscriptions,
  exerciseCompletions, exerciseTemplates, exercisesLibrary, blogPosts, blogLikes, blogSaves,
  type Profile, type Routine, type RoutineExercise, type Guide,
  type CreateRoutineRequest, type InsertProfile, type User,
  type Message, type InsertMessage, type InsertGuide,
  type Payment, type InsertPayment,
  type WellnessCheckin, type InsertWellnessCheckin,
  type StudentPoints, type PointTransaction, type WorkoutCompletion, type TrainerSubscription,
  type ExerciseCompletion, type InsertExerciseCompletion, type ExerciseTemplate, type InsertExerciseTemplate,
  type ExerciseLibraryItem, type InsertExerciseLibrary,
  type BlogPost, type InsertBlogPost,
  type StudentAlert,
  type StudentOverview,
  type StudentDetail,
  type StudentInvite,
  type InsertStudentInvite,
  type ActivateSubscriptionInput,
  studentInvites,
  POINTS,
  getLevelProgress,
  getWellnessAlert,
  isSubscriptionActive,
} from "@shared/schema";
import crypto from "crypto";

export interface IStorage {
  // Profiles
  getProfile(userId: string): Promise<Profile | undefined>;
  upsertProfile(profile: InsertProfile): Promise<Profile>;
  setStudentRewardsText(studentId: string, rewardsText: string | null): Promise<Profile>;
  setTrainerPaymentLink(trainerId: string, paymentLink: string | null): Promise<Profile>;
  getPrimaryTrainerProfile(): Promise<Profile | undefined>;
  activateStudentSubscription(studentId: string, trainerId: string, input: ActivateSubscriptionInput): Promise<{ profile: Profile; payment: Payment }>;
  deactivateStudentSubscription(studentId: string): Promise<Profile>;
  setStudentPaymentPending(studentId: string): Promise<Profile>;
  getStudentPaymentHistory(studentId: string): Promise<Payment[]>;
  
  // Routines
  getRoutines(role: "trainer" | "student", userId: string): Promise<(Routine & { exercises: RoutineExercise[] })[]>;
  getRoutine(id: number): Promise<(Routine & { exercises: RoutineExercise[] }) | undefined>;
  createRoutine(routine: CreateRoutineRequest): Promise<Routine>;
  deleteRoutine(id: number): Promise<void>;
  createRoutinesFromRoutine(routineId: number, studentIds: string[]): Promise<Routine[]>;

  // Guides
  getGuides(): Promise<Guide[]>;
  getGuideBySlug(slug: string): Promise<Guide | undefined>;
  createGuide(guide: InsertGuide): Promise<Guide>; // For seeding

  // Users (Helpers)
  getStudents(): Promise<Partial<User>[]>;
  getTrainers(): Promise<Partial<User>[]>;

  // Messages
  getMessages(userId1: string, userId2: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;

  // Payments
  getPayments(userId: string, role: "trainer" | "student"): Promise<Payment[]>;
  getPaymentById(id: number): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePaymentStatus(id: number, status: string, paymentMethod?: string): Promise<Payment | undefined>;

  // Wellness Check-ins
  getWellnessCheckins(studentId: string, limit?: number): Promise<WellnessCheckin[]>;
  getTodayCheckin(studentId: string): Promise<WellnessCheckin | undefined>;
  createWellnessCheckin(checkin: InsertWellnessCheckin): Promise<WellnessCheckin>;

  // Points & Rewards
  getStudentPoints(studentId: string): Promise<StudentPoints | undefined>;
  getOrCreateStudentPoints(studentId: string): Promise<StudentPoints>;
  addPoints(studentId: string, points: number, type: string, description: string): Promise<StudentPoints>;
  getPointTransactions(studentId: string, limit?: number): Promise<PointTransaction[]>;

  // Workout Completions
  completeWorkout(studentId: string, routineId: number): Promise<WorkoutCompletion>;
  getWorkoutCompletions(studentId: string): Promise<WorkoutCompletion[]>;

  // Trainer Subscriptions
  getTrainerSubscription(trainerId: string): Promise<TrainerSubscription | undefined>;
  getTrainerStudentCount(trainerId: string): Promise<number>;
  setTrainerPremium(trainerId: string, isPremium: boolean, expiresAt?: Date): Promise<TrainerSubscription>;

  // Trainer Alerts
  getTrainerAlerts(trainerId: string): Promise<StudentAlert[]>;

  // Trainer Student Control Center
  getStudentsOverview(): Promise<StudentOverview[]>;
  getStudentDetailForTrainer(studentId: string): Promise<StudentDetail | undefined>;

  // Student Invites (shareable "create new student" links)
  createStudentInvite(invite: InsertStudentInvite & { trainerId: string }): Promise<StudentInvite>;
  getStudentInvitesByTrainer(trainerId: string): Promise<StudentInvite[]>;
  getStudentInviteByToken(token: string): Promise<StudentInvite | undefined>;
  claimStudentInvite(token: string, userId: string): Promise<{ invite: StudentInvite; profile: Profile }>;

  // Exercise Completions
  completeExercise(studentId: string, routineId: number, exerciseId: number): Promise<ExerciseCompletion>;
  getExerciseCompletions(studentId: string, routineId: number): Promise<ExerciseCompletion[]>;

  // Exercise Templates
  getExerciseTemplates(trainerId: string): Promise<ExerciseTemplate[]>;
  getExerciseTemplateById(id: number): Promise<ExerciseTemplate | undefined>;
  createExerciseTemplate(template: InsertExerciseTemplate): Promise<ExerciseTemplate>;
  deleteExerciseTemplate(id: number): Promise<void>;
  createRoutinesFromTemplate(templateId: number, studentIds: string[]): Promise<Routine[]>;

  // Leaderboard
  getLeaderboard(limit?: number): Promise<{ rank: number; points: number; studentId: string }[]>;

  // Exercise Library
  getExercisesLibrary(): Promise<ExerciseLibraryItem[]>;
  createExerciseLibraryItem(item: InsertExerciseLibrary): Promise<ExerciseLibraryItem>;
  replaceSeededExercisesLibrary(items: InsertExerciseLibrary[]): Promise<void>;

  // Blog
  getBlogPosts(userId: string): Promise<(BlogPost & { likeCount: number; saveCount: number; likedByMe: boolean; savedByMe: boolean })[]>;
  createBlogPost(post: InsertBlogPost): Promise<BlogPost>;
  toggleBlogLike(postId: number, userId: string): Promise<{ liked: boolean; likeCount: number }>;
  toggleBlogSave(postId: number, userId: string): Promise<{ saved: boolean; saveCount: number }>;
}

export class DatabaseStorage implements IStorage {
  // Profiles
  async getProfile(userId: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId));
    return profile;
  }

  async upsertProfile(profileData: InsertProfile): Promise<Profile> {
    const stats = profileData.stats as {
      height?: number;
      weight?: number;
      age?: number;
      activityLevel?: string;
      injuries?: string;
    } | null | undefined;
    const values = {
      userId: profileData.userId,
      role: profileData.role,
      bio: profileData.bio,
      goals: profileData.goals,
      stats,
      ...(profileData.rewardsText !== undefined ? { rewardsText: profileData.rewardsText } : {}),
    };
    const [profile] = await db
      .insert(profiles)
      .values(values)
      .onConflictDoUpdate({
        target: profiles.userId,
        set: values,
      })
      .returning();
    return profile;
  }

  // Trainer-only: set (or clear) the custom rewards text shown on a specific student's
  // "Premi" page. Never touches role/bio/goals/stats, so it can't clobber the student's
  // own onboarding data even if called concurrently.
  async setStudentRewardsText(studentId: string, rewardsText: string | null): Promise<Profile> {
    const [profile] = await db
      .insert(profiles)
      .values({ userId: studentId, role: "student", rewardsText })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { rewardsText },
      })
      .returning();
    return profile;
  }

  // Trainer-only: set (or clear) the external payment link shown to students on the Paywall.
  async setTrainerPaymentLink(trainerId: string, paymentLink: string | null): Promise<Profile> {
    const [profile] = await db
      .insert(profiles)
      .values({ userId: trainerId, role: "trainer", paymentLink })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { paymentLink },
      })
      .returning();
    return profile;
  }

  // Single-trainer app: the student Paywall needs to know "the" trainer's payment link
  // without the student ever having to look up a trainer ID themselves.
  async getPrimaryTrainerProfile(): Promise<Profile | undefined> {
    const [trainerProfile] = await db.select().from(profiles).where(eq(profiles.role, "trainer")).limit(1);
    return trainerProfile;
  }

  // Trainer-only: activate a student's subscription for the given duration, recording the
  // manual payment (amount/method/months) and extending access to periodEnd. Always clears the
  // "payment pending" flag so the badge disappears once the trainer has acted on it.
  async activateStudentSubscription(studentId: string, trainerId: string, input: ActivateSubscriptionInput): Promise<{ profile: Profile; payment: Payment }> {
    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + input.months);

    const [payment] = await db.insert(payments).values({
      trainerId,
      studentId,
      amount: Math.round(input.amount * 100), // dollars -> cents
      currency: "usd",
      description: `Activación manual - ${input.months} ${input.months === 1 ? "mes" : "meses"}`,
      periodType: "month",
      status: "paid",
      paymentMethod: input.method,
      periodMonths: input.months,
      periodStart,
      periodEnd,
      paidAt: periodStart,
    }).returning();

    const [profile] = await db
      .insert(profiles)
      .values({ userId: studentId, role: "student", subscriptionEndDate: periodEnd, subscriptionPaymentPending: false })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { subscriptionEndDate: periodEnd, subscriptionPaymentPending: false },
      })
      .returning();
    return { profile, payment };
  }

  // Trainer-only: revoke a student's access immediately (e.g. refund/cancellation), ahead of
  // the subscription's natural expiration. Payment history is left untouched.
  async deactivateStudentSubscription(studentId: string): Promise<Profile> {
    const [profile] = await db
      .insert(profiles)
      .values({ userId: studentId, role: "student", subscriptionEndDate: null })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { subscriptionEndDate: null },
      })
      .returning();
    return profile;
  }

  // Trainer-only: payment history for one student, most recent first.
  async getStudentPaymentHistory(studentId: string): Promise<Payment[]> {
    return db.select().from(payments)
      .where(eq(payments.studentId, studentId))
      .orderBy(desc(payments.createdAt));
  }

  // Student clicks "Ho già pagato" on the Paywall — flags the account for the trainer's review.
  async setStudentPaymentPending(studentId: string): Promise<Profile> {
    const [profile] = await db
      .insert(profiles)
      .values({ userId: studentId, role: "student", subscriptionPaymentPending: true })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { subscriptionPaymentPending: true },
      })
      .returning();
    return profile;
  }

  // Routines
  async getRoutines(role: "trainer" | "student", userId: string): Promise<(Routine & { exercises: RoutineExercise[] })[]> {
    // Trainers see routines they created; students see routines assigned to them
    const condition = role === "trainer"
      ? eq(routines.trainerId, userId)
      : eq(routines.studentId, userId);

    const routinesList = await db.select().from(routines)
      .where(condition)
      .orderBy(desc(routines.createdAt));
    
    // Fetch exercises for each routine (could be optimized with relations query)
    const result = await Promise.all(routinesList.map(async (routine) => {
      const exercises = await db.select().from(routineExercises)
        .where(eq(routineExercises.routineId, routine.id))
        .orderBy(routineExercises.order);
      return { ...routine, exercises };
    }));

    return result;
  }

  async getRoutine(id: number): Promise<(Routine & { exercises: RoutineExercise[] }) | undefined> {
    const [routine] = await db.select().from(routines).where(eq(routines.id, id));
    if (!routine) return undefined;

    const exercises = await db.select().from(routineExercises)
      .where(eq(routineExercises.routineId, id))
      .orderBy(routineExercises.order);
    
    return { ...routine, exercises };
  }

  async createRoutine(data: CreateRoutineRequest): Promise<Routine> {
    // Transaction to ensure routine and exercises are created together
    return await db.transaction(async (tx) => {
      const [routine] = await tx.insert(routines).values({
        trainerId: data.trainerId,
        studentId: data.studentId,
        title: data.title,
        description: data.description,
        category: data.category,
      }).returning();

      if (data.exercises.length > 0) {
        await tx.insert(routineExercises).values(
          data.exercises.map((ex, index) => ({
            ...ex,
            routineId: routine.id,
            order: index,
          }))
        );
      }
      return routine;
    });
  }

  async deleteRoutine(id: number): Promise<void> {
    await db.delete(routines).where(eq(routines.id, id));
  }

  // Duplicates an already-created routine (title, category, description, and every
  // exercise) into a brand-new routine per student. Used when a trainer wants to give a
  // routine they already built to more students, instead of rebuilding it from scratch.
  async createRoutinesFromRoutine(routineId: number, studentIds: string[]): Promise<Routine[]> {
    const source = await this.getRoutine(routineId);
    if (!source) throw new Error("Routine not found");

    const createdRoutines: Routine[] = [];
    for (const studentId of studentIds) {
      const routine = await this.createRoutine({
        trainerId: source.trainerId,
        studentId,
        title: source.title,
        description: source.description || undefined,
        category: source.category,
        exercises: source.exercises.map((ex, idx) => ({
          day: ex.day,
          exerciseName: ex.exerciseName,
          sets: ex.sets,
          reps: ex.reps,
          order: idx,
          weight: ex.weight || undefined,
          rest: ex.rest || undefined,
          notes: ex.notes || undefined,
          phase: ex.phase || undefined,
          muscleGroup: ex.muscleGroup || undefined,
        })),
      });
      createdRoutines.push(routine);
    }
    return createdRoutines;
  }

  // Guides
  async getGuides(): Promise<Guide[]> {
    return await db.select().from(guides).orderBy(guides.title);
  }

  async getGuideBySlug(slug: string): Promise<Guide | undefined> {
    const [guide] = await db.select().from(guides).where(eq(guides.slug, slug));
    return guide;
  }

  async createGuide(guide: InsertGuide): Promise<Guide> {
    const [newGuide] = await db.insert(guides).values(guide).returning();
    return newGuide;
  }

  // Users
  async getStudents(): Promise<Partial<User>[]> {
    const result = await db.select({
      id: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(profiles.role, "student"));

    return result;
  }

  async getTrainers(): Promise<Partial<User>[]> {
    const result = await db.select({
      id: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(profiles.role, "trainer"));

    return result;
  }

  // Messages
  async getMessages(userId1: string, userId2: string): Promise<Message[]> {
    return await db.select()
      .from(messages)
      .where(
        or(
          and(eq(messages.senderId, userId1), eq(messages.receiverId, userId2)),
          and(eq(messages.senderId, userId2), eq(messages.receiverId, userId1))
        )
      )
      .orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages).values(message).returning();
    return newMessage;
  }

  // Payments
  async getPayments(userId: string, role: "trainer" | "student"): Promise<Payment[]> {
    if (role === "trainer") {
      return await db.select().from(payments).where(eq(payments.trainerId, userId)).orderBy(desc(payments.createdAt));
    } else {
      return await db.select().from(payments).where(eq(payments.studentId, userId)).orderBy(desc(payments.createdAt));
    }
  }

  async getPaymentById(id: number): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [newPayment] = await db.insert(payments).values(payment).returning();
    return newPayment;
  }

  async updatePaymentStatus(id: number, status: string, paymentMethod?: string): Promise<Payment | undefined> {
    const updateData: any = { status };
    if (paymentMethod) updateData.paymentMethod = paymentMethod;
    if (status === "paid") updateData.paidAt = new Date();
    
    const [updated] = await db.update(payments).set(updateData).where(eq(payments.id, id)).returning();
    return updated;
  }

  // Wellness Check-ins
  async getWellnessCheckins(studentId: string, limit = 30): Promise<WellnessCheckin[]> {
    return await db.select().from(wellnessCheckins)
      .where(eq(wellnessCheckins.studentId, studentId))
      .orderBy(desc(wellnessCheckins.createdAt))
      .limit(limit);
  }

  async getTodayCheckin(studentId: string): Promise<WellnessCheckin | undefined> {
    const today = new Date().toISOString().split('T')[0];
    const [checkin] = await db.select().from(wellnessCheckins)
      .where(and(eq(wellnessCheckins.studentId, studentId), eq(wellnessCheckins.date, today)));
    return checkin;
  }

  async createWellnessCheckin(checkin: InsertWellnessCheckin): Promise<WellnessCheckin> {
    // Calculate recommended intensity based on sleep and stress
    let recommendedIntensity: "low" | "medium" | "high" = "medium";
    const avgWellness = (checkin.sleepQuality + (6 - checkin.stressLevel)) / 2;
    if (avgWellness < 2.5) recommendedIntensity = "low";
    else if (avgWellness > 3.5) recommendedIntensity = "high";

    const [newCheckin] = await db.insert(wellnessCheckins)
      .values({ ...checkin, recommendedIntensity })
      .returning();
    
    // Award points for check-in
    await this.addPoints(checkin.studentId, POINTS.DAILY_CHECKIN, "checkin", "Check-in de bienestar diario");
    
    return newCheckin;
  }

  // Points & Rewards
  async getStudentPoints(studentId: string): Promise<StudentPoints | undefined> {
    const [points] = await db.select().from(studentPoints).where(eq(studentPoints.studentId, studentId));
    return points;
  }

  async getOrCreateStudentPoints(studentId: string): Promise<StudentPoints> {
    let points = await this.getStudentPoints(studentId);
    if (!points) {
      [points] = await db.insert(studentPoints).values({ studentId }).returning();
    }
    return points;
  }

  async addPoints(studentId: string, points: number, type: string, description: string): Promise<StudentPoints> {
    const current = await this.getOrCreateStudentPoints(studentId);
    
    // Log the transaction
    await db.insert(pointTransactions).values({
      studentId,
      points,
      type: type as "workout" | "checkin" | "bonus" | "redeemed",
      description,
    });

    // Update totals (never let a manual deduction push the total below zero)
    const updateData: any = {
      totalPoints: Math.max(0, current.totalPoints + points),
      updatedAt: new Date(),
    };
    if (type === "workout") updateData.workoutsCompleted = current.workoutsCompleted + 1;
    if (type === "checkin") updateData.checkinsCompleted = current.checkinsCompleted + 1;

    const [updated] = await db.update(studentPoints)
      .set(updateData)
      .where(eq(studentPoints.studentId, studentId))
      .returning();
    return updated;
  }

  async getPointTransactions(studentId: string, limit = 50): Promise<PointTransaction[]> {
    return await db.select().from(pointTransactions)
      .where(eq(pointTransactions.studentId, studentId))
      .orderBy(desc(pointTransactions.createdAt))
      .limit(limit);
  }

  // Workout Completions
  async completeWorkout(studentId: string, routineId: number): Promise<WorkoutCompletion> {
    const [completion] = await db.insert(workoutCompletions)
      .values({ studentId, routineId })
      .returning();
    
    // Award points
    await this.addPoints(studentId, POINTS.WORKOUT_COMPLETED, "workout", "Entrenamiento completado");
    
    return completion;
  }

  async getWorkoutCompletions(studentId: string): Promise<WorkoutCompletion[]> {
    return await db.select().from(workoutCompletions)
      .where(eq(workoutCompletions.studentId, studentId))
      .orderBy(desc(workoutCompletions.completedAt));
  }

  // Trainer Subscriptions
  async getTrainerSubscription(trainerId: string): Promise<TrainerSubscription | undefined> {
    const [sub] = await db.select().from(trainerSubscriptions).where(eq(trainerSubscriptions.trainerId, trainerId));
    return sub;
  }

  async getTrainerStudentCount(trainerId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(routines)
      .where(and(eq(routines.trainerId, trainerId), sql`${routines.studentId} IS NOT NULL`));
    return Number(result[0]?.count || 0);
  }

  async setTrainerPremium(trainerId: string, isPremium: boolean, expiresAt?: Date): Promise<TrainerSubscription> {
    const existing = await this.getTrainerSubscription(trainerId);
    if (existing) {
      const [updated] = await db.update(trainerSubscriptions)
        .set({ isPremium, expiresAt })
        .where(eq(trainerSubscriptions.trainerId, trainerId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(trainerSubscriptions)
      .values({ trainerId, isPremium, expiresAt })
      .returning();
    return created;
  }

  // Trainer Alerts - get students with high stress or inactive 72+ hours
  async getTrainerAlerts(trainerId: string): Promise<StudentAlert[]> {
    const alerts: StudentAlert[] = [];
    
    // Get trainer's students (students with routines assigned by this trainer)
    const trainerRoutines = await db.select().from(routines)
      .where(and(eq(routines.trainerId, trainerId), sql`${routines.studentId} IS NOT NULL`));
    
    const studentIds = Array.from(new Set(trainerRoutines.map(r => r.studentId).filter(Boolean))) as string[];
    
    for (const studentId of studentIds) {
      // Get student info
      const [student] = await db.select().from(users).where(eq(users.id, studentId));
      const studentName = student ? `${student.firstName || ''} ${student.lastName || ''}`.trim() || 'Alumno' : 'Alumno';
      
      // Check for high stress (4-5 in last check-in)
      const [latestCheckin] = await db.select().from(wellnessCheckins)
        .where(eq(wellnessCheckins.studentId, studentId))
        .orderBy(desc(wellnessCheckins.createdAt))
        .limit(1);
      
      if (latestCheckin && latestCheckin.stressLevel >= 4) {
        alerts.push({
          studentId,
          studentName,
          alertType: "high_stress",
          stressLevel: latestCheckin.stressLevel,
          checkinDate: latestCheckin.date,
        });
      }
      
      // Check for inactivity (72+ hours since last workout or check-in)
      const [lastWorkout] = await db.select().from(workoutCompletions)
        .where(eq(workoutCompletions.studentId, studentId))
        .orderBy(desc(workoutCompletions.completedAt))
        .limit(1);
      
      const lastActivityDate = lastWorkout?.completedAt || latestCheckin?.createdAt;
      if (lastActivityDate) {
        const hoursSinceActivity = (Date.now() - new Date(lastActivityDate).getTime()) / (1000 * 60 * 60);
        if (hoursSinceActivity >= 72) {
          // Don't add duplicate if already flagged for stress
          if (!alerts.find(a => a.studentId === studentId)) {
            alerts.push({
              studentId,
              studentName,
              alertType: "inactive",
              lastActivity: new Date(lastActivityDate),
            });
          }
        }
      } else {
        // No activity at all
        if (!alerts.find(a => a.studentId === studentId)) {
          alerts.push({
            studentId,
            studentName,
            alertType: "inactive",
          });
        }
      }
    }
    
    return alerts;
  }

  // Trainer Student Control Center — real-time snapshot for the students list
  async getStudentsOverview(): Promise<StudentOverview[]> {
    const students = await this.getStudents();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const overview: StudentOverview[] = [];
    for (const student of students) {
      if (!student.id) continue;

      const points = await this.getOrCreateStudentPoints(student.id);
      const { level, progressPercent } = getLevelProgress(points.totalPoints);

      const [latestCheckin] = await db.select().from(wellnessCheckins)
        .where(eq(wellnessCheckins.studentId, student.id))
        .orderBy(desc(wellnessCheckins.createdAt))
        .limit(1);

      // Adherence: % of the last 7 days that had at least one workout or check-in
      const recentWorkouts = await db.select().from(workoutCompletions)
        .where(and(eq(workoutCompletions.studentId, student.id), sql`${workoutCompletions.completedAt} >= ${sevenDaysAgo}`));
      const recentCheckins = await db.select().from(wellnessCheckins)
        .where(and(eq(wellnessCheckins.studentId, student.id), sql`${wellnessCheckins.createdAt} >= ${sevenDaysAgo}`));

      const activeDays = new Set<string>();
      recentWorkouts.forEach(w => w.completedAt && activeDays.add(new Date(w.completedAt).toISOString().split('T')[0]));
      recentCheckins.forEach(c => c.createdAt && activeDays.add(new Date(c.createdAt).toISOString().split('T')[0]));
      const adherencePercent = Math.round((activeDays.size / 7) * 100);

      const studentProfile = await this.getProfile(student.id);

      overview.push({
        id: student.id,
        email: student.email ?? null,
        firstName: student.firstName ?? null,
        lastName: student.lastName ?? null,
        profileImageUrl: student.profileImageUrl ?? null,
        totalPoints: points.totalPoints,
        level,
        progressPercent,
        workoutsCompleted: points.workoutsCompleted,
        checkinsCompleted: points.checkinsCompleted,
        latestCheckin: latestCheckin || null,
        adherencePercent,
        alert: getWellnessAlert(latestCheckin),
        subscriptionActive: isSubscriptionActive(studentProfile?.subscriptionEndDate),
        subscriptionEndDate: studentProfile?.subscriptionEndDate ?? null,
        subscriptionPaymentPending: studentProfile?.subscriptionPaymentPending ?? false,
      });
    }

    return overview;
  }

  async getStudentDetailForTrainer(studentId: string): Promise<StudentDetail | undefined> {
    const [student] = await db.select().from(users).where(eq(users.id, studentId));
    if (!student) return undefined;
    const studentProfile = await this.getProfile(studentId);

    const points = await this.getOrCreateStudentPoints(studentId);
    const { level, progressPercent } = getLevelProgress(points.totalPoints);

    const wellnessHistory = await this.getWellnessCheckins(studentId, 30);

    // Weekly points history (last 6 weeks) derived from the point transactions log
    const transactions = await db.select().from(pointTransactions)
      .where(eq(pointTransactions.studentId, studentId))
      .orderBy(desc(pointTransactions.createdAt))
      .limit(200);

    const weekBuckets = new Map<string, number>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - i * 7 - now.getDay());
      const label = `Sem. ${weekStart.getDate()}/${weekStart.getMonth() + 1}`;
      weekBuckets.set(label, 0);
    }
    const bucketLabels = Array.from(weekBuckets.keys());
    for (const tx of transactions) {
      if (!tx.createdAt) continue;
      const created = new Date(tx.createdAt);
      const weeksAgo = Math.floor((now.getTime() - created.getTime()) / (7 * 24 * 60 * 60 * 1000));
      const idx = bucketLabels.length - 1 - weeksAgo;
      if (idx >= 0 && idx < bucketLabels.length) {
        const label = bucketLabels[idx];
        weekBuckets.set(label, (weekBuckets.get(label) || 0) + tx.points);
      }
    }
    const weeklyPoints = bucketLabels.map(weekLabel => ({ weekLabel, points: weekBuckets.get(weekLabel) || 0 }));

    // Routines assigned to this student, flagged as completed if a matching completion exists
    const studentRoutines = await this.getRoutines("student", studentId);
    const completions = await this.getWorkoutCompletions(studentId);
    const latestCompletionByRoutine = new Map<number, Date>();
    completions.forEach(c => {
      if (!c.completedAt) return;
      const existing = latestCompletionByRoutine.get(c.routineId);
      if (!existing || new Date(c.completedAt) > existing) {
        latestCompletionByRoutine.set(c.routineId, new Date(c.completedAt));
      }
    });

    const routinesWithStatus = studentRoutines.map(routine => ({
      ...routine,
      completed: latestCompletionByRoutine.has(routine.id),
      completedAt: latestCompletionByRoutine.get(routine.id) || null,
    }));

    return {
      profile: {
        id: student.id,
        email: student.email ?? null,
        firstName: student.firstName ?? null,
        lastName: student.lastName ?? null,
        profileImageUrl: student.profileImageUrl ?? null,
        goals: studentProfile?.goals ?? null,
        stats: (studentProfile?.stats as StudentDetail["profile"]["stats"]) ?? null,
        rewardsText: studentProfile?.rewardsText ?? null,
      },
      points,
      level,
      progressPercent,
      wellnessHistory,
      weeklyPoints,
      routines: routinesWithStatus,
    };
  }

  // Exercise Completions
  async completeExercise(studentId: string, routineId: number, exerciseId: number): Promise<ExerciseCompletion> {
    const [completion] = await db.insert(exerciseCompletions)
      .values({ studentId, routineId, exerciseId })
      .returning();
    return completion;
  }

  async getExerciseCompletions(studentId: string, routineId: number): Promise<ExerciseCompletion[]> {
    return await db.select().from(exerciseCompletions)
      .where(and(
        eq(exerciseCompletions.studentId, studentId),
        eq(exerciseCompletions.routineId, routineId)
      ));
  }

  // Exercise Templates
  async getExerciseTemplates(trainerId: string): Promise<ExerciseTemplate[]> {
    return await db.select().from(exerciseTemplates)
      .where(eq(exerciseTemplates.trainerId, trainerId))
      .orderBy(desc(exerciseTemplates.createdAt));
  }

  async getExerciseTemplateById(id: number): Promise<ExerciseTemplate | undefined> {
    const [template] = await db.select().from(exerciseTemplates).where(eq(exerciseTemplates.id, id));
    return template;
  }

  async createExerciseTemplate(template: InsertExerciseTemplate): Promise<ExerciseTemplate> {
    const exercises = template.exercises as {
      exerciseName: string;
      sets: string;
      reps: string;
      weight?: string;
      rest?: string;
      notes?: string;
    }[] | null | undefined;
    const [created] = await db.insert(exerciseTemplates).values({
      trainerId: template.trainerId,
      name: template.name,
      description: template.description,
      exercises,
    }).returning();
    return created;
  }

  async deleteExerciseTemplate(id: number): Promise<void> {
    await db.delete(exerciseTemplates).where(eq(exerciseTemplates.id, id));
  }

  async createRoutinesFromTemplate(templateId: number, studentIds: string[]): Promise<Routine[]> {
    const [template] = await db.select().from(exerciseTemplates).where(eq(exerciseTemplates.id, templateId));
    if (!template) throw new Error("Template not found");
    
    const createdRoutines: Routine[] = [];
    for (const studentId of studentIds) {
      const routine = await this.createRoutine({
        trainerId: template.trainerId,
        studentId,
        title: template.name,
        description: template.description || undefined,
        exercises: (template.exercises || []).map((ex, idx) => ({
          day: "Lunes", // Default day
          exerciseName: ex.exerciseName,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight || undefined,
          rest: ex.rest || undefined,
          notes: ex.notes || undefined,
          order: idx + 1,
        })),
      });
      createdRoutines.push(routine);
    }
    return createdRoutines;
  }

  // Leaderboard - anonymous ranking
  async getLeaderboard(limit = 5): Promise<{ rank: number; points: number; studentId: string }[]> {
    const results = await db.select({
      studentId: studentPoints.studentId,
      points: studentPoints.totalPoints,
    })
      .from(studentPoints)
      .orderBy(desc(studentPoints.totalPoints))
      .limit(limit);
    
    return results.map((r, idx) => ({
      rank: idx + 1,
      points: r.points,
      studentId: r.studentId,
    }));
  }

  // Exercise Library
  async getExercisesLibrary(): Promise<ExerciseLibraryItem[]> {
    return await db.select().from(exercisesLibrary).orderBy(exercisesLibrary.muscleGroup, exercisesLibrary.name);
  }

  async createExerciseLibraryItem(item: InsertExerciseLibrary): Promise<ExerciseLibraryItem> {
    const [created] = await db.insert(exercisesLibrary).values(item).returning();
    return created;
  }

  async replaceSeededExercisesLibrary(items: InsertExerciseLibrary[]): Promise<void> {
    // Only wipes system-seeded rows (createdBy IS NULL); trainer-added exercises are preserved.
    await db.delete(exercisesLibrary).where(sql`${exercisesLibrary.createdBy} IS NULL`);
    const batchSize = 200;
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      if (batch.length > 0) {
        await db.insert(exercisesLibrary).values(batch);
      }
    }
  }

  // Student Invites
  async createStudentInvite(invite: InsertStudentInvite & { trainerId: string }): Promise<StudentInvite> {
    const token = crypto.randomBytes(8).toString("hex");
    const [created] = await db.insert(studentInvites).values({ ...invite, token }).returning();
    return created;
  }

  async getStudentInvitesByTrainer(trainerId: string): Promise<StudentInvite[]> {
    return await db.select().from(studentInvites)
      .where(eq(studentInvites.trainerId, trainerId))
      .orderBy(desc(studentInvites.createdAt));
  }

  async getStudentInviteByToken(token: string): Promise<StudentInvite | undefined> {
    const [invite] = await db.select().from(studentInvites).where(eq(studentInvites.token, token));
    return invite;
  }

  async claimStudentInvite(token: string, userId: string): Promise<{ invite: StudentInvite; profile: Profile }> {
    const invite = await this.getStudentInviteByToken(token);
    if (!invite) {
      throw new Error("INVITE_NOT_FOUND");
    }
    if (invite.status === "claimed" && invite.claimedUserId !== userId) {
      throw new Error("INVITE_ALREADY_CLAIMED");
    }

    const existingProfile = await this.getProfile(userId);
    if (existingProfile && existingProfile.role === "trainer") {
      throw new Error("ACCOUNT_IS_TRAINER");
    }

    const profile = await this.upsertProfile({
      userId,
      role: "student",
      bio: existingProfile?.bio ?? invite.notes ?? null,
      goals: existingProfile?.goals ?? null,
      stats: existingProfile?.stats ?? null,
    });

    // Make sure the student's XP/wellness state starts clean (0 points, no check-ins) as requested.
    await this.getOrCreateStudentPoints(userId);

    let updatedInvite = invite;
    if (invite.status !== "claimed") {
      const [claimed] = await db.update(studentInvites)
        .set({ status: "claimed", claimedUserId: userId, claimedAt: new Date() })
        .where(eq(studentInvites.id, invite.id))
        .returning();
      updatedInvite = claimed;
    }

    return { invite: updatedInvite, profile };
  }

  // Blog
  async getBlogPosts(userId: string): Promise<(BlogPost & { likeCount: number; saveCount: number; likedByMe: boolean; savedByMe: boolean })[]> {
    const posts = await db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt));
    const results = await Promise.all(posts.map(async (post) => {
      const likes = await db.select().from(blogLikes).where(eq(blogLikes.postId, post.id));
      const saves = await db.select().from(blogSaves).where(eq(blogSaves.postId, post.id));
      return {
        ...post,
        likeCount: likes.length,
        saveCount: saves.length,
        likedByMe: likes.some(l => l.userId === userId),
        savedByMe: saves.some(s => s.userId === userId),
      };
    }));
    return results;
  }

  async createBlogPost(post: InsertBlogPost): Promise<BlogPost> {
    const [created] = await db.insert(blogPosts).values(post).returning();
    return created;
  }

  async toggleBlogLike(postId: number, userId: string): Promise<{ liked: boolean; likeCount: number }> {
    const [existing] = await db.select().from(blogLikes)
      .where(and(eq(blogLikes.postId, postId), eq(blogLikes.userId, userId)));
    if (existing) {
      await db.delete(blogLikes).where(eq(blogLikes.id, existing.id));
    } else {
      await db.insert(blogLikes).values({ postId, userId });
    }
    const likes = await db.select().from(blogLikes).where(eq(blogLikes.postId, postId));
    return { liked: !existing, likeCount: likes.length };
  }

  async toggleBlogSave(postId: number, userId: string): Promise<{ saved: boolean; saveCount: number }> {
    const [existing] = await db.select().from(blogSaves)
      .where(and(eq(blogSaves.postId, postId), eq(blogSaves.userId, userId)));
    if (existing) {
      await db.delete(blogSaves).where(eq(blogSaves.id, existing.id));
    } else {
      await db.insert(blogSaves).values({ postId, userId });
    }
    const saves = await db.select().from(blogSaves).where(eq(blogSaves.postId, postId));
    return { saved: !existing, saveCount: saves.length };
  }
}

export const storage = new DatabaseStorage();
