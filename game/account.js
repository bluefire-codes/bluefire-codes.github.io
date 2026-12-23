import { AuthClient } from "../assets/supabase-auth.js";
import { projectUrl, publishableKey } from "../auth-config.js";
import { openSlot } from "./progress.js?v=account1";

// Only Supabase login credentials use browser storage, matching the launcher.
// The game never stores a checkpoint or high score there.
export async function loadAccount() {
  if (!projectUrl || !publishableKey) return null;
  const storageKey = "bluefire.auth." + new URL(projectUrl).hostname;
  const storage = sessionStorage.getItem(storageKey) ? sessionStorage : localStorage;
  if (!storage.getItem(storageKey)) return null;
  const auth = new AuthClient({
    url: projectUrl + "/auth/v1",
    headers: { apikey: publishableKey },
    storageKey,
    storage,
    detectSessionInUrl: false,
  });
  return openSlot(auth, projectUrl, publishableKey);
}
