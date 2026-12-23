import { AuthClient } from "../assets/supabase-auth.js";
import { projectUrl, publishableKey } from "../auth-config.js";
import { openSlot } from "./progress.js?v=realms3";
import { adminRequests } from "../admin.js?v=3";

// Only Supabase login credentials use browser storage, matching the launcher.
// The game never stores a checkpoint or high score there.
export async function loadAccount(preview = false) {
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
  // Verify the role on the server before entering the sandbox. Never open a save slot there.
  if (preview) {
    const rpc = adminRequests(auth, projectUrl, publishableKey);
    const { data } = await rpc("is_admin");
    if (data !== true) throw new Error("This account needs the admin role.");
    return { preview: true };
  }
  return openSlot(auth, projectUrl, publishableKey);
}
