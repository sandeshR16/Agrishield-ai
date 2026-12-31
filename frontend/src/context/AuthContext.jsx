import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

const AuthContext = createContext(null);

function getEmailRedirectUrl() {
  if (typeof window === "undefined") return "http://localhost:5173/login";
  return `${window.location.origin}/login?verified=1`;
}

/**
 * After email verification or first sign-in, sync any grower/land/crop details
 * collected during sign-up into public.profiles when no profile row exists yet.
 * Note: user_metadata is strictly for pre-filling profile UX, never authorization.
 */
async function syncInitialProfileFromMetadata(user) {
  if (!user || !isSupabaseConfigured) return;
  const meta = user.user_metadata;
  if (!meta || typeof meta !== "object") return;

  const fullName = meta.full_name || meta.name || "";
  const hasDetails = Boolean(
    fullName ||
      meta.farm_location ||
      meta.primary_crops ||
      meta.land_area ||
      meta.farm_size ||
      meta.soil_type ||
      meta.irrigation_type,
  );
  if (!hasDetails) return;

  const { data: existing, error: fetchError } = await supabase
    .from("profiles")
    .select("id, full_name, farm_location, primary_crops, land_area, farm_size")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError) return;

  // Only populate if the user hasn't already saved their profile
  if (
    existing &&
    (existing.full_name ||
      existing.farm_location ||
      existing.primary_crops ||
      existing.land_area ||
      existing.farm_size)
  ) {
    return;
  }

  const landAreaNum =
    meta.land_area !== undefined && meta.land_area !== ""
      ? Number(meta.land_area)
      : null;
  const landUnit = meta.land_unit || "Acres";
  const farmSizeText =
    meta.farm_size ||
    (landAreaNum && !Number.isNaN(landAreaNum)
      ? `${landAreaNum} ${landUnit}`
      : "");

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name: String(fullName).trim(),
      phone: String(meta.phone || "").trim(),
      farm_location: String(meta.farm_location || "").trim(),
      primary_crops: String(meta.primary_crops || "").trim(),
      land_area:
        landAreaNum !== null && !Number.isNaN(landAreaNum) ? landAreaNum : null,
      land_unit: landUnit,
      farm_size: farmSizeText,
      soil_type: String(meta.soil_type || "").trim(),
      irrigation_type: String(meta.irrigation_type || "").trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const currentSession = data?.session ?? null;
        setSession(currentSession);
        setLoading(false);
        if (currentSession?.user) {
          syncInitialProfileFromMetadata(currentSession.user).catch(() => {});
        }
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setLoading(false);
      if (
        nextSession?.user &&
        (event === "SIGNED_IN" || event === "USER_UPDATED")
      ) {
        syncInitialProfileFromMetadata(nextSession.user).catch(() => {});
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          "Supabase is not configured yet. Add your project URL and publishable key to frontend/.env.local and restart Vite.",
        ),
      };
    }
    return supabase.auth.signInWithPassword({ email, password });
  }, []);

  const signUp = useCallback(async (email, password, profileMeta = {}) => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          "Supabase is not configured yet. Add your project URL and publishable key to frontend/.env.local and restart Vite.",
        ),
      };
    }
    return supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getEmailRedirectUrl(),
        data: profileMeta,
      },
    });
  }, []);

  const resendVerification = useCallback(async (email) => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error("Supabase is not configured yet."),
      };
    }
    return supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: getEmailRedirectUrl(),
      },
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          "Supabase is not configured yet. Add your project URL and publishable key to frontend/.env.local and restart Vite.",
        ),
      };
    }
    return supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/login?verified=1&provider=google`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSession(null);
      return { error: null };
    }
    return supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        isSupabaseConfigured,
        signIn,
        signUp,
        signInWithGoogle,
        resendVerification,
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
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
