import { adminDashboard } from "./admin.js?v=2";
import { AuthClient } from "./assets/supabase-auth.js";

const $ = selector => document.querySelector(selector);
const panel = $(".panel");
const form = $("form");
const email = $("#email");
const username = $("#username");
const password = $("#password");
const remember = $("#remember");
const submit = $(".primary");
const toggle = $("#switch");
const forgot = $("#forgot");
const logout = $("#logout");
const error = $("#error");
const notice = $("#notice");

const views = {
  login: ["Welcome back", "Log in with your email", "Log in"],
  signup: ["Create account", "Use your account on any device", "Sign up"],
  forgot: ["Reset password", "Enter your email to get a reset link", "Send link"],
  reset: ["New password", "Choose a new password for your account", "Save password"]
};
let mode;
let dashboard;

function revealPassword(show) {
  password.type = show ? "text" : "password";
  $("#reveal").setAttribute("aria-pressed", String(show));
}

function showForm(view, message = "") {
  dashboard.hide();
  mode = view;
  const [title, intro, action] = views[mode];
  document.title = action + " · Bluefire";
  $("#heading").textContent = title;
  $("#intro").textContent = intro;
  $(".primary span").textContent = action;
  for (const [input, visible] of [
    [username, mode === "signup"], [email, mode !== "reset"], [password, mode !== "forgot"]
  ]) {
    input.disabled = !visible;
    $("#" + input.id + "-group").hidden = !visible;
  }
  email.autocomplete = mode === "login" ? "username" : "email";
  password.autocomplete = mode === "login" ? "current-password" : "new-password";
  password.placeholder = mode === "login" ? "Your password" : "8+ characters";
  password.value = "";
  revealPassword(false);
  $(".options").hidden = mode === "forgot" || mode === "reset";
  forgot.hidden = mode !== "login";
  $(".switch").hidden = mode === "reset";
  $(".switch span").textContent = mode === "login" ? "Don’t have an account?" :
    mode === "signup" ? "Already have an account?" : "Remember your password?";
  toggle.textContent = mode === "login" ? "Sign up" : "Log in";
  notice.textContent = message;
  error.textContent = "";
  panel.hidden = false;
  logout.hidden = mode !== "reset";
}

function showHome() {
  mode = "home";
  dashboard.check();
  document.title = "Home · Bluefire";
  form.reset();
  revealPassword(false);
  panel.hidden = true;
  logout.hidden = false;
}

function authMessage(issue) {
  if (issue.status === 429) return "Too many attempts. Please wait before trying again.";
  switch (issue.code) {
    case "invalid_credentials": return "Check your email and password and try again.";
    case "email_not_confirmed": return "Confirm your email before logging in.";
    case "weak_password": return "Choose a longer, stronger password.";
    case "same_password": return "Choose a different password.";
    case "user_already_exists": return "Try logging in or resetting your password.";
    default: return "Couldn’t complete your request. Please try again later.";
  }
}

export async function start(projectUrl, publishableKey) {
  const redirectTo = new URL("./", location.href).href;
  const key = "bluefire.auth." + new URL(projectUrl).hostname;
  const callback = new URLSearchParams(location.hash.slice(1));
  const recovery = callback.get("type") === "recovery";
  // Keep tab sessions separate from remembered sessions, including on token refresh.
  let storage = localStorage.getItem(key) && !sessionStorage.getItem(key)
    ? localStorage : sessionStorage;
  const auth = new AuthClient({
    url: projectUrl + "/auth/v1",
    headers: { apikey: publishableKey },
    storageKey: key,
    storage: {
      getItem: name => storage.getItem(name),
      setItem: (name, value) => storage.setItem(name, value),
      removeItem: name => storage.removeItem(name)
    }
  });

  dashboard = adminDashboard(auth, projectUrl, publishableKey);
  $("#reveal").onclick = () => revealPassword(password.type === "password");
  toggle.onclick = () => {
    showForm(mode === "login" ? "signup" : "login");
    (mode === "signup" ? username : email).focus();
  };
  forgot.onclick = () => {
    showForm("forgot");
    email.focus();
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    error.textContent = notice.textContent = "";
    if (mode === "signup" && !username.value.trim()) {
      error.textContent = "Enter a username.";
      username.focus();
      return;
    }
    if ((mode === "signup" || mode === "reset") && password.value.length < 8) {
      error.textContent = "Use at least 8 characters for your password.";
      password.focus();
      return;
    }

    submit.disabled = toggle.disabled = forgot.disabled = logout.disabled = true;
    try {
      const address = email.value.trim();
      if (mode === "forgot") {
        const result = await auth.resetPasswordForEmail(address, { redirectTo });
        if (result.error) throw result.error;
        showForm("login", "If the account exists, check your email for a reset link.");
        return;
      }
      if (mode === "reset") {
        const result = await auth.updateUser({ password: password.value });
        if (result.error) throw result.error;
      } else {
        storage = remember.checked ? localStorage : sessionStorage;
        const credentials = { email: address, password: password.value };
        const result = mode === "signup"
          ? await auth.signUp({
              ...credentials,
              options: { emailRedirectTo: redirectTo, data: { username: username.value.trim() } }
            })
          : await auth.signInWithPassword(credentials);
        if (result.error) throw result.error;
        if (!result.data.session) {
          showForm("login", "Check your email for a confirmation link, then log in.");
          return;
        }
      }
      showHome();
    } catch (issue) {
      error.textContent = authMessage(issue);
    } finally {
      submit.disabled = toggle.disabled = forgot.disabled = logout.disabled = false;
    }
  };

  logout.onclick = async () => {
    logout.disabled = true;
    try {
      const result = await auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
    } catch {
      // Even if offline, remove this browser's session.
      storage.removeItem(key);
    } finally {
      logout.disabled = false;
      form.reset();
      showForm("login");
      email.focus();
    }
  };

  auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT" && !storage.getItem(key)) showForm("login");
  });
  const initialized = await auth.initialize();
  if (initialized.error || callback.has("error")) {
    history.replaceState(null, "", location.pathname);
    showForm("login");
    error.textContent = "This link couldn’t be verified. Please request a new one.";
    return;
  }
  const { data } = await auth.getSession();
  if (data.session) {
    if (recovery) showForm("reset");
    else showHome();
  } else {
    const hadLocalLogin = Object.keys(localStorage).some(name => name.startsWith("bluefire.account."));
    showForm("login", hadLocalLogin ? "Used a browser-only account? Sign up once with your email." : "");
  }
}
