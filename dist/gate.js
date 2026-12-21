(() => {
  let key = localStorage.pwlDevice || "";
  const box = document.getElementById("gate"),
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
        "Invalid device code. Copy it from your Cloudflare account.",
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
  const pair = document.createElement("form");
  pair.hidden = true;
  pair.innerHTML = `<input type="password" aria-label="Device code" autocomplete="off" placeholder="Paste device code" required style="letter-spacing:normal;font-size:16px">
    <button class="primary">Verify this device</button>
    <output aria-live="polite"></output>`;
  form.before(pair);
  const device = pair.querySelector("input");
  function showPair(error = "") {
    title.textContent = "Connect this device";
    note.textContent = "On your own device, paste the device code from Cloudflare D1 → pwl-study → pwl_setup. Next time, just enter your PIN.";
    pair.hidden = false;
    pair.querySelector("output").textContent = error;
    device.focus();
  }
  pair.onsubmit = async e => {
    e.preventDefault();
    key = device.value.trim().toLowerCase();
    if (!/^[0-9a-f]{48}$/.test(key)) return showPair("Paste the full 48-character device code.");
    await init();
  };
  async function init() {
    if (!/^[0-9a-f]{48}$/.test(key)) return showPair();
    pair.querySelector("button").disabled = true;
    try {
      setup = (await request({})).setup;
      pair.hidden = true;
      device.value = "";
      title.textContent = setup ? "Set your PIN" : "Welcome back";
      note.textContent = setup
        ? "Choose four digits and repeat them below."
        : "Enter your 4-digit PIN to open your tracker.";
      confirm.hidden = !setup;
      confirm.required = setup;
      button.textContent = setup ? "Save PIN & open" : "Unlock tracker";
      form.hidden = false;
      pin.focus();
    } catch (e) {
      showPair(e.message);
    } finally {
      pair.querySelector("button").disabled = false;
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
      localStorage.pwlDevice = key;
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
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  init();
})();
