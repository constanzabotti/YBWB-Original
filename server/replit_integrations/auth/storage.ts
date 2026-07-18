import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq, and, isNull } from "drizzle-orm";

// Interface for auth storage operations
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUnclaimedUserByEmail(email: string): Promise<User | undefined>;
  isUsernameTaken(username: string): Promise<boolean>;
  createLocalUser(data: { id: string; username: string; passwordHash: string; email?: string | null }): Promise<User>;
  setCredentials(id: string, username: string, passwordHash: string): Promise<User>;
  updatePassword(id: string, passwordHash: string): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username.toLowerCase()));
    return user;
  }

  // Used by the "activate my account" migration flow: matches an existing
  // account (created previously via Replit login) by email that has not yet
  // set up local username/password credentials.
  async getUnclaimedUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email.toLowerCase()), isNull(users.passwordHash)));
    return user;
  }

  async isUsernameTaken(username: string): Promise<boolean> {
    const existing = await this.getUserByUsername(username);
    return !!existing;
  }

  async createLocalUser(data: { id: string; username: string; passwordHash: string; email?: string | null }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        id: data.id,
        username: data.username.toLowerCase(),
        passwordHash: data.passwordHash,
        email: data.email ?? null,
      })
      .returning();
    return user;
  }

  async setCredentials(id: string, username: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ username: username.toLowerCase(), passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updatePassword(id: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
