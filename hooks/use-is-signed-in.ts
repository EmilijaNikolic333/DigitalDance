import { useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";

/** Whether someone is logged in, kept up to date as they log in or out. */
export function useIsSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  return signedIn;
}
