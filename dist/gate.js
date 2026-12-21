(() => {
  const key = location.hash.slice(1),
    box = document.getElementById("gate"),
    form = box.querySelector("form"),
    pin = form.elements.pin,
    confirm = form.elements.repeat,
    msg = box.querySelector("output"),
    button = form.querySelector("button"),
    title = box.querySelector("h1"),
    note = box.querySelector("p");
  let setup = false;
  async function request(fields) {
    let r = await fetch("/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, ...fields }),
    });
    let data = await r.json();
    if (r.status === 403)
      throw Error(
        "Open your complete private bookmark, including the part after #.",
      );
    if (r.status === 401)
      throw Error("Incorrect PIN. Attempts left · " + data.left);
    if (r.status === 429)
      throw Error(
        "Locked. Try again in " + Math.ceil(data.seconds / 60) + " minutes.",
      );
    if (r.status === 409) throw Error("Please refresh and try again.");
    if (!r.ok) throw Error("Could not connect. Refresh to retry.");
    return data;
  }
  async function init() {
    if (!/^[0-9a-f]{48}$/.test(key)) {
      note.textContent = "Open your complete private bookmark to continue.";
      return;
    }
    try {
      setup = (await request({})).setup;
      title.textContent = setup ? "Set your PIN" : "Welcome back";
      note.textContent = setup
        ? "Choose four digits. Keep your full bookmark and PIN private."
        : "Enter your 4-digit PIN to open your tracker.";
      confirm.hidden = !setup;
      confirm.required = setup;
      button.textContent = setup ? "Save PIN & open" : "Unlock tracker";
      form.hidden = false;
      pin.focus();
    } catch (e) {
      note.textContent = e.message;
    }
  }
  for (let input of [pin, confirm])
    input.oninput = () =>
      (input.value = input.value.replace(/\D/g, "").slice(0, 4));
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (setup && pin.value !== confirm.value) {
      msg.textContent = "The PINs do not match.";
      return;
    }
    button.disabled = true;
    msg.textContent = "Checking…";
    try {
      let result = await request({ pin: pin.value, create: setup });
      form.reset();
      await openTracker(result);
      box.remove();
    } catch (err) {
      msg.textContent = err.message;
      pin.value = confirm.value = "";
      button.disabled = false;
      pin.focus();
    }
  };
  window.addEventListener("hashchange", () => location.reload());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  init();
})();
