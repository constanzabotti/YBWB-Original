import { scrypt, randomBytes, timingSafeEqual, randomUUID } from "crypto";
import { promisify } from "util";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import connectPg from "connect-pg-simple";
import type { Express, RequestHandler } from "express";
import { authStorage } from "./replit_integrations/auth/storage";

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  if (!hashed || !salt) return false;
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  if (hashedBuf.length !== suppliedBuf.length) return false;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function newUserId(): string {
  return randomUUID();
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: sessionTtl,
    },
  });
}

// Shape kept identical to the previous Replit-OIDC session user
// (`{ claims: { sub: <userId> } }`) so every existing route handler that
// reads `(req.user as any).claims.sub` keeps working unchanged.
export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await authStorage.getUserByUsername(username.trim().toLowerCase());
        if (!user || !user.passwordHash) {
          return done(null, false, { message: "Usuario o contraseña incorrectos" });
        }
        const valid = await comparePasswords(password, user.passwordHash);
        if (!valid) {
          return done(null, false, { message: "Usuario o contraseña incorrectos" });
        }
        return done(null, { claims: { sub: user.id } });
      } catch (err) {
        return done(err as Error);
      }
    })
  );

  passport.serializeUser((user: any, cb) => cb(null, user?.claims?.sub));
  passport.deserializeUser(async (id: unknown, cb) => {
    try {
      if (typeof id !== "string") return cb(null, false);
      const user = await authStorage.getUser(id);
      if (!user) return cb(null, false);
      cb(null, { claims: { sub: id } });
    } catch (err) {
      cb(err as Error);
    }
  });
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};
