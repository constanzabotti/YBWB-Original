import { z } from 'zod';
import { insertProfileSchema, insertRoutineSchema, insertRoutineExerciseSchema, insertGuideSchema, insertMessageSchema, insertPaymentSchema, insertWellnessCheckinSchema, wellnessCheckinInputSchema, insertExerciseLibrarySchema, insertBlogPostSchema, insertStudentInviteSchema, activateSubscriptionSchema, profiles, routines, routineExercises, guides, messages, payments, wellnessCheckins, studentPoints, pointTransactions, workoutCompletions, trainerSubscriptions, exercisesLibrary, blogPosts, studentInvites, users } from './schema';
import type { StudentOverview, StudentDetail } from './schema';

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "El usuario debe tener al menos 3 caracteres")
  .max(30, "El usuario es demasiado largo")
  .regex(/^[a-zA-Z0-9_.]+$/, "Solo letras, números, punto y guion bajo");

export const passwordSchema = z
  .string()
  .min(6, "La contraseña debe tener al menos 6 caracteres")
  .max(100, "La contraseña es demasiado larga");

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  profiles: {
    get: {
      method: 'GET' as const,
      path: '/api/profiles/:userId',
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    update: {
      method: 'POST' as const, // Upsert
      path: '/api/profiles',
      input: insertProfileSchema,
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  routines: {
    list: {
      method: 'GET' as const,
      path: '/api/routines',
      input: z.object({
        role: z.enum(['trainer', 'student']),
        userId: z.string() // Filter routines for this user
      }),
      responses: {
        200: z.array(z.custom<typeof routines.$inferSelect & { exercises: typeof routineExercises.$inferSelect[] }>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/routines/:id',
      responses: {
        200: z.custom<typeof routines.$inferSelect & { exercises: typeof routineExercises.$inferSelect[] }>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/routines',
      input: insertRoutineSchema.extend({
        exercises: z.array(insertRoutineExerciseSchema)
      }),
      responses: {
        201: z.custom<typeof routines.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/routines/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  guides: {
    list: {
      method: 'GET' as const,
      path: '/api/guides',
      responses: {
        200: z.array(z.custom<typeof guides.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/guides/:slug',
      responses: {
        200: z.custom<typeof guides.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  users: {
    listStudents: {
        method: 'GET' as const,
        path: '/api/users/students',
        responses: {
            200: z.array(z.object({
                id: z.string(),
                email: z.string().nullable(),
                firstName: z.string().nullable(),
                lastName: z.string().nullable(),
                profileImageUrl: z.string().nullable(),
            })),
        }
    }
  },
  messages: {
    list: {
      method: 'GET' as const,
      path: '/api/messages/:otherUserId',
      responses: {
        200: z.array(z.custom<typeof messages.$inferSelect>()),
      },
    },
    send: {
      method: 'POST' as const,
      path: '/api/messages',
      input: insertMessageSchema,
      responses: {
        201: z.custom<typeof messages.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  payments: {
    list: {
      method: 'GET' as const,
      path: '/api/payments',
      responses: {
        200: z.array(z.custom<typeof payments.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/payments',
      input: insertPaymentSchema,
      responses: {
        201: z.custom<typeof payments.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    updateStatus: {
      method: 'PATCH' as const,
      path: '/api/payments/:id',
      input: z.object({
        status: z.enum(['pending', 'paid', 'cancelled']),
        paymentMethod: z.enum(['card', 'venmo', 'zelle', 'cash']).optional(),
      }),
      responses: {
        200: z.custom<typeof payments.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  wellness: {
    list: {
      method: 'GET' as const,
      path: '/api/wellness',
      responses: {
        200: z.array(z.custom<typeof wellnessCheckins.$inferSelect>()),
      },
    },
    today: {
      method: 'GET' as const,
      path: '/api/wellness/today',
      responses: {
        200: z.custom<typeof wellnessCheckins.$inferSelect>().nullable(),
      },
    },
    checkin: {
      method: 'POST' as const,
      path: '/api/wellness/checkin',
      input: wellnessCheckinInputSchema,
      responses: {
        201: z.custom<typeof wellnessCheckins.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  points: {
    get: {
      method: 'GET' as const,
      path: '/api/points',
      responses: {
        200: z.custom<typeof studentPoints.$inferSelect>(),
      },
    },
    transactions: {
      method: 'GET' as const,
      path: '/api/points/transactions',
      responses: {
        200: z.array(z.custom<typeof pointTransactions.$inferSelect>()),
      },
    },
  },
  workouts: {
    complete: {
      method: 'POST' as const,
      path: '/api/workouts/complete',
      input: z.object({
        routineId: z.number(),
      }),
      responses: {
        201: z.custom<typeof workoutCompletions.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    completions: {
      method: 'GET' as const,
      path: '/api/workouts/completions',
      responses: {
        200: z.array(z.custom<typeof workoutCompletions.$inferSelect>()),
      },
    },
  },
  trainer: {
    subscription: {
      method: 'GET' as const,
      path: '/api/trainer/subscription',
      responses: {
        200: z.custom<typeof trainerSubscriptions.$inferSelect>().nullable(),
      },
    },
    studentCount: {
      method: 'GET' as const,
      path: '/api/trainer/students/count',
      responses: {
        200: z.object({ count: z.number(), limit: z.number(), isPremium: z.boolean() }),
      },
    },
    studentsOverview: {
      method: 'GET' as const,
      path: '/api/trainer/students-overview',
      responses: {
        200: z.array(z.custom<StudentOverview>()),
      },
    },
    studentDetail: {
      method: 'GET' as const,
      path: '/api/trainer/students/:studentId/detail',
      responses: {
        200: z.custom<StudentDetail>(),
        403: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    createInvite: {
      method: 'POST' as const,
      path: '/api/trainer/students/invite',
      input: insertStudentInviteSchema,
      responses: {
        201: z.object({ invite: z.custom<typeof studentInvites.$inferSelect>(), shareUrl: z.string() }),
        400: errorSchemas.validation,
        403: errorSchemas.validation,
      },
    },
    listInvites: {
      method: 'GET' as const,
      path: '/api/trainer/students/invites',
      responses: {
        200: z.array(z.custom<typeof studentInvites.$inferSelect>()),
        403: errorSchemas.validation,
      },
    },
    setStudentRewards: {
      method: 'POST' as const,
      path: '/api/trainer/students/:studentId/rewards',
      input: z.object({ rewardsText: z.string().nullable() }),
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        403: errorSchemas.validation,
      },
    },
    adjustPoints: {
      // Manual points correction/bonus by the trainer. `points` can be negative to deduct.
      method: 'POST' as const,
      path: '/api/trainer/students/:studentId/points/adjust',
      input: z.object({
        points: z.number().int().refine((v) => v !== 0, "points must not be zero").refine((v) => Math.abs(v) <= 100000, "points out of range"),
        description: z.string().max(200).optional(),
      }),
      responses: {
        200: z.custom<typeof studentPoints.$inferSelect>(),
        400: errorSchemas.validation,
        403: errorSchemas.validation,
      },
    },
  },
  subscription: {
    // Student-facing: what to show on the Paywall (trainer's payment link + my own status).
    info: {
      method: 'GET' as const,
      path: '/api/subscription/info',
      responses: {
        200: z.object({
          paymentLink: z.string().nullable(),
          hasSubscription: z.boolean(),
          paymentPending: z.boolean(),
        }),
      },
    },
    // Trainer-only: configure the external payment link (Stripe Payment Link, PayPal.me, etc.)
    setPaymentLink: {
      method: 'POST' as const,
      path: '/api/trainer/payment-link',
      input: z.object({ paymentLink: z.string().max(500).nullable() }),
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        400: errorSchemas.validation,
        403: errorSchemas.validation,
      },
    },
    // Student clicks "Ho già pagato" — notifies the trainer via chat + a pending badge.
    notifyPayment: {
      method: 'POST' as const,
      path: '/api/subscription/notify-payment',
      responses: {
        200: z.object({ ok: z.boolean() }),
        403: errorSchemas.validation,
      },
    },
    // Trainer activates a student's subscription: records the amount/method/duration paid and
    // computes the new access expiration date.
    activateStudent: {
      method: 'POST' as const,
      path: '/api/trainer/students/:studentId/subscription',
      input: activateSubscriptionSchema,
      responses: {
        200: z.object({ profile: z.custom<typeof profiles.$inferSelect>(), payment: z.custom<typeof payments.$inferSelect>() }),
        400: errorSchemas.validation,
        403: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    // Trainer manually revokes a student's access (e.g. refund/cancellation) ahead of the
    // subscription's natural expiration.
    deactivateStudent: {
      method: 'POST' as const,
      path: '/api/trainer/students/:studentId/subscription/deactivate',
      responses: {
        200: z.custom<typeof profiles.$inferSelect>(),
        403: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    // Trainer-only: payment history for one student, most recent first.
    paymentHistory: {
      method: 'GET' as const,
      path: '/api/trainer/students/:studentId/payments',
      responses: {
        200: z.array(z.custom<typeof payments.$inferSelect>()),
        403: errorSchemas.validation,
      },
    },
  },
  invites: {
    preview: {
      method: 'GET' as const,
      path: '/api/invites/:token/preview',
      responses: {
        200: z.object({ name: z.string(), trainerName: z.string(), status: z.enum(['pending', 'claimed']) }),
        404: errorSchemas.notFound,
      },
    },
    claim: {
      // When the caller isn't logged in yet, `username`/`password` are required
      // so the student's account is created as part of accepting the invite.
      method: 'POST' as const,
      path: '/api/invites/:token/claim',
      input: z.object({
        username: usernameSchema.optional(),
        password: passwordSchema.optional(),
      }).optional(),
      responses: {
        200: z.object({ invite: z.custom<typeof studentInvites.$inferSelect>(), profile: z.custom<typeof profiles.$inferSelect>() }),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
        409: errorSchemas.validation,
      },
    },
  },
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/auth/login',
      input: z.object({ username: z.string().min(1), password: z.string().min(1) }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.validation,
      },
    },
    logout: {
      method: 'POST' as const,
      path: '/api/auth/logout',
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
    // Migration path for accounts created before local login existed
    // (matches by email, only if no password has been set yet).
    activate: {
      method: 'POST' as const,
      path: '/api/auth/activate',
      input: z.object({
        email: z.string().trim().email("Email inválido"),
        username: usernameSchema,
        password: passwordSchema,
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
        409: errorSchemas.validation,
      },
    },
    changePassword: {
      method: 'POST' as const,
      path: '/api/auth/change-password',
      input: z.object({
        currentPassword: z.string().optional(),
        newPassword: passwordSchema,
      }),
      responses: {
        200: z.object({ message: z.string() }),
        400: errorSchemas.validation,
        401: errorSchemas.validation,
      },
    },
  },
  exercisesLibrary: {
    list: {
      method: 'GET' as const,
      path: '/api/exercises-library',
      responses: {
        200: z.array(z.custom<typeof exercisesLibrary.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/exercises-library',
      input: insertExerciseLibrarySchema,
      responses: {
        201: z.custom<typeof exercisesLibrary.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  blog: {
    list: {
      method: 'GET' as const,
      path: '/api/blog',
      responses: {
        200: z.array(z.custom<typeof blogPosts.$inferSelect & { likeCount: number; saveCount: number; likedByMe: boolean; savedByMe: boolean }>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/blog',
      input: insertBlogPostSchema,
      responses: {
        201: z.custom<typeof blogPosts.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    toggleLike: {
      method: 'POST' as const,
      path: '/api/blog/:id/like',
      responses: {
        200: z.object({ liked: z.boolean(), likeCount: z.number() }),
      },
    },
    toggleSave: {
      method: 'POST' as const,
      path: '/api/blog/:id/save',
      responses: {
        200: z.object({ saved: z.boolean(), saveCount: z.number() }),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
