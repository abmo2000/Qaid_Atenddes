"use client";

import { useEffect, useState, useCallback } from "react";
import { account, getMyProfile, AppUser } from "./appwrite";
import type { Models } from "appwrite";

interface SessionState {
  loading: boolean;
  authUser: Models.User<Models.Preferences> | null;
  profile: AppUser | null;
  error: string | null;
}

export function useSession() {
  const [state, setState] = useState<SessionState>({
    loading: true,
    authUser: null,
    profile: null,
    error: null,
  });

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const authUser = await account.get();
      const profile = await getMyProfile(authUser.$id);
      setState({ loading: false, authUser, profile, error: null });
    } catch {
      setState({ loading: false, authUser: null, profile: null, error: null });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await account.deleteSession("current");
    setState({ loading: false, authUser: null, profile: null, error: null });
  }, []);

  return { ...state, refresh, logout };
}
