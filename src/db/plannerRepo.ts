import { asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { chatMessages, chatSessions, plannerStates } from './schema.ts';

export interface StoredPlannerPayload {
  checklistProgressJson: string;
  missionProgressJson: string;
  preferencesJson: string;
  customWaypointsJson: string;
}

export interface PersistedChatSource {
  title: string;
  uri: string;
}

export interface PersistedChatMessageRecord {
  id: number;
  role: 'user' | 'model';
  content: string;
  sources: PersistedChatSource[];
  redirectedOffTopic: boolean;
  createdAt: string;
}

export async function getPlannerStateForUser(
  userId: number
): Promise<(StoredPlannerPayload & { updatedAt: string }) | null> {
  try {
    const rows = await db
      .select()
      .from(plannerStates)
      .where(eq(plannerStates.userId, userId))
      .limit(1);

    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      checklistProgressJson: row.checklistProgressJson,
      missionProgressJson: row.missionProgressJson,
      preferencesJson: row.preferencesJson,
      customWaypointsJson: row.customWaypointsJson,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Database query failed in getPlannerStateForUser:', error);
    throw new Error('Unable to load saved planner state.', { cause: error });
  }
}

export async function upsertPlannerStateForUser(
  userId: number,
  payload: StoredPlannerPayload
): Promise<{ updatedAt: string }> {
  try {
    const now = new Date();
    const result = await db
      .insert(plannerStates)
      .values({
        userId,
        checklistProgressJson: payload.checklistProgressJson,
        missionProgressJson: payload.missionProgressJson,
        preferencesJson: payload.preferencesJson,
        customWaypointsJson: payload.customWaypointsJson,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: plannerStates.userId,
        set: {
          checklistProgressJson: payload.checklistProgressJson,
          missionProgressJson: payload.missionProgressJson,
          preferencesJson: payload.preferencesJson,
          customWaypointsJson: payload.customWaypointsJson,
          updatedAt: now,
        },
      })
      .returning({ updatedAt: plannerStates.updatedAt });

    return {
      updatedAt: (result[0]?.updatedAt ?? now).toISOString(),
    };
  } catch (error) {
    console.error('Database upsert failed in upsertPlannerStateForUser:', error);
    throw new Error('Unable to save planner progress right now.', {
      cause: error,
    });
  }
}

async function getOrCreateLatestChatSession(userId: number, modelMode = 'hydrogen') {
  const existing = await db
    .select()
    .from(chatSessions)
    .where(eq(chatSessions.userId, userId))
    .orderBy(desc(chatSessions.updatedAt))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const created = await db
    .insert(chatSessions)
    .values({
      userId,
      title: 'Leonida Tactical Brief',
      modelMode,
    })
    .returning();

  return created[0];
}

export async function getChatHistoryForUser(
  userId: number
): Promise<{ sessionId: number | null; messages: PersistedChatMessageRecord[] }> {
  try {
    const existing = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.userId, userId))
      .orderBy(desc(chatSessions.updatedAt))
      .limit(1);

    if (existing.length === 0) {
      return { sessionId: null, messages: [] };
    }

    const session = existing[0];
    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, session.id))
      .orderBy(asc(chatMessages.id))
      .limit(100);

    const messages: PersistedChatMessageRecord[] = rows.map((row) => {
      let sources: PersistedChatSource[] = [];
      if (row.groundingSourcesJson) {
        try {
          const parsed = JSON.parse(row.groundingSourcesJson);
          if (Array.isArray(parsed)) {
            sources = parsed.filter(
              (s): s is PersistedChatSource =>
                Boolean(s && typeof s.title === 'string' && typeof s.uri === 'string')
            );
          }
        } catch {
          sources = [];
        }
      }
      return {
        id: row.id,
        role: row.role === 'model' ? 'model' : 'user',
        content: row.content,
        sources,
        redirectedOffTopic: row.redirectedOffTopic === 1,
        createdAt: row.createdAt.toISOString(),
      };
    });

    return { sessionId: session.id, messages };
  } catch (error) {
    console.error('Database query failed in getChatHistoryForUser:', error);
    throw new Error('Unable to load assistant history.', { cause: error });
  }
}

export async function appendChatExchangeForUser(input: {
  userId: number;
  modelMode: string;
  userText: string;
  modelText: string;
  sources: PersistedChatSource[];
  redirectedOffTopic: boolean;
}): Promise<number> {
  try {
    const session = await getOrCreateLatestChatSession(
      input.userId,
      input.modelMode
    );
    const now = new Date();

    await db.insert(chatMessages).values([
      {
        sessionId: session.id,
        role: 'user',
        content: input.userText,
        groundingSourcesJson: null,
        redirectedOffTopic: input.redirectedOffTopic ? 1 : 0,
        createdAt: now,
      },
      {
        sessionId: session.id,
        role: 'model',
        content: input.modelText,
        groundingSourcesJson:
          input.sources.length > 0 ? JSON.stringify(input.sources) : null,
        redirectedOffTopic: input.redirectedOffTopic ? 1 : 0,
        createdAt: new Date(now.getTime() + 1),
      },
    ]);

    await db
      .update(chatSessions)
      .set({
        modelMode: input.modelMode,
        updatedAt: new Date(),
      })
      .where(eq(chatSessions.id, session.id));

    return session.id;
  } catch (error) {
    console.error('Database write failed in appendChatExchangeForUser:', error);
    throw new Error('Unable to save assistant exchange.', { cause: error });
  }
}

export async function clearChatHistoryForUser(userId: number): Promise<void> {
  try {
    await db.delete(chatSessions).where(eq(chatSessions.userId, userId));
  } catch (error) {
    console.error('Database delete failed in clearChatHistoryForUser:', error);
    throw new Error('Unable to clear assistant history.', { cause: error });
  }
}
