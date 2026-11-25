// @impl:FR-SCHED-12 @impl:PREF-01
import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { userPreferences } from "../db/schema/preferences.ts";

export const CALENDAR_MODES = ["daily", "weekly", "agenda"] as const;
export const DENSITIES = ["compact", "comfortable"] as const;

export interface UserPreferencesView {
  userId: string;
  calendarMode: string | null;
  density: string;
  motion: boolean;
  ambience: boolean;
  version: number;
}

export interface UserPreferencesPatch {
  calendarMode?: string | null;
  density?: string;
  motion?: boolean;
  ambience?: boolean;
}

export const DEFAULT_PREFERENCES: Omit<UserPreferencesView, "userId"> = {
  calendarMode: null,
  density: "comfortable",
  motion: true,
  ambience: true,
  version: 0,
};

export function defaultPreferences(userId: string): UserPreferencesView {
  return { userId, ...DEFAULT_PREFERENCES };
}

type PreferencesRow = {
  calendarMode: string | null;
  density: string;
  motion: number;
  ambience: number;
  version: number;
};

function toView(userId: string, row: PreferencesRow): UserPreferencesView {
  return {
    userId,
    calendarMode: row.calendarMode,
    density: row.density,
    motion: row.motion === 1,
    ambience: row.ambience === 1,
    version: row.version,
  };
}

export async function getUserPreferences(userId: string): Promise<UserPreferencesView> {
  const [row] = await db
    .select({
      calendarMode: userPreferences.calendarMode,
      density: userPreferences.density,
      motion: userPreferences.motion,
      ambience: userPreferences.ambience,
      version: userPreferences.version,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId));

  if (!row) {
    return defaultPreferences(userId);
  }
  return toView(userId, row);
}

function validateCalendarMode(value: string | null): void {
  if (value !== null && !CALENDAR_MODES.includes(value as (typeof CALENDAR_MODES)[number])) {
    throw new Error("Invalid preference value");
  }
}

function validateDensity(value: string): void {
  if (!DENSITIES.includes(value as (typeof DENSITIES)[number])) {
    throw new Error("Invalid preference value");
  }
}

function validateBoolean(value: boolean): void {
  if (typeof value !== "boolean") {
    throw new Error("Invalid preference value");
  }
}

export async function patchUserPreferences(
  userId: string,
  patch: UserPreferencesPatch,
): Promise<UserPreferencesView> {
  const updates: {
    calendarMode?: string | null;
    density?: string;
    motion?: number;
    ambience?: number;
  } = {};

  if (patch.calendarMode !== undefined) {
    validateCalendarMode(patch.calendarMode);
    updates.calendarMode = patch.calendarMode;
  }

  if (patch.density !== undefined) {
    validateDensity(patch.density);
    updates.density = patch.density;
  }

  if (patch.motion !== undefined) {
    validateBoolean(patch.motion);
    updates.motion = patch.motion ? 1 : 0;
  }

  if (patch.ambience !== undefined) {
    validateBoolean(patch.ambience);
    updates.ambience = patch.ambience ? 1 : 0;
  }

  await db
    .insert(userPreferences)
    .values({ userId, ...updates })
    .onDuplicateKeyUpdate({
      set: {
        ...updates,
        version: sql`${userPreferences.version} + 1`,
        updatedAt: new Date(),
      },
    });

  return getUserPreferences(userId);
}
