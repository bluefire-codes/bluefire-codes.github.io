import { projectUrl, publishableKey } from "./auth-config.js";

try {
  if (!projectUrl && !publishableKey) {
    await import("./account.js");
  } else {
    // A bad project configuration must never downgrade a cloud login to local storage.
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(projectUrl) ||
        !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publishableKey)) {
      throw new Error("Invalid Supabase public settings");
    }
    const { start } = await import("./cloud-account.js?v=2");
    await start(projectUrl, publishableKey);
  }
} catch {
  document.querySelector(".panel").hidden = false;
  document.querySelector("form").hidden = true;
  document.querySelector(".switch").hidden = true;
  document.querySelector("#intro").textContent =
    "Login is unavailable. Check your connection and browser storage, then reload.";
}
