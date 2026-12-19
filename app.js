(() => {
  const config = window.WARMLINK_CONFIG || { apiBaseUrl: "" };
  const apiBaseUrl = (config.apiBaseUrl || "").replace(/\/$/, "");
  const storageKey = "warmlink-demo-v1";
  const $ = (selector) => document.querySelector(selector);
  const sample = {
    supplies: [
      { id: "s-1", category: "Blankets", quantity: 12, reserved: 0, condition: "New", area: "North Campus", sizeGroup: "Any", status: "AVAILABLE", demo: true },
      { id: "s-2", category: "Warm jackets", quantity: 8, reserved: 3, condition: "Gently used", area: "Riverside", sizeGroup: "Adult", status: "AVAILABLE", demo: true },
      { id: "s-3", category: "Thermal wear", quantity: 20, reserved: 4, condition: "New", area: "Old Town", sizeGroup: "Child", status: "AVAILABLE", demo: true }
    ],
    needs: [
      { id: "n-1", name: "Evening Shelter", category: "Blankets", quantity: 15, fulfilled: 0, area: "North Campus", sizeGroup: "Any", priority: "Urgent", neededBy: "Today", status: "OPEN", demo: true },
      { id: "n-2", name: "Little Steps Center", category: "Thermal wear", quantity: 12, fulfilled: 4, area: "Old Town", sizeGroup: "Child", priority: "High", neededBy: "Tomorrow", status: "OPEN", demo: true },
      { id: "n-3", name: "Riverside Night Team", category: "Warm jackets", quantity: 10, fulfilled: 3, area: "Riverside", sizeGroup: "Adult", priority: "High", neededBy: "Tomorrow", status: "OPEN", demo: true },
      { id: "n-4", name: "Community Care Point", category: "Blankets", quantity: 6, fulfilled: 0, area: "North Campus", sizeGroup: "Any", priority: "Normal", neededBy: "Dec 22", status: "OPEN", demo: true }
    ],
    deliveries: [
      { id: "d-1", supplyId: "s-2", needId: "n-3", quantity: 3, status: "IN_TRANSIT", volunteer: "Volunteer A", updatedAt: Date.now() - 22 * 60000, demo: true },
      { id: "d-2", supplyId: "s-3", needId: "n-2", quantity: 4, status: "RESERVED", volunteer: "Volunteer B", updatedAt: Date.now() - 65 * 60000, demo: true }
    ]
  };
  let state = null;
  let currentView = "overview";
  let currentFilter = "all";
  let toastTimer;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function loadLocal() {
    try { state = JSON.parse(localStorage.getItem(storageKey)) || clone(sample); }
    catch { state = clone(sample); }
    persistLocal();
  }
  function persistLocal() { localStorage.setItem(storageKey, JSON.stringify(state)); }
  async function api(path, method = "GET", body) {
    const response = await fetch(`${apiBaseUrl}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
  }
  async function refresh() {
    if (!apiBaseUrl) { if (!state) loadLocal(); render(); return; }
    try {
      state = await api("/dashboard");
      $("#connection-label").textContent = "AWS connected";
      $(".demo-indicator > span:first-child").style.background = "#62a479";
      $("#mode-banner").classList.add("hidden");
      render();
    } catch (error) {
      $("#connection-label").textContent = "AWS connection issue";
      $("#mode-banner").classList.remove("hidden");
      $("#mode-banner strong").textContent = "Could not reach AWS";
      $("#mode-banner div span").textContent = "Check the API URL and deployment. Demo data is not being substituted silently.";
      toast(error.message);
    }
  }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  function available(s) { return Math.max(0, Number(s.quantity) - Number(s.reserved || 0)); }
  function openNeed(n) { return Math.max(0, Number(n.quantity) - Number(n.fulfilled || 0)); }
  function matchingSupply(need) {
    return state.supplies.filter(s => s.status === "AVAILABLE" && available(s) > 0 && s.category === need.category && (!need.sizeGroup || need.sizeGroup === "Any" || !s.sizeGroup || s.sizeGroup === "Any" || s.sizeGroup === need.sizeGroup));
  }
  function matchCount() { return state.needs.reduce((total, n) => total + (openNeed(n) > 0 && matchingSupply(n).length ? 1 : 0), 0); }
  function formatStatus(status) { return ({ RESERVED: "Reserved", IN_TRANSIT: "Picked up", DELIVERED: "Delivered", CANCELLED: "Cancelled" })[status] || status; }
  function needRow(n) {
    const qty = openNeed(n), matches = matchingSupply(n), icon = n.category.includes("jacket") ? "🧥" : n.category.includes("wear") ? "🧣" : "◒";
    const best = matches[0];
    const sizeNote = best ? (best.sizeGroup === "Any" || n.sizeGroup === "Any" ? "size compatible" : `${best.sizeGroup} size`) : "";
    const matchWhy = best ? `Match: ${available(best)} ${best.category.toLowerCase()} in ${best.area} (${best.area === n.area ? "same area" : "nearby area"} · ${sizeNote})` : "";
    return `<article class="need-row"><div class="need-art ${n.category.includes("jacket") ? "jacket" : ""}">${icon}</div><div class="need-main"><div class="need-title">${escapeHtml(n.name)}</div><div class="need-meta">${escapeHtml(n.category)} <span>·</span> ${escapeHtml(n.area)} <span>·</span> by ${escapeHtml(n.neededBy)}</div>${best ? `<div class="match-reason">✳ ${escapeHtml(matchWhy)}</div>` : ""}</div><div class="need-right"><span class="priority ${n.priority === "Normal" ? "low" : ""}">● ${escapeHtml(n.priority)}</span><div class="need-qty">${qty} needed</div>${matches.length ? `<button class="row-action" data-claim="${escapeHtml(n.id)}">Match ${matches.length} bundle${matches.length > 1 ? "s" : ""}</button>` : ""}</div></article>`;
  }
  function renderNeeds() {
    let needs = state.needs.filter(n => openNeed(n) > 0);
    if (currentView === "overview") {
      if (currentFilter === "blankets") needs = needs.filter(n => n.category === "Blankets");
      else if (currentFilter === "clothing") needs = needs.filter(n => n.category === "Warm jackets" || n.category === "Thermal wear");
      else if (currentFilter === "urgent") needs = needs.filter(n => n.priority === "Urgent");
    }
    if (currentView === "deliveries") needs = [];
    if (currentView === "supplies") {
      const supplies = state.supplies.filter(s => available(s) > 0);
      $("#needs-list").innerHTML = supplies.length ? supplies.map(s => `<article class="need-row"><div class="need-art">${s.category.includes("jacket") ? "🧥" : "◒"}</div><div class="need-main"><div class="need-title">${escapeHtml(s.category)} <span class="condition-label">${escapeHtml(s.condition)}</span></div><div class="need-meta">${escapeHtml(s.area)} <span>·</span> ${escapeHtml(s.sizeGroup || "Any size")}</div></div><div class="need-right"><span class="priority low">● Available</span><div class="need-qty">${available(s)} items</div></div></article>`).join("") : `<div class="empty-state">No available supply bundles right now. Add one to get a match moving.</div>`;
      return;
    }
    if (currentView === "deliveries") {
      const active = state.deliveries.filter(d => ["RESERVED", "IN_TRANSIT"].includes(d.status));
      $("#needs-list").innerHTML = active.length ? active.map(d => {
        const s = state.supplies.find(x => x.id === d.supplyId), n = state.needs.find(x => x.id === d.needId);
        const next = d.status === "RESERVED" ? "IN_TRANSIT" : "DELIVERED";
        return `<article class="need-row"><div class="need-art">↗</div><div class="need-main"><div class="need-title">${escapeHtml(s?.category || "Supply")} → ${escapeHtml(n?.name || "Community need")}</div><div class="need-meta">${d.quantity} items <span>·</span> ${escapeHtml(d.volunteer || "Volunteer")} <span>·</span> ${formatStatus(d.status)}</div></div><div class="need-right"><button class="row-action" data-status="${escapeHtml(d.id)}" data-next="${next}">${next === "IN_TRANSIT" ? "Mark picked up" : "Confirm delivery"}</button></div></article>`;
      }).join("") : `<div class="empty-state">No active deliveries yet. Match a supply bundle to a community need.</div>`;
      return;
    }
    $("#needs-list").innerHTML = needs.length ? needs.slice(0, 4).map(needRow).join("") : `<div class="empty-state">Every listed need is matched. Add a supply bundle to keep warmth moving.</div>`;
  }
  function renderActivity() {
    const latest = [...state.deliveries].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
    $("#activity-list").innerHTML = latest.length ? latest.map(d => {
      const s = state.supplies.find(x => x.id === d.supplyId), n = state.needs.find(x => x.id === d.needId);
      const ago = Math.max(1, Math.round((Date.now() - d.updatedAt) / 60000));
      return `<div class="activity-row"><div class="activity-icon">${d.status === "DELIVERED" ? "✓" : "↗"}</div><div class="activity-copy"><strong>${escapeHtml(s?.category || "Supplies")}</strong> ${d.status === "DELIVERED" ? "delivered to" : "on the way to"} ${escapeHtml(n?.name || "a community need")}</div><div class="activity-time">${ago < 60 ? `${ago}m ago` : `${Math.floor(ago / 60)}h ago`}</div></div>`;
    }).join("") : `<div class="activity-empty">Your first delivery will show up here.</div>`;
  }
  function render() {
    const open = state.needs.filter(n => openNeed(n) > 0).length;
    const availableBundles = state.supplies.filter(s => available(s) > 0).length;
    const moving = state.deliveries.filter(d => ["RESERVED", "IN_TRANSIT"].includes(d.status)).length;
    const delivered = state.deliveries.filter(d => d.status === "DELIVERED").reduce((sum, d) => sum + Number(d.quantity), 0);
    $("#stat-supplies").textContent = availableBundles;
    $("#stat-needs").textContent = open;
    $("#stat-moving").textContent = moving;
    $("#stat-delivered").textContent = delivered;
    $("#match-count").textContent = matchCount();
    $("#filter-all-count").textContent = open;
    $("#delivery-nav-count").textContent = moving;
    document.querySelectorAll(".filter-chip[data-filter]").forEach(chip => chip.classList.toggle("selected", chip.dataset.filter === currentFilter));
    $(".filter-row").classList.toggle("hidden", currentView !== "overview");
    renderNeeds(); renderActivity();
    const titles = { overview: "Overview", supplies: "Supply room", needs: "Community needs", deliveries: "Deliveries" };
    $("#breadcrumb-current").textContent = titles[currentView];
    document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === currentView));
    const title = currentView === "overview" ? "Needs near you" : titles[currentView];
    $(".needs-panel h2").textContent = title;
    $(".needs-panel .section-kicker").textContent = currentView === "deliveries" ? "VOLUNTEER DELIVERY BOARD" : currentView === "supplies" ? "WINTER ESSENTIALS AVAILABLE" : currentView === "needs" ? "COMMUNITY REQUESTS" : "WHERE WARMTH IS NEEDED";
  }
  function toast(message) {
    const el = $("#toast"); el.textContent = message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  async function claim(needId) {
    const need = state.needs.find(n => n.id === needId), supply = need && matchingSupply(need)[0];
    if (!need || !supply) return toast("That match is no longer available.");
    const quantity = Math.min(available(supply), openNeed(need));
    try {
      if (apiBaseUrl) state = await api("/claim", "POST", { needId, supplyId: supply.id, quantity });
      else {
        supply.reserved = Number(supply.reserved || 0) + quantity;
        need.fulfilled = Number(need.fulfilled || 0) + quantity;
        if (openNeed(need) === 0) need.status = "FULFILLED";
        state.deliveries.push({ id: `d-${Date.now()}`, supplyId: supply.id, needId: need.id, quantity, status: "RESERVED", volunteer: "Demo volunteer", updatedAt: Date.now(), demo: true });
        persistLocal();
      }
      render(); toast(`${quantity} ${supply.category.toLowerCase()} reserved for ${need.name}.`);
    } catch (error) { toast(error.message || "Could not claim this match. Refresh and try again."); }
  }
  async function updateStatus(deliveryId, nextStatus) {
    try {
      if (apiBaseUrl) state = await api("/status", "POST", { deliveryId, status: nextStatus });
      else {
        const d = state.deliveries.find(x => x.id === deliveryId); if (!d) return;
        d.status = nextStatus; d.updatedAt = Date.now();
        if (nextStatus === "DELIVERED") {
          const s = state.supplies.find(x => x.id === d.supplyId); if (s) s.status = available(s) ? "AVAILABLE" : "DELIVERED";
        }
        persistLocal();
      }
      render(); toast(nextStatus === "DELIVERED" ? "Delivery confirmed. Thank you for showing up." : "Pickup recorded. One step closer.");
    } catch (error) { toast(error.message || "Could not update delivery status."); }
  }
  document.addEventListener("click", event => {
    const nav = event.target.closest("[data-view]");
    const go = event.target.closest("[data-go]");
    const filter = event.target.closest("[data-filter]");
    const claimButton = event.target.closest("[data-claim]");
    const statusButton = event.target.closest("[data-status]");
    if (nav) { currentView = nav.dataset.view; render(); }
    if (go) { currentView = go.dataset.go; render(); }
    if (filter) { currentFilter = filter.dataset.filter; render(); }
    if (claimButton) claim(claimButton.dataset.claim);
    if (statusButton) updateStatus(statusButton.dataset.status, statusButton.dataset.next);
  });
  $("#open-supply-modal").addEventListener("click", () => $("#supply-dialog").showModal());
  $("#open-need-modal").addEventListener("click", () => $("#need-dialog").showModal());
  $("#banner-dismiss").addEventListener("click", () => $("#mode-banner").classList.add("hidden"));
  $("#supply-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const supply = { category: form.get("category"), quantity: Number(form.get("quantity")), condition: form.get("condition"), area: form.get("area").trim(), sizeGroup: form.get("sizeGroup") };
    if (!supply.quantity || supply.quantity < 1 || !supply.area) { $("#form-error").textContent = "Add a valid quantity and a general pickup area."; return; }
    try {
      if (apiBaseUrl) state = await api("/supplies", "POST", supply);
      else { state.supplies.unshift({ ...supply, id: `s-${Date.now()}`, reserved: 0, status: "AVAILABLE", demo: true }); persistLocal(); }
      event.currentTarget.reset(); $("#supply-dialog").close(); currentView = "supplies"; render(); toast("Your bundle is in the supply room.");
    } catch (error) { $("#form-error").textContent = error.message || "Could not add this bundle."; }
  });
  $("#need-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const need = { name: form.get("name").trim(), category: form.get("category"), quantity: Number(form.get("quantity")), priority: form.get("priority"), area: form.get("area").trim(), sizeGroup: form.get("sizeGroup"), neededBy: "Tomorrow" };
    if (!need.name || !need.quantity || need.quantity < 1 || !need.area) { $("#need-form-error").textContent = "Add a group name, valid quantity, and general delivery area."; return; }
    try {
      if (apiBaseUrl) state = await api("/needs", "POST", need);
      else { state.needs.unshift({ ...need, id: `n-${Date.now()}`, fulfilled: 0, status: "OPEN", demo: true }); persistLocal(); }
      event.currentTarget.reset(); $("#need-dialog").close(); currentView = "needs"; render(); toast("The community need is posted.");
    } catch (error) { $("#need-form-error").textContent = error.message || "Could not post this need."; }
  });
  if (!apiBaseUrl) { loadLocal(); $("#mode-banner").classList.remove("hidden"); render(); }
  else refresh();
})();
