import type { Express } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, authStorage } from "./replit_integrations/auth";
import { hashPassword, comparePasswords, newUserId } from "./localAuth";
import { insertProfileSchema, insertRoutineSchema, insertRoutineExerciseSchema, insertMessageSchema, insertExerciseLibrarySchema, insertBlogPostSchema, insertExerciseTemplateSchema, isSubscriptionActive } from "@shared/schema";
import { EXERCISES_CATALOG } from "./exercisesData";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  app.post(api.auth.login.path, (req, res, next) => {
    const parsed = api.auth.login.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Usuario y contraseña requeridos" });
    }
    passport.authenticate("local", (err: Error | null, user: Express.User | false) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: "Usuario o contraseña incorrectos" });
      req.login(user, async (loginErr) => {
        if (loginErr) return next(loginErr);
        const dbUser = await authStorage.getUser((user as any).claims.sub);
        res.json(dbUser);
      });
    })(req, res, next);
  });

  app.post(api.auth.logout.path, (req, res) => {
    req.logout(() => {
      res.json({ message: "Sesión cerrada" });
    });
  });

  // Lets an account created before local login existed (matched by the email
  // it already had) set up a username/password for the first time.
  app.post(api.auth.activate.path, async (req, res) => {
    const parsed = api.auth.activate.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Datos inválidos" });
    }
    const { email, username, password } = parsed.data;
    const existingUsername = await authStorage.getUserByUsername(username);
    if (existingUsername) {
      return res.status(409).json({ message: "Ese nombre de usuario ya está en uso" });
    }
    const account = await authStorage.getUnclaimedUserByEmail(email);
    if (!account) {
      return res.status(404).json({ message: "No encontramos una cuenta con ese email pendiente de activar" });
    }
    const passwordHash = await hashPassword(password);
    const updated = await authStorage.setCredentials(account.id, username, passwordHash);
    req.login({ claims: { sub: updated.id } }, (err) => {
      if (err) return res.status(500).json({ message: "Cuenta activada pero no se pudo iniciar sesión" });
      res.json(updated);
    });
  });

  app.post(api.auth.changePassword.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const parsed = api.auth.changePassword.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Datos inválidos" });
    }
    const userId = (req.user as any).claims.sub;
    const user = await authStorage.getUser(userId);
    if (!user) return res.sendStatus(401);
    if (user.passwordHash) {
      if (!parsed.data.currentPassword) {
        return res.status(400).json({ message: "Ingresá tu contraseña actual" });
      }
      const valid = await comparePasswords(parsed.data.currentPassword, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ message: "La contraseña actual no es correcta" });
      }
    }
    const passwordHash = await hashPassword(parsed.data.newPassword);
    await authStorage.updatePassword(userId, passwordHash);
    res.json({ message: "Contraseña actualizada" });
  });

  // Profiles
  app.get(api.profiles.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = String(req.params.userId);
    const profile = await storage.getProfile(userId);
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }
    res.json(profile);
  });

  app.post(api.profiles.update.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = api.profiles.update.input.parse(req.body);
      // Ensure user can only update their own profile or strict check
      if (input.userId !== (req.user as any).claims.sub) {
        return res.status(403).json({ message: "Cannot update another user's profile" });
      }
      const profile = await storage.upsertProfile(input);
      res.json(profile);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Routines
  app.get(api.routines.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
        // Parse query params if needed, but for now we trust the server logic
        // We could validate query params with z.object if passed
        const userId = (req.user as any).claims.sub;
        
        // Determine role from profile
        const profile = await storage.getProfile(userId);
        const role = profile?.role || "student"; // Default to student view if no profile? Or fail?

        const routines = await storage.getRoutines(role as "trainer" | "student", userId);
        res.json(routines);
    } catch (err) {
        res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.routines.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const id = parseInt(String(req.params.id));
    const routine = await storage.getRoutine(id);
    if (!routine) return res.status(404).json({ message: 'Routine not found' });
    
    // Authorization check: User must be the trainer OR the assigned student
    const userId = (req.user as any).claims.sub;
    if (routine.trainerId !== userId && routine.studentId !== userId) {
        return res.status(403).json({ message: "Unauthorized access to this routine" });
    }

    res.json(routine);
  });

  app.post(api.routines.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = api.routines.create.input.parse(req.body);
      const userId = (req.user as any).claims.sub;
      
      // Verify user is a trainer
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Only trainers can create routines" });
      }

      // Enforce trainerId
      if (input.trainerId !== userId) {
         return res.status(400).json({ message: "Invalid trainer ID" });
      }

      const routine = await storage.createRoutine(input);
      res.status(201).json(routine);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.routines.delete.path, async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);
      const id = parseInt(String(req.params.id));
      const routine = await storage.getRoutine(id);
      if (!routine) return res.status(404).json({ message: 'Routine not found' });

      const userId = (req.user as any).claims.sub;
      if (routine.trainerId !== userId) {
          return res.status(403).json({ message: "Only the creator can delete this routine" });
      }

      await storage.deleteRoutine(id);
      res.sendStatus(204);
  });

  // Guides
  app.get(api.guides.list.path, async (req, res) => {
    const guides = await storage.getGuides();
    res.json(guides);
  });

  app.get(api.guides.get.path, async (req, res) => {
    const guide = await storage.getGuideBySlug(String(req.params.slug));
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    res.json(guide);
  });

  // Users (Students list for trainers)
  app.get(api.users.listStudents.path, async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);
      
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      
      // If student, list trainers (all users with trainer role)
      if (profile?.role === "student") {
        const trainers = await storage.getTrainers();
        return res.json(trainers);
      }

      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Access denied" });
      }

      const students = await storage.getStudents();
      res.json(students);
  });

  app.get("/api/users/trainers", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const trainers = await storage.getTrainers();
    res.json(trainers);
  });

  // Messages
  app.get(api.messages.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const otherUserId = String(req.params.otherUserId);
    const msgs = await storage.getMessages(userId, otherUserId);
    res.json(msgs);
  });

  app.post(api.messages.send.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = api.messages.send.input.parse(req.body);
      const userId = (req.user as any).claims.sub;
      if (input.senderId !== userId) {
        return res.status(403).json({ message: "Cannot send message as another user" });
      }
      const msg = await storage.createMessage(input);
      res.status(201).json(msg);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Payments
  app.get(api.payments.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    const role = profile?.role || "student";
    const paymentsList = await storage.getPayments(userId, role as "trainer" | "student");
    res.json(paymentsList);
  });

  app.post(api.payments.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = api.payments.create.input.parse(req.body);
      const userId = (req.user as any).claims.sub;
      
      // Verify user is a trainer
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Solo los entrenadores pueden crear cobros" });
      }
      
      if (input.trainerId !== userId) {
        return res.status(400).json({ message: "ID de entrenador inválido" });
      }
      if (!Number.isInteger(input.amount) || input.amount <= 0) {
        return res.status(400).json({ message: "El monto debe ser un número positivo" });
      }

      const payment = await storage.createPayment(input);
      res.status(201).json(payment);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch(api.payments.updateStatus.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const id = parseInt(String(req.params.id));
      const input = api.payments.updateStatus.input.parse(req.body);
      const userId = (req.user as any).claims.sub;

      const existing = await storage.getPaymentById(id);
      if (!existing) {
        return res.status(404).json({ message: "Pago no encontrado" });
      }
      // Only the trainer who created the charge or the student it was billed to
      // may touch its status — otherwise any authenticated user could mark
      // someone else's payment as paid/cancelled.
      if (existing.trainerId !== userId && existing.studentId !== userId) {
        return res.status(403).json({ message: "No autorizado para modificar este pago" });
      }

      const updated = await storage.updatePaymentStatus(id, input.status, input.paymentMethod);
      if (!updated) {
        return res.status(404).json({ message: "Pago no encontrado" });
      }
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Wellness Check-ins
  app.get(api.wellness.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const checkins = await storage.getWellnessCheckins(userId);
    res.json(checkins);
  });

  app.get(api.wellness.today.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const checkin = await storage.getTodayCheckin(userId);
    res.json(checkin || null);
  });

  app.post(api.wellness.checkin.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const input = api.wellness.checkin.input.parse(req.body);
      
      // Check if already checked in today
      const existing = await storage.getTodayCheckin(userId);
      if (existing) {
        return res.status(400).json({ message: "Ya realizaste tu check-in de hoy" });
      }
      
      const checkin = await storage.createWellnessCheckin({
        ...input,
        sleepHours: input.sleepHours ?? 7,
        studentId: userId,
        date: new Date().toISOString().split('T')[0],
      });
      res.status(201).json(checkin);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Points & Rewards
  app.get(api.points.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const points = await storage.getOrCreateStudentPoints(userId);
    res.json(points);
  });

  app.get(api.points.transactions.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const transactions = await storage.getPointTransactions(userId);
    res.json(transactions);
  });

  // Workout Completions
  app.post(api.workouts.complete.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const { routineId } = z.object({ routineId: z.number().int().positive() }).parse(req.body);
      const routine = await storage.getRoutine(routineId);
      if (!routine || routine.studentId !== userId) {
        return res.status(403).json({ message: "No autorizado para completar esta rutina" });
      }
      const completion = await storage.completeWorkout(userId, routineId);
      res.status(201).json(completion);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.get(api.workouts.completions.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const completions = await storage.getWorkoutCompletions(userId);
    res.json(completions);
  });

  // Trainer Subscription
  app.get(api.trainer.subscription.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const subscription = await storage.getTrainerSubscription(userId);
    res.json(subscription || null);
  });

  app.get(api.trainer.studentCount.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const count = await storage.getTrainerStudentCount(userId);
    const subscription = await storage.getTrainerSubscription(userId);
    const isPremium = subscription?.isPremium || false;
    res.json({ 
      count, 
      limit: isPremium ? Infinity : 3, 
      isPremium 
    });
  });

  // Trainer Alerts
  app.get("/api/trainer/alerts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ver alertas" });
    }
    const alerts = await storage.getTrainerAlerts(userId);
    res.json(alerts);
  });

  // Trainer Student Control Center
  app.get(api.trainer.studentsOverview.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ver el centro de control" });
    }
    const overview = await storage.getStudentsOverview();
    res.json(overview);
  });

  app.get(api.trainer.studentDetail.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ver el detalle de un alumno" });
    }
    const detail = await storage.getStudentDetailForTrainer(String(req.params.studentId));
    if (!detail) return res.status(404).json({ message: "Alumno no encontrado" });
    res.json(detail);
  });

  app.post(api.trainer.setStudentRewards.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden definir premios" });
    }
    const parsed = api.trainer.setStudentRewards.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Datos inválidos", field: parsed.error.issues[0]?.path.join(".") });
    }
    const updated = await storage.setStudentRewardsText(String(req.params.studentId), parsed.data.rewardsText);
    res.json(updated);
  });

  app.post(api.trainer.adjustPoints.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ajustar puntos" });
    }
    const parsed = api.trainer.adjustPoints.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Datos inválidos", field: parsed.error.issues[0]?.path.join(".") });
    }
    const { points, description } = parsed.data;
    const updated = await storage.addPoints(
      String(req.params.studentId),
      points,
      "bonus",
      description?.trim() || (points > 0 ? "Bono manual del entrenador" : "Ajuste manual del entrenador"),
    );
    res.json(updated);
  });

  // Subscription / Paywall (hybrid manual payment link flow)
  app.get(api.subscription.info.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    const trainerProfile =
      profile?.role === "trainer" ? profile : await storage.getPrimaryTrainerProfile();
    res.json({
      paymentLink: trainerProfile?.paymentLink ?? null,
      hasSubscription: profile?.role === "trainer" ? true : isSubscriptionActive(profile?.subscriptionEndDate),
      paymentPending: profile?.subscriptionPaymentPending ?? false,
    });
  });

  app.post(api.subscription.setPaymentLink.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo los entrenadores pueden configurar el link de pago" });
    }
    const parsed = api.subscription.setPaymentLink.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Datos inválidos", field: parsed.error.issues[0]?.path.join(".") });
    }
    let paymentLink = parsed.data.paymentLink?.trim() || null;
    if (paymentLink) {
      try {
        const url = new URL(paymentLink);
        if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("invalid protocol");
      } catch {
        return res.status(400).json({ message: "El link de pago debe ser una URL válida (https://...)", field: "paymentLink" });
      }
    }
    const updated = await storage.setTrainerPaymentLink(userId, paymentLink);
    res.json(updated);
  });

  app.post(api.subscription.notifyPayment.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "student") {
      return res.status(403).json({ message: "Solo los alumnos pueden reportar un pago" });
    }
    await storage.setStudentPaymentPending(userId);

    // Best-effort: also drop a chat message to the trainer so it surfaces in their inbox,
    // not just as a badge in the Students list. Never block the pending-flag update on this.
    try {
      const trainerProfile = await storage.getPrimaryTrainerProfile();
      if (trainerProfile) {
        await storage.createMessage({
          senderId: userId,
          receiverId: trainerProfile.userId,
          content: "💳 Ho effettuato il pagamento del mio abbonamento. Per favore, attiva il mio account quando puoi. Grazie!",
        });
      }
    } catch (err) {
      console.error("Failed to send payment notification message:", err);
    }

    res.json({ ok: true });
  });

  app.post(api.subscription.activateStudent.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo los entrenadores pueden activar suscripciones" });
    }
    const parsed = api.subscription.activateStudent.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Datos inválidos", field: parsed.error.issues[0]?.path.join(".") });
    }
    const studentId = String(req.params.studentId);
    const studentProfile = await storage.getProfile(studentId);
    if (!studentProfile || studentProfile.role !== "student") {
      return res.status(404).json({ message: "Alumno no encontrado" });
    }
    const { profile: updated, payment } = await storage.activateStudentSubscription(studentId, userId, parsed.data);
    res.json({ profile: updated, payment });
  });

  app.post(api.subscription.deactivateStudent.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo los entrenadores pueden desactivar suscripciones" });
    }
    const studentId = String(req.params.studentId);
    const studentProfile = await storage.getProfile(studentId);
    if (!studentProfile || studentProfile.role !== "student") {
      return res.status(404).json({ message: "Alumno no encontrado" });
    }
    const updated = await storage.deactivateStudentSubscription(studentId);
    res.json(updated);
  });

  app.get(api.subscription.paymentHistory.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo los entrenadores pueden ver el historial de pagos" });
    }
    const studentId = String(req.params.studentId);
    const history = await storage.getStudentPaymentHistory(studentId);
    res.json(history);
  });

  // Student Invites (shareable "Crear Nuevo Alumno" links)
  app.post(api.trainer.createInvite.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden crear alumnos" });
    }
    const parsed = api.trainer.createInvite.input.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Datos inválidos", field: parsed.error.issues[0]?.path.join(".") });
    }
    const invite = await storage.createStudentInvite({ ...parsed.data, trainerId: userId });
    const shareUrl = `${req.protocol}://${req.get("host")}/?invite=${invite.token}`;
    res.status(201).json({ invite, shareUrl });
  });

  app.get(api.trainer.listInvites.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ver sus invitaciones" });
    }
    const invites = await storage.getStudentInvitesByTrainer(userId);
    res.json(invites);
  });

  app.get(api.invites.preview.path, async (req, res) => {
    const invite = await storage.getStudentInviteByToken(String(req.params.token));
    if (!invite) return res.status(404).json({ message: "Invitación no encontrada" });
    const trainer = await storage.getProfile(invite.trainerId);
    const trainerUser = trainer ? (await storage.getTrainers()).find(t => t.id === invite.trainerId) : undefined;
    res.json({
      name: invite.name,
      trainerName: trainerUser?.firstName || "tu entrenador",
      status: invite.status,
    });
  });

  app.post(api.invites.claim.path, async (req, res) => {
    const parsed = api.invites.claim.input?.safeParse(req.body ?? {});
    if (parsed && !parsed.success) {
      return res.status(400).json({ message: "Datos inválidos" });
    }
    const creds = parsed?.data;

    let userId: string;
    if (req.isAuthenticated()) {
      // Back-compat: an already-logged-in account accepting an invite.
      userId = (req.user as any).claims.sub;
    } else {
      if (!creds?.username || !creds?.password) {
        return res.status(400).json({ message: "Elegí un usuario y una contraseña para crear tu cuenta" });
      }
      const taken = await authStorage.isUsernameTaken(creds.username);
      if (taken) {
        return res.status(409).json({ message: "Ese nombre de usuario ya está en uso" });
      }
      const passwordHash = await hashPassword(creds.password);
      const newUser = await authStorage.createLocalUser({ id: newUserId(), username: creds.username, passwordHash });
      userId = newUser.id;
    }

    try {
      const result = await storage.claimStudentInvite(String(req.params.token), userId);
      if (!req.isAuthenticated()) {
        req.login({ claims: { sub: userId } }, (err) => {
          if (err) {
            console.error("Failed to log in new student after claiming invite:", err);
            return res.status(500).json({ message: "Cuenta creada pero no se pudo iniciar sesión" });
          }
          res.json(result);
        });
      } else {
        res.json(result);
      }
    } catch (err: any) {
      if (err.message === "INVITE_NOT_FOUND") return res.status(404).json({ message: "Invitación no encontrada" });
      if (err.message === "INVITE_ALREADY_CLAIMED") return res.status(409).json({ message: "Este link ya fue usado por otro alumno" });
      if (err.message === "ACCOUNT_IS_TRAINER") return res.status(409).json({ message: "Esta cuenta ya es de entrenador y no puede usarse como alumno invitado" });
      console.error("Failed to claim invite:", err);
      res.status(500).json({ message: "Error al aceptar la invitación" });
    }
  });

  // Exercise Completions
  app.post("/api/exercises/complete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const parsed = z.object({
        routineId: z.number().int().positive(),
        exerciseId: z.number().int().positive(),
      }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Datos inválidos" });
      }
      const { routineId, exerciseId } = parsed.data;
      const routine = await storage.getRoutine(routineId);
      if (!routine || routine.studentId !== userId) {
        return res.status(403).json({ message: "No autorizado para completar este ejercicio" });
      }
      const completion = await storage.completeExercise(userId, routineId, exerciseId);
      res.status(201).json(completion);
    } catch (err) {
      res.status(500).json({ message: "Error al completar ejercicio" });
    }
  });

  app.get("/api/exercises/completions/:routineId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const routineId = parseInt(req.params.routineId);
    const completions = await storage.getExerciseCompletions(userId, routineId);
    res.json(completions);
  });

  // Exercise Templates
  app.get("/api/templates", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const profile = await storage.getProfile(userId);
    if (profile?.role !== "trainer") {
      return res.status(403).json({ message: "Solo entrenadores pueden ver plantillas" });
    }
    const templates = await storage.getExerciseTemplates(userId);
    res.json(templates);
  });

  app.post("/api/templates", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Solo entrenadores pueden crear plantillas" });
      }
      const input = insertExerciseTemplateSchema.parse({ ...req.body, trainerId: userId });
      const template = await storage.createExerciseTemplate(input);
      res.status(201).json(template);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      res.status(500).json({ message: "Error al crear plantilla" });
    }
  });

  app.delete("/api/templates/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const id = parseInt(req.params.id);
    const template = await storage.getExerciseTemplateById(id);
    if (!template) return res.status(404).json({ message: "Plantilla no encontrada" });
    if (template.trainerId !== userId) {
      return res.status(403).json({ message: "Solo el creador puede eliminar esta plantilla" });
    }
    await storage.deleteExerciseTemplate(id);
    res.sendStatus(204);
  });

  // Assign an already-created routine to more students by duplicating it (and all its
  // exercises) into a fresh routine per selected student.
  app.post("/api/routines/:id/assign", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Solo i trainer possono assegnare routine" });
      }
      const routineId = parseInt(req.params.id);
      const existing = await storage.getRoutine(routineId);
      if (!existing || existing.trainerId !== userId) {
        return res.status(404).json({ message: "Routine non trovata" });
      }
      const { studentIds } = req.body as { studentIds: string[] };
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.status(400).json({ message: "Seleziona almeno un allievo" });
      }
      const routines = await storage.createRoutinesFromRoutine(routineId, studentIds);
      res.status(201).json(routines);
    } catch (err) {
      res.status(500).json({ message: "Errore durante l'assegnazione della routine" });
    }
  });

  app.post("/api/templates/:id/assign", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Solo entrenadores pueden asignar plantillas" });
      }
      const templateId = parseInt(req.params.id);
      const template = await storage.getExerciseTemplateById(templateId);
      if (!template || template.trainerId !== userId) {
        return res.status(404).json({ message: "Plantilla no encontrada" });
      }
      const parsed = z.object({ studentIds: z.array(z.string()).min(1) }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Selecciona al menos un alumno" });
      }
      const routines = await storage.createRoutinesFromTemplate(templateId, parsed.data.studentIds);
      res.status(201).json(routines);
    } catch (err) {
      res.status(500).json({ message: "Error al asignar plantilla" });
    }
  });

  // Leaderboard
  app.get("/api/leaderboard", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const limit = parseInt(req.query.limit as string) || 5;
    const leaderboard = await storage.getLeaderboard(limit);
    res.json(leaderboard);
  });

  // Exercise Library
  app.get(api.exercisesLibrary.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const items = await storage.getExercisesLibrary();
    res.json(items);
  });

  app.post(api.exercisesLibrary.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Solo entrenadores pueden agregar ejercicios" });
      }
      const input = insertExerciseLibrarySchema.parse({ ...req.body, createdBy: userId });
      const item = await storage.createExerciseLibraryItem(input);
      res.status(201).json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Blog
  app.get(api.blog.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const posts = await storage.getBlogPosts(userId);
    res.json(posts);
  });

  app.post(api.blog.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const userId = (req.user as any).claims.sub;
      const profile = await storage.getProfile(userId);
      if (profile?.role !== "trainer") {
        return res.status(403).json({ message: "Only the trainer can publish to the blog" });
      }
      const input = insertBlogPostSchema.parse({ ...req.body, authorId: userId });
      const post = await storage.createBlogPost(input);
      res.status(201).json(post);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.post(api.blog.toggleLike.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const postId = parseInt(String(req.params.id));
    const result = await storage.toggleBlogLike(postId, userId);
    res.json(result);
  });

  app.post(api.blog.toggleSave.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const userId = (req.user as any).claims.sub;
    const postId = parseInt(String(req.params.id));
    const result = await storage.toggleBlogSave(postId, userId);
    res.json(result);
  });

  // Seed Data
  await seedGuides();
  await seedExercisesLibrary();

  return httpServer;
}

async function seedExercisesLibrary() {
  // System-seeded rows have createdBy = null; trainer-added exercises always set createdBy.
  // Re-seeding replaces the system catalog in place without touching trainer-added exercises.
  //
  // Defensive by design: the catalog comes from a large generated list of exercise names.
  // If it's ever missing, malformed, or too heavy to process safely, we fall back to an
  // empty catalog instead of crashing the whole app on startup.
  try {
    const catalog = Array.isArray(EXERCISES_CATALOG) ? EXERCISES_CATALOG : [];
    // Seed the full catalog. It's inserted in batches (see replaceSeededExercisesLibrary),
    // so this stays fast even with 1000+ rows. A previous cap at the first 50 alphabetical
    // entries accidentally starved categories like Cross-Training/CrossFit, whose exercise
    // names sort later in the alphabet — keep seeding the whole list to avoid that bug.
    const items = catalog
      .filter((ex) => ex && typeof ex.name === "string" && ex.name.trim().length > 0)
      .map((ex) => ({
        name: ex.name.trim(),
        muscleGroup: ex.muscleGroup,
        category: ex.category,
        phase: ex.phase,
        // Real animated GIF when we have a confident match (see exercisesData.ts);
        // otherwise fall back to the in-house animated SVG so nothing is ever blank.
        demoType: (ex.gifUrl ? "video" : "animation") as "video" | "animation",
        videoUrl: ex.gifUrl ?? null,
      }));

    await storage.replaceSeededExercisesLibrary(items);
  } catch (error) {
    console.error("Failed to seed exercises library, continuing with empty catalog:", error);
  }
}

async function seedGuides() {
  const existing = await storage.getGuides();
  if (existing.length > 0) return; // Already seeded

  const guidesData = [
    {
      title: "Índice de Masa Corporal (IMC)",
      slug: "imc-bmi",
      category: "Concepts",
      content: `
# Índice de Masa Corporal (IMC)

El **Índice de Masa Corporal (IMC)** es una medida utilizada para determinar si una persona tiene un peso saludable para su estatura.

### ¿Cómo se calcula?
La fórmula es:
$$ IMC = Peso (kg) / Altura (m)^2 $$

### Interpretación:
- **Bajo peso**: < 18.5
- **Peso normal**: 18.5 - 24.9
- **Sobrepeso**: 25 - 29.9
- **Obesidad**: > 30

Recuerda que el IMC es solo una referencia y no distingue entre masa muscular y grasa.
      `
    },
    {
      title: "Importancia del Calentamiento",
      slug: "calentamiento",
      category: "Training",
      content: `
# La Importancia del Calentamiento Muscular

Calentar antes de entrenar es fundamental para preparar el cuerpo y prevenir lesiones.

### Beneficios:
1. **Aumento de la temperatura corporal**: Mejora la elasticidad muscular.
2. **Lubricación articular**: Prepara las articulaciones para la carga.
3. **Activación del sistema nervioso**: Mejora la conexión mente-músculo.

### Rutina Base de Calentamiento (5-10 min):
- 5 min de cardio ligero (caminar rápido o elíptica).
- Movilidad articular: Circunducción de cuello, hombros, cadera y tobillos.
- Series de aproximación: Realiza el primer ejercicio de tu rutina con muy poco peso para mecanizar el movimiento.
      `
    },
    {
      title: "Estiramientos y Flexibilidad",
      slug: "estiramientos",
      category: "Training",
      content: `
# Estiramientos: ¿Cuándo y Cómo?

Existen dos tipos principales de estiramientos que debes conocer:

1. **Estiramiento Dinámico (Pre-Entreno)**: Movimientos controlados que preparan al músculo. *Ejemplo: balanceos de pierna.*
2. **Estiramiento Estático (Post-Entreno)**: Mantener una posición por 20-30 segundos. Ayuda a relajar el músculo.

### Rutina Base de Estiramiento Post-Entreno:
- **Tren Superior**: Estiramiento de pectorales contra pared, tríceps tras nuca.
- **Tren Inferior**: Isquiosurales (tocar puntas), Cuádriceps (talón al glúteo), Glúteo (pierna cruzada).
      `
    },
    {
      title: "Nutrición y Hábitos Saludables",
      slug: "alimentacion-habitos",
      category: "Nutrition",
      content: `
# Guía de Alimentación Saludable y Hábitos

La nutrición es el 70% de tus resultados. No es dieta, es un estilo de vida.

### Pilares de una buena alimentación:
- **Proteína en cada comida**: Crucial para el músculo.
- **Fibra y Vegetales**: Para saciedad y salud intestinal.
- **Hidratación**: Bebe al menos 2-3 litros de agua al día.

### Hábitos para el Éxito:
- **Sueño (7-9h)**: El músculo crece mientras duermes, no mientras entrenas.
- **Consistencia**: Mejor 3 días a la semana siempre, que 5 días una semana y 0 la siguiente.
- **Descanso Muscular**: Deja al menos 48h antes de entrenar el mismo grupo muscular intensamente.
      `
    },
    {
      title: "Rutina de Enfriamiento",
      slug: "enfriamiento",
      category: "Training",
      content: `
# Rutina de Enfriamiento (Vuelta a la Calma)

No cortes el entreno de golpe. El enfriamiento ayuda a normalizar el pulso y reducir la rigidez.

### Pasos Sugeridos:
1. **Bajar intensidad**: 2-3 min de caminata lenta.
2. **Respiración profunda**: Inhala por la nariz 4 segundos, exhala por la boca 6 segundos.
3. **Estiramiento suave**: Enfócate en los músculos que más trabajaste hoy.
      `
    }
  ];

  for (const guide of guidesData) {
    await storage.createGuide(guide);
  }
}
