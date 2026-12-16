import { useCallback, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  getFreshFirebaseIdToken,
  isFirebaseConfigured,
  signInWithFirebaseGoogle,
  signOutFirebase,
  subscribeFirebaseAuthState,
} from '../lib/firebase';
import type {
  ChecklistProgress,
  GoogleProfileUser,
  ResolvedLocation,
  UserMapPreferences,
} from '../types/map';
import type { MissionProgressMap } from '../utils/missionTrackerLogic';
import {
  GUEST_PROFILE_ID,
  loadActiveGoogleUser,
  resolveProfileSignInState,
  sanitizeChecklistProgress,
  sanitizeMapPreferences,
  saveActiveGoogleUser,
  saveStoredProfileRecord,
} from '../utils/profileStorage';

export interface GoogleProfileFeedback {
  tone: 'ok' | 'info' | 'error';
  text: string;
}

export interface GoogleProfileState {
  user: GoogleProfileUser | null;
  configured: boolean;
  signingIn: boolean;
  feedback: GoogleProfileFeedback | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => void;
  clearFeedback: () => void;
  getIdToken: () => Promise<string | null>;
}

interface UseGoogleProfileOptions {
  checklistProgress: ChecklistProgress;
  missionProgress: MissionProgressMap;
  preferences: UserMapPreferences;
  customWaypoints: ResolvedLocation[];
  onRestoreProfileState: (
    progress: ChecklistProgress,
    preferences: UserMapPreferences,
    missionProgress?: MissionProgressMap,
    customWaypoints?: ResolvedLocation[]
  ) => void;
}

function mapFirebaseUserToProfile(fbUser: FirebaseUser): GoogleProfileUser {
  const displayName = fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Vice Explorer';
  const givenName = displayName.split(/\s+/)[0] || null;
  return {
    id: fbUser.uid,
    name: displayName,
    givenName,
    email: fbUser.email?.trim() || `${fbUser.uid}@users.gta6planner.local`,
    avatarUrl:
      fbUser.photoURL && fbUser.photoURL.startsWith('https://')
        ? fbUser.photoURL
        : null,
    signedInAt: new Date().toISOString(),
  };
}

function sanitizeMissionProgress(raw: unknown): MissionProgressMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: MissionProgressMap = {};
  for (const [missionId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!missionId || !Array.isArray(val)) continue;
    result[missionId] = Array.from(
      new Set(val.filter((id): id is string => typeof id === 'string' && id.length > 0))
    );
  }
  return result;
}

function mergeMissionMaps(
  localMap: MissionProgressMap,
  remoteMap: MissionProgressMap | undefined
): MissionProgressMap {
  if (!remoteMap) return localMap;
  const merged: MissionProgressMap = { ...localMap };
  for (const [missionId, remoteObjs] of Object.entries(remoteMap)) {
    const localObjs = merged[missionId] ?? [];
    merged[missionId] = Array.from(new Set([...localObjs, ...remoteObjs]));
  }
  return merged;
}

export function useGoogleProfile({
  checklistProgress,
  missionProgress,
  preferences,
  customWaypoints,
  onRestoreProfileState,
}: UseGoogleProfileOptions): GoogleProfileState {
  const [user, setUser] = useState<GoogleProfileUser | null>(() =>
    loadActiveGoogleUser()
  );
  const [signingIn, setSigningIn] = useState(false);
  const [feedback, setFeedback] = useState<GoogleProfileFeedback | null>(null);
  const [cloudReadyUid, setCloudReadyUid] = useState<string | null>(null);
  const configured = isFirebaseConfigured();

  const progressRef = useRef(checklistProgress);
  progressRef.current = checklistProgress;

  const missionProgressRef = useRef(missionProgress);
  missionProgressRef.current = missionProgress;

  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;

  const customWaypointsRef = useRef(customWaypoints);
  customWaypointsRef.current = customWaypoints;

  const onRestoreRef = useRef(onRestoreProfileState);
  onRestoreRef.current = onRestoreProfileState;

  const hydratedUidRef = useRef<string | null>(null);

  const hydrateFromCloud = useCallback(async (profileUser: GoogleProfileUser) => {
    const token = await getFreshFirebaseIdToken();
    if (!token) {
      setCloudReadyUid(profileUser.id);
      return;
    }

    try {
      const resp = await fetch('/api/planner/state', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!resp.ok) {
        setCloudReadyUid(profileUser.id);
        return;
      }
      const payload = (await resp.json()) as {
        state?: {
          checklistProgressJson?: string;
          missionProgressJson?: string;
          preferencesJson?: string;
          customWaypointsJson?: string;
        } | null;
      };

      const remote = payload.state;
      if (remote) {
        let parsedChecklist = progressRef.current;
        let parsedPrefs = preferencesRef.current;
        let parsedMissions: MissionProgressMap | undefined;
        let parsedWaypoints: ResolvedLocation[] | undefined;

        if (remote.checklistProgressJson) {
          try {
            parsedChecklist = sanitizeChecklistProgress(
              JSON.parse(remote.checklistProgressJson)
            );
          } catch {
            // ignore malformed JSON
          }
        }
        if (remote.preferencesJson) {
          try {
            parsedPrefs = sanitizeMapPreferences(
              JSON.parse(remote.preferencesJson),
              preferencesRef.current
            );
          } catch {
            // ignore malformed JSON
          }
        }
        if (remote.missionProgressJson) {
          try {
            parsedMissions = sanitizeMissionProgress(
              JSON.parse(remote.missionProgressJson)
            );
          } catch {
            // ignore malformed JSON
          }
        }
        if (remote.customWaypointsJson) {
          try {
            const rawWp = JSON.parse(remote.customWaypointsJson);
            if (Array.isArray(rawWp)) {
              parsedWaypoints = rawWp as ResolvedLocation[];
            }
          } catch {
            // ignore malformed JSON
          }
        }

        const mergedMissions = mergeMissionMaps(
          missionProgressRef.current,
          parsedMissions
        );

        onRestoreRef.current(
          parsedChecklist,
          parsedPrefs,
          mergedMissions,
          parsedWaypoints
        );
      }
    } catch {
      // Offline or transient failure: local storage keeps working seamlessly
    } finally {
      setCloudReadyUid(profileUser.id);
    }
  }, []);

  // Subscribe to Firebase Authentication state changes
  useEffect(() => {
    if (!configured) return;
    const unsubscribe = subscribeFirebaseAuthState((fbUser) => {
      if (!fbUser) {
        hydratedUidRef.current = null;
        setCloudReadyUid(null);
        return;
      }
      const mapped = mapFirebaseUserToProfile(fbUser);
      saveActiveGoogleUser(mapped);
      setUser(mapped);

      if (hydratedUidRef.current !== mapped.id) {
        hydratedUidRef.current = mapped.id;
        void hydrateFromCloud(mapped);
      }
    });
    return () => unsubscribe();
  }, [configured, hydrateFromCloud]);

  // Persist active profile's progress and preferences locally
  useEffect(() => {
    const profileId = user?.id ?? GUEST_PROFILE_ID;
    const timer = window.setTimeout(() => {
      saveStoredProfileRecord({
        profileId,
        user,
        checklistProgress,
        preferences,
        updatedAt: new Date().toISOString(),
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [user, checklistProgress, preferences]);

  // Persist active profile's planner state to Cloud SQL when authenticated
  useEffect(() => {
    if (!configured || !user || cloudReadyUid !== user.id) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        const token = await getFreshFirebaseIdToken();
        if (!token) return;
        try {
          await fetch('/api/planner/state', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              checklistProgressJson: JSON.stringify(checklistProgress),
              missionProgressJson: JSON.stringify(missionProgress),
              preferencesJson: JSON.stringify(preferences),
              customWaypointsJson: JSON.stringify(customWaypoints.slice(0, 200)),
            }),
          });
        } catch {
          // Silent fallback to local cache if network drops
        }
      })();
    }, 950);
    return () => window.clearTimeout(timer);
  }, [
    configured,
    user,
    cloudReadyUid,
    checklistProgress,
    missionProgress,
    preferences,
    customWaypoints,
  ]);

  const signInWithGoogle = useCallback(async () => {
    if (!configured) {
      setFeedback({
        tone: 'info',
        text: 'Google Sign-In is currently unavailable in this environment. Guest progress and JSON backups remain active.',
      });
      return;
    }

    setSigningIn(true);
    setFeedback(null);
    try {
      const fbUser = await signInWithFirebaseGoogle();
      const signedInUser = mapFirebaseUserToProfile(fbUser);
      saveActiveGoogleUser(signedInUser);
      setUser(signedInUser);

      const resolved = resolveProfileSignInState({
        user: signedInUser,
        currentProgress: progressRef.current,
        currentPreferences: preferencesRef.current,
      });

      onRestoreRef.current(
        resolved.mergedProgress,
        resolved.resolvedPreferences,
        missionProgressRef.current,
        customWaypointsRef.current
      );

      hydratedUidRef.current = signedInUser.id;
      await hydrateFromCloud(signedInUser);

      setFeedback({
        tone: 'ok',
        text: resolved.restoredExistingProfile
          ? `Welcome back, ${signedInUser.givenName || signedInUser.name}. Synced your saved progress and map preferences.`
          : `Signed in as ${signedInUser.name}. Checklist progress, missions, and map preferences are now synced to your account.`,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setFeedback({
          tone: 'info',
          text: 'Google sign-in popup was closed before completion.',
        });
      } else {
        setFeedback({
          tone: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to complete Google sign-in.',
        });
      }
    } finally {
      setSigningIn(false);
    }
  }, [configured, hydrateFromCloud]);

  const signOut = useCallback(() => {
    void signOutFirebase().catch(() => {});
    hydratedUidRef.current = null;
    setCloudReadyUid(null);
    saveActiveGoogleUser(null);
    setUser(null);
    setFeedback({
      tone: 'info',
      text: 'Signed out of Google profile. Your current progress remains saved locally as Guest.',
    });
  }, []);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const getIdToken = useCallback(async () => {
    return getFreshFirebaseIdToken();
  }, []);

  return {
    user,
    configured,
    signingIn,
    feedback,
    signInWithGoogle,
    signOut,
    clearFeedback,
    getIdToken,
  };
}
