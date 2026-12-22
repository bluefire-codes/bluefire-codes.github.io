const panel = document.querySelector(".panel");
const heading = document.querySelector("#heading");
const intro = document.querySelector("#intro");
const form = document.querySelector("form");
const username = document.querySelector("#username");
const password = document.querySelector("#password");
const remember = document.querySelector("#remember");
const reveal = document.querySelector("#reveal");
const submit = document.querySelector(".primary");
const error = document.querySelector("#error");
const modeButton = document.querySelector("#switch");
const logout = document.querySelector("#logout");

const sessionKey = "bluefire.session";
const accountKey = name => "bluefire.account." + name.toLowerCase();
let signingUp = false;

function showPassword(visible) {
  password.type = visible ? "text" : "password";
  reveal.setAttribute("aria-pressed", String(visible));
}

function showForm(create) {
  signingUp = create;
  document.title = create ? "Sign up · Bluefire" : "Log in · Bluefire";
  heading.textContent = create ? "Create account" : "Welcome back";
  intro.textContent = create
    ? "This account is saved only in this browser. Use a unique password."
    : "Log in to your account";
  password.autocomplete = create ? "new-password" : "current-password";
  password.placeholder = create ? "8+ characters" : "Your password";
  password.value = "";
  showPassword(false);
  error.textContent = "";
  submit.querySelector("span").textContent = create ? "Sign up" : "Log in";
  document.querySelector(".switch span").textContent = create
    ? "Already have an account?" : "Don’t have an account?";
  modeButton.textContent = create ? "Log in" : "Sign up";
  logout.hidden = true;
  panel.hidden = false;
}

function showHome() {
  form.reset();
  showPassword(false);
  panel.hidden = true;
  logout.hidden = false;
  document.title = "Home · Bluefire";
}

// Static GitHub Pages profiles are local preferences, not an authorization boundary.
async function passwordHash(value, salt) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(value), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", salt: new Uint8Array(salt), iterations: 600000, hash: "SHA-256"
  }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  error.textContent = "";
  const name = username.value.trim();
  if (!name) {
    error.textContent = "Enter a username.";
    username.focus();
    return;
  }
  if (signingUp && password.value.length < 8) {
    error.textContent = "Use at least 8 characters for your password.";
    password.focus();
    return;
  }
  if (!window.crypto?.subtle) {
    error.textContent = "Open this site over HTTPS or on localhost to use accounts.";
    return;
  }

  submit.disabled = modeButton.disabled = true;
  try {
    const key = accountKey(name);
    const account = JSON.parse(localStorage.getItem(key));
    if (signingUp && account) {
      error.textContent = "This username is taken in this browser. Try another or log in.";
      return;
    }
    const salt = account?.salt ?? Array.from(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await passwordHash(password.value, salt);
    if (signingUp) {
      localStorage.setItem(key, JSON.stringify({ salt, hash }));
    } else if (account?.hash !== hash) {
      error.textContent = "Username or password didn’t match an account in this browser.";
      return;
    }
    const storage = remember.checked ? localStorage : sessionStorage;
    storage.setItem(sessionKey, name);
    showHome();
    logout.focus({ preventScroll: true });
  } catch {
    error.textContent = "Couldn’t access your account. Check that browser storage is enabled.";
  } finally {
    submit.disabled = modeButton.disabled = false;
  }
});

reveal.addEventListener("click", () => showPassword(password.type === "password"));
modeButton.addEventListener("click", () => {
  showForm(!signingUp);
  username.focus();
});
logout.addEventListener("click", () => {
  localStorage.removeItem(sessionKey);
  sessionStorage.removeItem(sessionKey);
  showForm(false);
  username.focus();
});

function restoreSession() {
  try {
    const name = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey);
    if (name && localStorage.getItem(accountKey(name))) {
      showHome();
      return;
    }
  } catch {
    // Keep the form usable so it can explain unavailable storage on submit.
  }
  showForm(false);
}

window.addEventListener("storage", event => {
  if (event.key === sessionKey || event.key === null) restoreSession();
});
restoreSession();
