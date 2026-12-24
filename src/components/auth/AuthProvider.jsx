"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  donor: "Donor",
  ngo: "NGO",
  rider: "Rider",
  admin: "Admin",
};

export function mapAuthError(error) {
  const msg = (error?.message ?? "").toLowerCase();
  if (msg.includes("invalid login credentials")) {
    return "Incorrect email or password. Please try again.";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "An account with this email already exists. Switch to Log In.";
  }
  if (msg.includes("password") && msg.includes("6")) {
    return "Password must be at least 6 characters long.";
  }
  if (msg.includes("email not confirmed")) {
    return "Email confirmation is still enabled in Supabase Auth settings. Turn off 'Confirm email' in Dashboard.";
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "Network error connecting to authentication service. Check your connection.";
  }
  return error?.message ?? "Authentication failed. Please try again.";
}

export async function fetchProfileWithRetry(supabase, userId, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("auth_user_id", userId)
      .maybeSingle();

    if (data && !error) return data;
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  return null;
}

export function AuthProvider({ children }) {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ngoProfile, setNgoProfile] = useState(null);
  const [loading, setLoading] = useState(configured);
  const mountedRef = useRef(true);

  const loadUserAndProfile = useCallback(async (knownUser = undefined) => {
    if (!configured) {
      if (mountedRef.current) setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      let currentUser = knownUser;
      if (currentUser === undefined) {
        const {
          data: { user: fetchedUser },
        } = await supabase.auth.getUser();
        currentUser = fetchedUser ?? null;
      }

      if (!mountedRef.current) return;
      setUser(currentUser);

      if (!currentUser) {
        setProfile(null);
        setNgoProfile(null);
        return;
      }

      const loadedProfile = await fetchProfileWithRetry(supabase, currentUser.id, 3);
      if (!mountedRef.current) return;
      setProfile(loadedProfile);

      if (loadedProfile?.role === "ngo") {
        const { data: ngoData } = await supabase
          .from("ngo_profiles")
          .select("*")
          .eq("profile_id", loadedProfile.id)
          .maybeSingle();
        if (mountedRef.current) setNgoProfile(ngoData ?? null);
      } else {
        setNgoProfile(null);
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    mountedRef.current = true;
    loadUserAndProfile();

    if (!configured) {
      return () => {
        mountedRef.current = false;
      };
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      loadUserAndProfile(session?.user ?? null);
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [configured, loadUserAndProfile]);

  const refreshProfile = useCallback(async () => {
    await loadUserAndProfile();
  }, [loadUserAndProfile]);

  const signOut = useCallback(async () => {
    if (configured) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setNgoProfile(null);
    window.location.assign("/");
  }, [configured]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        ngoProfile,
        loading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
