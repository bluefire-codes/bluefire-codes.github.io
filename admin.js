export function adminDashboard(auth, projectUrl, publishableKey) {
  const button = document.querySelector("#admin-open");
  const dialog = document.querySelector("#admin");
  const find = selector => dialog.querySelector(selector);
  const members = find("#members");
  const status = find("#admin-status");
  const count = find("#member-count");
  let page = 0;
  let generation = 0;

  // Check the current session on every request. Postgres enforces the role.
  async function rpc(name, args = {}) {
    const { data: { session } } = await auth.getSession();
    if (!session) throw new Error("Session expired");
    const response = await fetch(projectUrl + "/rest/v1/rpc/bluefire_" + name, {
      method: "POST",
      headers: {
        apikey: publishableKey,
        Authorization: "Bearer " + session.access_token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(args)
    });
    if (!response.ok) throw new Error("Request failed");
    const data = response.status === 204 ? null : await response.json();
    return { data, self: session.user.id };
  }

  function clear() {
    generation++;
    members.replaceChildren();
    status.textContent = count.textContent = "";
    find("nav").hidden = true;
  }

  function hide() {
    clear();
    dialog.close();
    button.hidden = true;
  }

  async function check() {
    hide();
    const request = generation;
    try {
      const { data } = await rpc("is_admin");
      if (request === generation) button.hidden = data !== true;
    } catch {
      // An unavailable role service must never interrupt ordinary login.
    }
  }

  function row(user, self) {
    const item = document.createElement("li");
    const identity = document.createElement("div");
    const name = document.createElement("strong");
    const address = document.createElement("p");
    const role = document.createElement("span");
    name.textContent = user.username || "Unnamed user";
    address.textContent = user.email;
    identity.append(name, address);
    role.textContent = user.is_admin ? "Admin" : user.verified ? "User" : "Unverified";
    item.append(identity, role);
    if (user.uid === self) {
      role.textContent += " (you)";
    } else if (user.verified || user.is_admin) {
      const change = document.createElement("button");
      change.textContent = user.is_admin ? "Remove admin" : "Make admin";
      change.onclick = async () => {
        const prompt = user.is_admin ? "Remove admin access for " :
          "Allow this account to see member emails and manage admin roles?\n";
        if (!window.confirm(prompt + user.email + "\n" + user.uid)) return;
        clear();
        const request = generation;
        status.textContent = "Updating role…";
        find("#refresh").disabled = true;
        try {
          await rpc("set_admin", { target_id: user.uid, enabled: !user.is_admin });
          if (request === generation) await load(page);
        } catch {
          if (request === generation) status.textContent = "Couldn’t confirm the change. Refresh to check.";
        } finally {
          find("#refresh").disabled = false;
        }
      };
      item.append(change);
    }
    return item;
  }

  async function load(number) {
    clear();
    const request = generation;
    status.textContent = "Loading accounts…";
    try {
      const { data, self } = await rpc("members", { page_number: number });
      if (request !== generation) return;
      if (!data.length && number > 0) return load(0);
      page = number;
      const total = data[0]?.total ?? 0;
      count.textContent = total + (total === 1 ? " registered user" : " registered users");
      status.textContent = "";
      members.replaceChildren(...data.map(user => row(user, self)));
      find("nav").hidden = total <= 20;
      find("#page").textContent = (page + 1) + " / " + Math.ceil(total / 20);
      find("#previous").disabled = page === 0;
      find("#next").disabled = (page + 1) * 20 >= total;
      dialog.scrollTop = 0;
    } catch {
      if (request === generation) status.textContent = "Couldn’t load accounts. Check your connection and admin access.";
    }
  }

  button.onclick = () => { dialog.showModal(); load(0); };
  find("#admin-close").onclick = () => dialog.close();
  dialog.onclose = clear;
  find("#refresh").onclick = () => load(page);
  find("#previous").onclick = () => load(page - 1);
  find("#next").onclick = () => load(page + 1);
  return { check, hide };
}
