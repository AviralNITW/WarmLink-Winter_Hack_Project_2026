(() => {
  const config = window.WARMLINK_CONFIG || { apiBaseUrl: "" };
  const apiBaseUrl = (config.apiBaseUrl || "").replace(/\/$/, "");
  const storageKey = "warmlink-demo-v2";
  const langKey = "warmlink-lang";
  const volunteerKey = "warmlink-volunteer";
  const wsKey = "warmlink-workspace";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  function normalizeWs(raw) {
    const c = String(raw || "").toLowerCase().trim().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 28);
    return c.length >= 2 ? c : "demo";
  }
  const urlWs = new URLSearchParams(window.location.search).get("ws");
  let currentWorkspace = normalizeWs(urlWs || localStorage.getItem(wsKey) || "demo");
  if (urlWs) localStorage.setItem(wsKey, currentWorkspace);

  const I18N = {
    en: {
      seasonLabel: "WINTER RESPONSE", navOverview: "Overview", navPlanner: "AI Planner", navSupplies: "Supply room", navNeeds: "Community needs", navDeliveries: "Deliveries",
      noteTitle: "A little warmth goes far.", noteBody: "Every bundle is one less cold night.", teamSub: "Winter Hacks 2026",
      workspace: "Workspace", notifTitle: "Recent updates", refresh: "Refresh", takeTour: "30s Tour", howAwsWorks: "How AWS works",
      heroGreeting: "Good evening, team", heroSub: "Turn messy chats into atomic, double-claim-proof winter deliveries.",
      postNeed: "Post a need", listSupply: "List a supply bundle",
      qpKicker: "AI REQUEST INTELLIGENCE · AWS LAMBDA + LIVE LLM",
      qpSub: "Paste a Hindi, Hinglish, or English request. AI extracts fields, flags missing info, and asks clarifications before you save.",
      sampleNeed: "Try Hindi request", sampleSupply: "Try supply sample", parseFill: "Interpret with AI →",
      reviewTitle: "Review extracted details before posting",
      planSummaryTitle: "AI Crisis Briefing", explainAiBtn: "Generate AI Crisis Briefing",
      simBadge: "PROJECTED SIMULATION · NOT SAVED TO DYNAMODB",
      simTitle: "Impact Simulator — What if more supplies arrive?",
      simWhatIf: "What if", simArrive: "arrive?", openPlanner: "Open AI Allocation Planner",
      statSuppliesLabel: "SUPPLY BUNDLES", statSuppliesFoot: "available to match",
      statNeedsLabel: "OPEN NEEDS", statNeedsFoot: "across the neighborhood",
      statMovingLabel: "DELIVERIES MOVING", statMovingFoot: "volunteers on the way",
      statDeliveredLabel: "WARMTH DELIVERED", statDeliveredFoot: "items confirmed",
      viewAll: "View all", filterAll: "All needs", filterBlankets: "Blankets", filterClothing: "Warm clothing", filterUrgent: "Urgent",
      matchKicker: "ATOMIC MATCHING ON AWS", matchHeading: "Warmth is waiting.",
      matchCopy: "Ranked by area, size, and stock — protected by DynamoDB transactions.",
      matchReady: "ready-to-claim connections", exploreMatches: "Explore supply room", raceBtn: "⚡ Test double-claim protection",
      activityKicker: "HAPPENING NOW", activityTitle: "Delivery activity", refreshAws: "Refresh from AWS", copySummary: "Copy impact summary",
      seeBoard: "See delivery board", footerLeft: "Made with care for colder days ♥",
      supplyModalKicker: "GIVE WHAT YOU CAN", supplyModalTitle: "List a supply bundle", supplyModalIntro: "Add a warm layer to the neighborhood supply room.",
      labelWhatSharing: "What are you sharing?", labelQty: "Number of items", labelCondition: "Condition", labelPickupArea: "Pickup area", labelSizeGroup: "Size group",
      submitSupply: "Add to supply room →", privacyHintSupply: "Use a general pickup area. Don't enter anyone's home address.",
      needModalKicker: "ASK THE COMMUNITY", needModalTitle: "Post a winter need", needModalIntro: "Share what would help, using a general area only.",
      labelGroupName: "Community or group name", labelWhatNeeded: "What is needed?", labelPriority: "Priority", labelDeliveryArea: "Delivery area", labelNeededBy: "Needed by",
      submitNeed: "Post community need →", privacyHintNeed: "Demo data only. Never enter a recipient's name or home address.",
      claimModalKicker: "CLAIM A DELIVERY", chooseBundle: "Choose a ranked compatible bundle", labelVolunteer: "Volunteer name (display)", labelClaimQty: "Quantity to carry",
      submitClaim: "Reserve delivery →", claimPrivacy: "Atomically reserves stock via DynamoDB TransactWriteCommand so nobody else can double-claim it.",
      awsKicker: "AWS ARCHITECTURE & LIVE PROOF", awsTitle: "How WarmLink stops double-claiming",
      awsIntro: "Two volunteers cannot reserve the same bundle — enforced atomically inside Amazon DynamoDB.",
      raceTitle: "⚡ Live Double-Claim Race Test", runRace: "Run race test",
      viewTitles: { overview: "Overview", planner: "AI Planner & Simulator", supplies: "Supply room", needs: "Community needs", deliveries: "Deliveries" },
      panelTitles: { overview: "Needs near you", planner: "Smart Allocation Planner", supplies: "Supply room", needs: "Community needs", deliveries: "Deliveries" },
      panelKickers: { overview: "WHERE WARMTH IS NEEDED", planner: "DETERMINISTIC ALLOCATION + IMPACT SIMULATOR", supplies: "WINTER ESSENTIALS AVAILABLE", needs: "COMMUNITY REQUESTS", deliveries: "VOLUNTEER DELIVERY BOARD" }
    },
    hi: {
      seasonLabel: "शीतकालीन सहायता", navOverview: "सारांश", navPlanner: "AI प्लानर", navSupplies: "सप्लाई रूम", navNeeds: "ज़रूरतें", navDeliveries: "डिलीवरी",
      noteTitle: "थोड़ी गर्माहट, बड़ा सहारा।", noteBody: "हर बंडल किसी की ठंडी रात आसान बनाता है।", teamSub: "विंटर हैक्स 2026",
      workspace: "वर्कस्पेस", notifTitle: "ताज़ा अपडेट", refresh: "रिफ्रेश", takeTour: "30s टूर", howAwsWorks: "AWS कैसे काम करता है",
      heroGreeting: "नमस्ते टीम", heroSub: "बिखरे WhatsApp संदेशों से डबल-क्लेम-प्रूफ विंटर डिलीवरी तक।",
      postNeed: "ज़रूरत लिखें", listSupply: "बंडल जोड़ें",
      qpKicker: "AI अनुरोध समझ · AWS LAMBDA + LIVE LLM",
      qpSub: "हिंदी, हिंग्लिश या अंग्रेज़ी संदेश पेस्ट करें। AI जानकारी निकालेगा, कमियाँ दिखाएगा और आपसे कन्फ़र्म कराएगा।",
      sampleNeed: "हिंदी अनुरोध उदाहरण", sampleSupply: "बंडल उदाहरण", parseFill: "AI से समझें →",
      reviewTitle: "सेव करने से पहले निकाली गई जानकारी जांचें",
      planSummaryTitle: "AI संकट ब्रीफिंग", explainAiBtn: "AI ब्रीफिंग बनाएं",
      simBadge: "अनुमानित सिमुलेशन · DynamoDB में सेव नहीं",
      simTitle: "इम्पैक्ट सिमुलेटर — अगर और सप्लाई आए तो?",
      simWhatIf: "अगर", simArrive: "और आएं?", openPlanner: "AI आवंटन प्लानर खोलें",
      statSuppliesLabel: "उपलब्ध बंडल", statSuppliesFoot: "मिलान के लिए तैयार",
      statNeedsLabel: "खुली ज़रूरतें", statNeedsFoot: "आस-पास के इलाके",
      statMovingLabel: "रास्ते में डिलीवरी", statMovingFoot: "वॉलंटियर निकल चुके",
      statDeliveredLabel: "पहुंचाई गई गर्माहट", statDeliveredFoot: "आइटम कन्फ़र्म",
      viewAll: "सब देखें", filterAll: "सभी ज़रूरतें", filterBlankets: "कंबल", filterClothing: "गर्म कपड़े", filterUrgent: "तत्काल",
      matchKicker: "AWS पर एटॉमिक मैचिंग", matchHeading: "मदद तैयार है।",
      matchCopy: "इलाके, साइज़ और स्टॉक के हिसाब से रैंकिंग — DynamoDB ट्रांज़ैक्शन से सुरक्षित।",
      matchReady: "तैयार कनेक्शन", exploreMatches: "सप्लाई रूम देखें", raceBtn: "⚡ डबल-क्लेम सुरक्षा जांचें",
      activityKicker: "अभी चल रहा है", activityTitle: "डिलीवरी गतिविधि", refreshAws: "AWS से रिफ्रेश करें", copySummary: "सारांश कॉपी करें",
      seeBoard: "डिलीवरी बोर्ड देखें", footerLeft: "सर्द दिनों के लिए अपनों के साथ ♥",
      supplyModalKicker: "जो साझा कर सकते हैं", supplyModalTitle: "सप्लाई बंडल जोड़ें", supplyModalIntro: "इलाके के सप्लाई रूम में गर्म कपड़े या कंबल जोड़ें।",
      labelWhatSharing: "क्या साझा कर रहे हैं?", labelQty: "कितनी संख्या?", labelCondition: "स्थिति", labelPickupArea: "पिकअप इलाका", labelSizeGroup: "साइज़ समूह",
      submitSupply: "सप्लाई रूम में जोड़ें →", privacyHintSupply: "केवल सामान्य इलाके का नाम लिखें, घर का पूरा पता नहीं।",
      needModalKicker: "समुदाय से मदद मांगें", needModalTitle: "विंटर ज़रूरत पोस्ट करें", needModalIntro: "केवल सामान्य इलाके के नाम के साथ ज़रूरत लिखें।",
      labelGroupName: "समुदाय या समूह का नाम", labelWhatNeeded: "क्या चाहिए?", labelPriority: "प्राथमिकता", labelDeliveryArea: "डिलीवरी इलाका", labelNeededBy: "कब तक चाहिए",
      submitNeed: "ज़रूरत पोस्ट करें →", privacyHintNeed: "केवल डेमो डेटा। किसी व्यक्ति का निजी नाम या पता न डालें।",
      claimModalKicker: "डिलीवरी क्लेम करें", chooseBundle: "रैंक किया गया उपयुक्त बंडल चुनें", labelVolunteer: "वॉलंटियर नाम", labelClaimQty: "कितने आइटम ले जाने हैं",
      submitClaim: "डिलीवरी रिज़र्व करें →", claimPrivacy: "DynamoDB TransactWriteCommand से सुरक्षित ताकि कोई दूसरा डबल-क्लेम न कर सके।",
      awsKicker: "AWS आर्किटेक्चर और लाइव प्रूफ", awsTitle: "WarmLink डबल-क्लेम कैसे रोकता है",
      awsIntro: "दो वॉलंटियर एक ही बंडल को एक साथ रिज़र्व नहीं कर सकते — DynamoDB में सुरक्षित।",
      raceTitle: "⚡ लाइव डबल-क्लेम रेस टेस्ट", runRace: "रेस टेस्ट चलाएं",
      viewTitles: { overview: "सारांश", planner: "AI प्लानर और सिमुलेटर", supplies: "सप्लाई रूम", needs: "ज़रूरतें", deliveries: "डिलीवरी" },
      panelTitles: { overview: "आपके पास की ज़रूरतें", planner: "स्मार्ट आवंटन प्लानर", supplies: "सप्लाई रूम", needs: "सभी ज़रूरतें", deliveries: "डिलीवरी" },
      panelKickers: { overview: "जहाँ गर्माहट चाहिए", planner: "प्राथमिकता आवंटन + इम्पैक्ट सिमुलेटर", supplies: "उपलब्ध विंटर बंडल", needs: "सामुदायिक अनुरोध", deliveries: "वॉलंटियर डिलीवरी बोर्ड" }
    }
  };

  const sampleData = () => {
    const now = Date.now();
    return {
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
        { id: "d-1", supplyId: "s-2", needId: "n-3", quantity: 3, status: "IN_TRANSIT", volunteer: "Volunteer A", updatedAt: now - 22 * 60000, demo: true, events: [{ status: "RESERVED", at: now - 75 * 60000, actor: "Volunteer A" }, { status: "IN_TRANSIT", at: now - 22 * 60000, actor: "Volunteer A" }] },
        { id: "d-2", supplyId: "s-3", needId: "n-2", quantity: 4, status: "RESERVED", volunteer: "Volunteer B", updatedAt: now - 65 * 60000, demo: true, events: [{ status: "RESERVED", at: now - 65 * 60000, actor: "Volunteer B" }] }
      ],
      meta: { service: "local-demo", region: "browser" }
    };
  };

  let state = null;
  let currentView = "overview";
  let currentFilter = "all";
  let currentArea = "all";
  let showAllOverview = false;
  let lang = localStorage.getItem(langKey) === "hi" ? "hi" : "en";
  let lastLatencyMs = null;
  let lastRaceDeliveryId = null;
  let activeClaimNeedId = null;
  let toastTimer;

  const t = (key) => I18N[lang][key] || I18N.en[key] || key;
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const available = (s) => Math.max(0, Number(s.quantity) - Number(s.reserved || 0));
  const openNeed = (n) => Math.max(0, Number(n.quantity) - Number(n.fulfilled || 0));
  const priorityRank = (p) => ({ Urgent: 0, High: 1, Normal: 2 })[p] ?? 3;
  const formatStatus = (s) => ({
    RESERVED: lang === "hi" ? "रिज़र्व" : "Reserved",
    IN_TRANSIT: lang === "hi" ? "पिकअप हो गया" : "Picked up",
    DELIVERED: lang === "hi" ? "पहुंच गया" : "Delivered",
    CANCELLED: lang === "hi" ? "रद्द" : "Cancelled"
  })[s] || s;

  function formatTime(ms) {
    if (!ms) return "";
    const d = new Date(Number(ms));
    return d.toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  function formatAgo(ms) {
    const mins = Math.max(1, Math.round((Date.now() - Number(ms || Date.now())) / 60000));
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  }

  function loadLocal() {
    const key = `${storageKey}:${currentWorkspace}`;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      state = saved || (currentWorkspace === "demo" ? sampleData() : { supplies: [], needs: [], deliveries: [], meta: { service: "local-demo", workspace: currentWorkspace } });
    } catch {
      state = currentWorkspace === "demo" ? sampleData() : { supplies: [], needs: [], deliveries: [], meta: { service: "local-demo", workspace: currentWorkspace } };
    }
    persistLocal();
  }
  function persistLocal() { localStorage.setItem(`${storageKey}:${currentWorkspace}`, JSON.stringify(state)); }

  function setConnection(mode, text) {
    const dot = $("#connection-dot");
    dot.classList.remove("online", "offline");
    if (mode === "online") dot.classList.add("online");
    else if (mode === "offline") dot.classList.add("offline");
    $("#connection-label").textContent = text;
  }

  async function apiRaw(path, method = "GET", body) {
    const started = performance.now();
    const sep = path.includes("?") ? "&" : "?";
    const url = `${apiBaseUrl}${path}${sep}ws=${encodeURIComponent(currentWorkspace)}`;
    const payload = body && typeof body === "object" ? { ...body, workspace: currentWorkspace } : body;
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined
    });
    const latency = Math.round(performance.now() - started);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, latency, data };
  }
  async function api(path, method = "GET", body) {
    const out = await apiRaw(path, method, body);
    lastLatencyMs = out.latency;
    if (out.ok) setConnection("online", `AWS connected · ${out.latency}ms`);
    if (!out.ok) {
      const err = new Error(out.data.message || `Request failed (${out.status})`);
      err.status = out.status;
      throw err;
    }
    return out.data;
  }

  function rankMatches(need) {
    const rem = openNeed(need);
    return state.supplies
      .filter((s) => available(s) > 0 && s.status !== "DELIVERED" && s.category === need.category && (!need.sizeGroup || need.sizeGroup === "Any" || !s.sizeGroup || s.sizeGroup === "Any" || s.sizeGroup === need.sizeGroup))
      .map((s) => {
        let score = 20;
        const reasons = ["Category match"];
        if (s.area && need.area && s.area.toLowerCase() === need.area.toLowerCase()) { score += 30; reasons.push("Same area (+30)"); }
        else reasons.push("Cross-area");
        if (s.sizeGroup === need.sizeGroup) { score += 20; reasons.push("Exact size (+20)"); }
        else { score += 12; reasons.push("Flexible size (+12)"); }
        if (available(s) >= rem && rem > 0) { score += 20; reasons.push("Covers full need (+20)"); }
        if (s.condition === "New") { score += 10; reasons.push("New (+10)"); }
        return { supply: s, score: Math.min(100, score), reasons, avail: available(s) };
      })
      .sort((a, b) => b.score - a.score || b.avail - a.avail);
  }
  function matchCount() {
    return state.needs.reduce((acc, n) => acc + (openNeed(n) > 0 && rankMatches(n).length ? 1 : 0), 0);
  }

  function applyLanguage() {
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
    const now = new Date();
    $("#today-date").textContent = now.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-US", { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
    if (state) render();
  }

  async function refresh() {
    if (!apiBaseUrl) {
      if (!state) loadLocal();
      setConnection("demo", "Sample workspace");
      $("#mode-banner").classList.remove("hidden");
      render();
      return;
    }
    try {
      state = await api("/dashboard");
      $("#mode-banner").classList.add("hidden");
      render();
    } catch (error) {
      setConnection("offline", "AWS offline");
      $("#mode-banner").classList.remove("hidden");
      $("#banner-title").textContent = "Could not reach AWS";
      $("#banner-copy").textContent = "Check the API URL and network. Demo data is not substituted silently.";
      toast(error.message);
    }
  }

  function populateAreaFilter() {
    const sel = $("#area-filter");
    const areas = [...new Set([...state.needs.map((n) => n.area), ...state.supplies.map((s) => s.area)].filter(Boolean))].sort();
    const prev = currentArea;
    sel.innerHTML = `<option value="all">${lang === "hi" ? "सभी इलाके" : "All areas"}</option>` + areas.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join("");
    sel.value = areas.includes(prev) ? prev : "all";
    currentArea = sel.value;

    const simSel = $("#sim-area");
    if (simSel) {
      const prevSim = simSel.value || "All";
      simSel.innerHTML = `<option value="All">${lang === "hi" ? "सभी इलाके" : "All areas"}</option>` + areas.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join("");
      simSel.value = areas.includes(prevSim) ? prevSim : "All";
    }
  }

  function renderTimeline(d) {
    const events = Array.isArray(d.events) && d.events.length ? d.events : [{ status: d.status, at: d.updatedAt, actor: d.volunteer }];
    return `<div class="timeline">${events.map((e) => `<span class="tl-step ${e.status === "DELIVERED" ? "done" : e.status === "CANCELLED" ? "cancelled" : ""}">${esc(formatStatus(e.status))} · ${esc(formatTime(e.at))}</span>`).join("")}</div>`;
  }

  function needRow(n) {
    const qty = openNeed(n);
    const ranked = rankMatches(n);
    const best = ranked[0];
    const icon = n.category.includes("jacket") ? "🧥" : n.category.includes("wear") ? "🧣" : n.category.includes("kit") ? "🧤" : "◒";
    const prioClass = n.priority === "Normal" ? "low" : n.priority === "High" ? "high" : "";
    const matchHtml = best
      ? `<div class="match-reason">✳ Score ${best.score} · ${best.avail} ${esc(best.supply.category.toLowerCase())} in ${esc(best.supply.area)} (${best.supply.area === n.area ? "same area" : "cross-area"} · ${esc(best.supply.sizeGroup)})</div>`
      : `<div class="match-none">No compatible bundle available yet — add one in Supply room.</div>`;
    return `<article class="need-row">
      <div class="need-art ${n.category.includes("jacket") ? "jacket" : n.category.includes("kit") ? "kit" : ""}">${icon}</div>
      <div class="need-main">
        <div class="need-title">${esc(n.name)}</div>
        <div class="need-meta">${esc(n.category)} <span>·</span> ${esc(n.area)} <span>·</span> ${esc(n.sizeGroup || "Any")} <span>·</span> by ${esc(n.neededBy || "Tomorrow")}</div>
        ${matchHtml}
      </div>
      <div class="need-right">
        <span class="priority ${prioClass}">● ${esc(n.priority)}</span>
        <div class="need-qty">${qty} needed</div>
        ${ranked.length ? `<button class="row-action" type="button" data-open-claim="${esc(n.id)}">Match ${ranked.length} bundle${ranked.length > 1 ? "s" : ""}</button>` : ""}
      </div>
    </article>`;
  }

  function matchingNeedsForSupply(supply) {
    if (available(supply) <= 0 || supply.status === "DELIVERED") return [];
    return state.needs
      .filter((n) => openNeed(n) > 0 && n.category === supply.category && (!n.sizeGroup || n.sizeGroup === "Any" || !supply.sizeGroup || supply.sizeGroup === "Any" || supply.sizeGroup === n.sizeGroup))
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || Number(b.area === supply.area) - Number(a.area === supply.area));
  }
  function renderAreaBalance() {
    const box = $("#area-balance");
    if (!box) return;
    if (currentView === "deliveries") { box.classList.add("hidden"); return; }
    const areas = [...new Set([...state.needs.map((n) => n.area), ...state.supplies.map((s) => s.area)].filter(Boolean))];
    if (!areas.length) { box.classList.add("hidden"); return; }
    const chips = areas.map((area) => {
      const sup = state.supplies.filter((s) => s.area === area).reduce((acc, s) => acc + available(s), 0);
      const ned = state.needs.filter((n) => n.area === area).reduce((acc, n) => acc + openNeed(n), 0);
      if (sup === 0 && ned === 0) return "";
      const cls = ned > sup ? "shortage" : sup > ned ? "surplus" : "";
      const tag = ned > sup ? `${ned - sup} short` : sup > ned ? `${sup - ned} extra` : "balanced";
      return `<button type="button" class="balance-chip ${cls}" data-area-pick="${esc(area)}">${esc(area)}: ${sup} avail / ${ned} need (${tag})</button>`;
    }).filter(Boolean);
    box.classList.toggle("hidden", chips.length === 0);
    box.innerHTML = chips.join("");
  }

  const DEADLINE_RANK = { Today: 0, Tomorrow: 1, "This week": 2, "Dec 22": 3 };
  function computePlanClient(sim = {}) {
    const extraQty = Math.max(0, Math.min(100, Number(sim.extraQuantity || 0)));
    const extraCategory = sim.extraCategory || "Blankets";
    const extraArea = sim.extraArea || "All";
    const pool = state.supplies
      .map((s) => ({ id: s.id, category: s.category, area: s.area, sizeGroup: s.sizeGroup || "Any", remaining: available(s), simulated: false }))
      .filter((s) => s.remaining > 0);
    if (extraQty > 0) {
      pool.push({ id: "sim-incoming", category: extraCategory, area: extraArea === "All" ? "Incoming Stock" : extraArea, sizeGroup: "Any", remaining: extraQty, simulated: true });
    }
    const openNeeds = state.needs
      .map((n) => ({ ...n, remainingNeed: openNeed(n) }))
      .filter((n) => n.remainingNeed > 0)
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || (DEADLINE_RANK[a.neededBy] ?? 4) - (DEADLINE_RANK[b.neededBy] ?? 4) || a.remainingNeed - b.remainingNeed);

    const rows = [];
    let totalNeeded = 0, totalSuggested = 0, simulatedFulfilled = 0;
    for (const n of openNeeds) {
      totalNeeded += n.remainingNeed;
      let left = n.remainingNeed;
      const allocations = [];
      const candidates = pool
        .filter((s) => s.remaining > 0 && s.category === n.category && (!n.sizeGroup || n.sizeGroup === "Any" || !s.sizeGroup || s.sizeGroup === "Any" || s.sizeGroup === n.sizeGroup))
        .sort((a, b) => {
          const areaA = (a.area === n.area || (a.simulated && extraArea === "All")) ? 1 : 0;
          const areaB = (b.area === n.area || (b.simulated && extraArea === "All")) ? 1 : 0;
          return Number(a.simulated) - Number(b.simulated) || areaB - areaA || (b.sizeGroup === n.sizeGroup ? 1 : 0) - (a.sizeGroup === n.sizeGroup ? 1 : 0) || b.remaining - a.remaining;
        });
      for (const s of candidates) {
        if (left <= 0) break;
        const take = Math.min(left, s.remaining);
        if (take <= 0) continue;
        s.remaining -= take;
        left -= take;
        totalSuggested += take;
        if (s.simulated) simulatedFulfilled += take;
        allocations.push({ supplyId: s.id, supplyArea: s.area, qty: take, simulated: s.simulated, reason: s.simulated ? `+${extraQty} simulated ${extraCategory.toLowerCase()}` : (s.area === n.area ? `Same area (${s.area})` : `Cross-area (${s.area} → ${n.area})`) });
      }
      const suggestedTotal = allocations.reduce((sum, a) => sum + a.qty, 0);
      const reasonParts = [`${n.priority} priority`, `by ${n.neededBy || "Tomorrow"}`, allocations.length ? allocations[0].reason : "No compatible stock left"];
      rows.push({ needId: n.id, name: n.name, category: n.category, area: n.area, priority: n.priority, neededBy: n.neededBy || "Tomorrow", remainingNeed: n.remainingNeed, suggestedTotal, unmetAfterPlan: Math.max(0, n.remainingNeed - suggestedTotal), allocations, reasonSummary: reasonParts.join(" · ") });
    }
    const unmetAreas = [...new Set(rows.filter((r) => r.unmetAfterPlan > 0).map((r) => r.area))];
    return {
      rows,
      summary: {
        totalAvailable: state.supplies.reduce((sum, s) => sum + available(s), 0) + extraQty,
        totalNeeded,
        totalSuggested,
        unmetTotal: Math.max(0, totalNeeded - totalSuggested),
        simulatedFulfilled,
        unmetAreas
      }
    };
  }

  function renderSimulator() {
    const slider = $("#sim-slider");
    const catSel = $("#sim-category");
    const areaSel = $("#sim-area");
    if (!slider || !catSel || !areaSel) return;
    const extraQuantity = Number(slider.value || 0);
    const extraCategory = catSel.value;
    const extraArea = areaSel.value;
    $("#sim-qty-label").textContent = `+${extraQuantity}`;
    $("#sim-cat-label").textContent = extraCategory.toLowerCase();

    const base = computePlanClient({});
    const proj = computePlanClient({ extraQuantity, extraCategory, extraArea });
    const gained = Math.max(0, proj.summary.totalSuggested - base.summary.totalSuggested);

    $("#sim-metrics").innerHTML = `
      <div class="sim-metric gain"><span>Additional fulfilled</span><strong>+${gained} items</strong></div>
      <div class="sim-metric"><span>Remaining shortage</span><strong>${proj.summary.unmetTotal} items</strong></div>
      <div class="sim-metric"><span>Areas still unmet</span><strong>${proj.summary.unmetAreas.length ? esc(proj.summary.unmetAreas.join(", ")) : "None (all met!)"}</strong></div>
    `;

    const deltas = proj.rows.map((pr) => {
      const br = base.rows.find((x) => x.needId === pr.needId);
      const before = br ? br.suggestedTotal : 0;
      const diff = pr.suggestedTotal - before;
      return `<div class="sim-delta-row">
        <span><strong>${esc(pr.name)}</strong> (${esc(pr.area)} · ${esc(pr.category)})</span>
        <span>${before} → <strong>${pr.suggestedTotal}</strong> / ${pr.remainingNeed} ${diff > 0 ? `<span class="sim-delta-pill">+${diff}</span>` : ""}</span>
      </div>`;
    });
    $("#sim-deltas").innerHTML = deltas.length ? deltas.join("") : `<div class="empty-state">No open needs to simulate right now.</div>`;
  }

  function renderImpactTable(base) {
    const box = $("#impact-table-card");
    if (!box) return;
    const unallocatedStock = Math.max(0, base.summary.totalAvailable - base.summary.totalSuggested);
    box.innerHTML = `
      <div class="impact-table-head">
        <strong>${lang === "hi" ? "मापने योग्य प्रभाव (प्रस्तावित आवंटन)" : "Measurable Impact (Proposed Allocation Preview)"}</strong>
        <span>${lang === "hi" ? "वास्तविक डिलीवरी कन्फ़र्म होने पर ही डिलीवर हुआ प्रभाव गिना जाता है।" : "Actual delivered impact updates only after a volunteer confirms delivery."}</span>
      </div>
      <table class="impact-table">
        <thead><tr><th>Metric</th><th>Before allocation</th><th>After proposed allocation</th></tr></thead>
        <tbody>
          <tr><td>Available items</td><td>${base.summary.totalAvailable}</td><td class="impact-after">${unallocatedStock} unallocated</td></tr>
          <tr><td>Fully covered needs</td><td>0</td><td class="impact-after">${base.rows.filter((r) => r.unmetAfterPlan === 0).length}</td></tr>
          <tr><td>Partially covered needs</td><td>0</td><td class="impact-after">${base.rows.filter((r) => r.suggestedTotal > 0 && r.unmetAfterPlan > 0).length}</td></tr>
          <tr><td>Unallocated demand</td><td>${base.summary.totalNeeded}</td><td class="impact-after">${base.summary.unmetTotal}</td></tr>
        </tbody>
      </table>`;
  }

  function renderPlannerView() {
    const base = computePlanClient({});
    renderImpactTable(base);
    const explainText = $("#planner-explain-text");
    if (explainText && !explainText.dataset.custom) {
      explainText.textContent = lang === "hi"
        ? `प्राथमिकता (Urgent → High → Normal) और समयसीमा के आधार पर ${base.summary.totalSuggested} / ${base.summary.totalNeeded} आइटम आवंटित किए जा रहे हैं (${base.summary.unmetTotal} की कमी शेष)। क्लेम करने से पहले आप संख्या बदल सकते हैं।`
        : `Allocating ${base.summary.totalSuggested} of ${base.summary.totalNeeded} needed items by urgency, deadline, and compatibility (${base.summary.unmetTotal} remaining shortage). Adjust quantities below before reserving via Claim.`;
    }
    const list = $("#planner-list");
    list.innerHTML = base.rows.length ? base.rows.map((r) => {
      const firstAlloc = r.allocations[0];
      const maxClaim = firstAlloc ? Math.min(r.remainingNeed, available(state.supplies.find((s) => s.id === firstAlloc.supplyId) || { quantity: 0 })) : 0;
      return `<div class="plan-row">
        <div>
          <div class="plan-row-title">${esc(r.name)} <span class="priority ${r.priority === "Normal" ? "low" : r.priority === "High" ? "high" : ""}">● ${esc(r.priority)}</span></div>
          <div class="plan-row-meta">${esc(r.category)} · ${esc(r.area)} · Needed: <strong>${r.remainingNeed}</strong> · Suggested: <strong>${r.suggestedTotal}</strong> · by ${esc(r.neededBy)}</div>
          <div class="plan-row-reason">✳ ${esc(r.reasonSummary)}</div>
        </div>
        <div class="plan-row-controls">
          ${firstAlloc ? `<input class="plan-qty-input" type="number" min="1" max="${maxClaim}" value="${Math.min(firstAlloc.qty, maxClaim)}" data-plan-qty="${esc(r.needId)}" aria-label="Adjust suggested quantity for ${esc(r.name)}" />
          <button class="row-action" type="button" data-plan-claim="${esc(r.needId)}" data-plan-supply="${esc(firstAlloc.supplyId)}">Claim →</button>` : `<span class="condition-label">No stock</span>`}
        </div>
      </div>`;
    }).join("") : `<div class="empty-state">All open needs are fulfilled!</div>`;
    renderSimulator();
  }

  function renderMainList() {
    const footer = $("#list-footer");
    footer.classList.add("hidden");
    renderAreaBalance();
    const plannerBox = $("#planner-workspace");
    const needsListBox = $("#needs-list");
    if (currentView === "planner") {
      plannerBox.classList.remove("hidden");
      needsListBox.classList.add("hidden");
      renderPlannerView();
      return;
    }
    plannerBox.classList.add("hidden");
    needsListBox.classList.remove("hidden");

    if (currentView === "supplies") {
      let supplies = [...state.supplies];
      if (currentArea !== "all") supplies = supplies.filter((s) => s.area === currentArea);
      const openBundles = supplies.filter((s) => available(s) > 0);
      const reservedBundles = supplies.filter((s) => available(s) === 0);
      const row = (s) => {
        const avail = available(s);
        const needMatches = matchingNeedsForSupply(s);
        const icon = s.category.includes("jacket") ? "🧥" : s.category.includes("wear") ? "🧣" : s.category.includes("kit") ? "🧤" : "◒";
        return `<article class="need-row">
          <div class="need-art ${avail === 0 ? "cancelled" : s.category.includes("jacket") ? "jacket" : ""}">${icon}</div>
          <div class="need-main">
            <div class="need-title">${esc(s.category)} <span class="condition-label">${esc(s.condition)}</span></div>
            <div class="need-meta">${esc(s.area)} <span>·</span> ${esc(s.sizeGroup || "Any")} <span>·</span> ${Number(s.reserved || 0)}/${Number(s.quantity)} reserved</div>
            ${needMatches.length ? `<div class="match-reason">✳ Fits ${esc(needMatches[0].name)} (${openNeed(needMatches[0])} needed)</div>` : ""}
          </div>
          <div class="need-right">
            <span class="priority ${avail > 0 ? "low" : "muted"}">● ${avail > 0 ? "Available" : "Fully reserved"}</span>
            <div class="need-qty">${avail} left</div>
            ${needMatches.length ? `<button class="row-action" type="button" data-open-claim="${esc(needMatches[0].id)}">Match to need →</button>` : ""}
          </div>
        </article>`;
      };
      let html = openBundles.length ? openBundles.map(row).join("") : `<div class="empty-state">No available supply bundles right now. Add one to get a match moving.</div>`;
      if (reservedBundles.length) html += `<div class="section-subhead">Fully reserved (${reservedBundles.length})</div>` + reservedBundles.map(row).join("");
      $("#needs-list").innerHTML = html;
      return;
    }

    if (currentView === "deliveries") {
      const sorted = [...state.deliveries].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
      const active = sorted.filter((d) => ["RESERVED", "IN_TRANSIT"].includes(d.status));
      const past = sorted.filter((d) => ["DELIVERED", "CANCELLED"].includes(d.status));
      const dRow = (d) => {
        const s = state.supplies.find((x) => x.id === d.supplyId);
        const n = state.needs.find((x) => x.id === d.needId);
        const isActive = ["RESERVED", "IN_TRANSIT"].includes(d.status);
        const next = d.status === "RESERVED" ? "IN_TRANSIT" : "DELIVERED";
        const icon = d.status === "DELIVERED" ? "✓" : d.status === "CANCELLED" ? "×" : "↗";
        return `<article class="need-row">
          <div class="need-art ${d.status === "DELIVERED" ? "done" : d.status === "CANCELLED" ? "cancelled" : ""}">${icon}</div>
          <div class="need-main">
            <div class="need-title">${esc(s?.category || "Supply")} → ${esc(n?.name || "Community need")}</div>
            <div class="need-meta">${d.quantity} items <span>·</span> ${esc(d.volunteer || "Volunteer")} <span>·</span> ${esc(s?.area || "?")} → ${esc(n?.area || "?")}</div>
            ${renderTimeline(d)}
          </div>
          <div class="need-right">
            <span class="priority ${d.status === "DELIVERED" ? "low" : d.status === "CANCELLED" ? "muted" : "high"}">● ${esc(formatStatus(d.status))}</span>
            <div class="row-actions-group">
              ${isActive ? `<button class="row-action" type="button" data-status="${esc(d.id)}" data-next="${next}">${next === "IN_TRANSIT" ? (lang === "hi" ? "पिकअप हुआ" : "Mark picked up") : (lang === "hi" ? "कन्फ़र्म डिलीवरी" : "Confirm delivery")}</button>
              <button class="row-action-ghost" type="button" data-cancel="${esc(d.id)}">${lang === "hi" ? "रद्द करें" : "Cancel"}</button>` : ""}
              <button class="row-action-ghost" type="button" data-share-delivery="${esc(d.id)}">${lang === "hi" ? "शेयर" : "Share update"}</button>
            </div>
          </div>
        </article>`;
      };
      let html = active.length ? active.map(dRow).join("") : `<div class="empty-state">No active deliveries right now. Match a bundle to a need to start one.</div>`;
      if (past.length) html += `<div class="section-subhead">Completed &amp; cancelled (${past.length})</div>` + past.slice(0, 8).map(dRow).join("");
      $("#needs-list").innerHTML = html;
      return;
    }

    // Overview or Needs
    let needs = state.needs.filter((n) => openNeed(n) > 0);
    if (currentArea !== "all") needs = needs.filter((n) => n.area === currentArea);
    if (currentView === "overview") {
      if (currentFilter === "blankets") needs = needs.filter((n) => n.category === "Blankets");
      else if (currentFilter === "clothing") needs = needs.filter((n) => n.category === "Warm jackets" || n.category === "Thermal wear");
      else if (currentFilter === "urgent") needs = needs.filter((n) => n.priority === "Urgent");
    }
    needs.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || (rankMatches(b)[0]?.score || 0) - (rankMatches(a)[0]?.score || 0));

    const limit = currentView === "overview" && !showAllOverview && currentFilter === "all" && currentArea === "all" ? 6 : needs.length;
    const shown = needs.slice(0, limit);
    $("#needs-list").innerHTML = shown.length ? shown.map(needRow).join("") : `<div class="empty-state">No matching open needs for this filter.</div>`;

    if (currentView === "overview" && needs.length > 6 && currentFilter === "all" && currentArea === "all") {
      footer.classList.remove("hidden");
      $("#toggle-show-all").textContent = showAllOverview ? "Show fewer" : `Show all ${needs.length} open needs →`;
    }
  }

  function renderActivity() {
    const latest = [...state.deliveries].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0)).slice(0, 4);
    $("#activity-list").innerHTML = latest.length ? latest.map((d) => {
      const s = state.supplies.find((x) => x.id === d.supplyId);
      const n = state.needs.find((x) => x.id === d.needId);
      const cls = d.status === "CANCELLED" ? "cancelled" : d.status === "IN_TRANSIT" ? "transit" : "";
      const verb = d.status === "DELIVERED" ? "delivered to" : d.status === "CANCELLED" ? "cancelled for" : d.status === "IN_TRANSIT" ? "on the way to" : "reserved for";
      return `<div class="activity-row"><div class="activity-icon ${cls}">${d.status === "DELIVERED" ? "✓" : d.status === "CANCELLED" ? "×" : "↗"}</div><div class="activity-copy"><strong>${esc(d.quantity)} ${esc(s?.category || "items")}</strong> ${verb} ${esc(n?.name || "a group")} · ${esc(d.volunteer || "Volunteer")}</div><div class="activity-time">${formatAgo(d.updatedAt)}</div></div>`;
    }).join("") : `<div class="activity-empty">Your first delivery will show up here.</div>`;

    // Notifications popover
    const activeCount = state.deliveries.filter((d) => ["RESERVED", "IN_TRANSIT"].includes(d.status)).length;
    $("#notif-dot").classList.toggle("hidden", activeCount === 0);
    $("#notif-list").innerHTML = latest.length ? latest.map((d) => {
      const s = state.supplies.find((x) => x.id === d.supplyId);
      const n = state.needs.find((x) => x.id === d.needId);
      return `<div class="notif-item"><strong>${esc(formatStatus(d.status))}:</strong> ${d.quantity} ${esc(s?.category || "items")} → ${esc(n?.name || "group")}<span>${esc(d.volunteer || "Volunteer")} · ${formatAgo(d.updatedAt)}</span></div>`;
    }).join("") : `<div class="notif-item">No recent updates yet.</div>`;
  }

  function render() {
    $("#ws-name-label").textContent = currentWorkspace;
    populateAreaFilter();
    const open = state.needs.filter((n) => openNeed(n) > 0).length;
    const availableBundles = state.supplies.filter((s) => available(s) > 0).length;
    const moving = state.deliveries.filter((d) => ["RESERVED", "IN_TRANSIT"].includes(d.status)).length;
    const delivered = state.deliveries.filter((d) => d.status === "DELIVERED").reduce((sum, d) => sum + Number(d.quantity || 0), 0);
    $("#stat-supplies").textContent = availableBundles;
    $("#stat-needs").textContent = open;
    $("#stat-moving").textContent = moving;
    $("#stat-delivered").textContent = delivered;
    $("#match-count").textContent = matchCount();
    $("#filter-all-count").textContent = open;
    $("#delivery-nav-count").textContent = moving;

    $$(".filter-chip[data-filter]").forEach((c) => c.classList.toggle("selected", c.dataset.filter === currentFilter));
    $("#filter-bar").classList.toggle("hidden", currentView === "deliveries" || currentView === "planner");
    $(".filter-row").classList.toggle("hidden", currentView !== "overview");
    $("#breadcrumb-current").textContent = t("viewTitles")[currentView];
    $("#panel-title").textContent = t("panelTitles")[currentView];
    $("#panel-kicker").textContent = t("panelKickers")[currentView];
    $("#panel-cta").classList.toggle("hidden", currentView === "needs" || currentView === "planner");
    $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === currentView));

    renderMainList();
    renderActivity();
    updateRaceTargetLabel();
  }

  function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  // Deterministic Hinglish/English WhatsApp Parser
  function parseQuickMessage(raw) {
    const text = String(raw || "").trim();
    const low = text.toLowerCase();
    const supplyCue = /\b(have|available|donating|donate|giving|extra|spare|offering|bundle|de rahe|hai mere|available hai)\b/.test(low);
    const needCue = /\b(need|needed|needs|chahiye|chahie|require|required|looking for|shortage|shelter|urgent|lagengi|lagenge)\b/.test(low);
    const type = needCue && !supplyCue ? "need" : supplyCue && !needCue ? "supply" : (low.includes("chahiye") || low.includes("need") ? "need" : "supply");

    let category = "Blankets";
    if (/(jacket|coat|hoodie|blazer)/.test(low)) category = "Warm jackets";
    else if (/(thermal|inner|warmer|sweater|woollen|woolen)/.test(low)) category = "Thermal wear";
    else if (/(kit|glove|cap|muffler|sock|beanie|winter kit)/.test(low)) category = "Winter kits";
    else if (/(blanket|kambal|razai|quilt|shawl)/.test(low)) category = "Blankets";

    const qtyMatch = text.match(/\b([1-9]\d?|100)\b/);
    const quantity = qtyMatch ? Math.min(100, Math.max(1, Number(qtyMatch[1]))) : 5;

    let priority = "Normal";
    if (/(urgent|asap|turant|emergency|tonight|aaj raat|freezing|immediately)/.test(low)) priority = "Urgent";
    else if (/(high|soon|jaldi|tomorrow|kal|priority)/.test(low)) priority = "High";

    let neededBy = "Tomorrow";
    if (/(tonight|aaj|today|turant|immediately)/.test(low)) neededBy = "Today";
    else if (/(tomorrow|kal)/.test(low)) neededBy = "Tomorrow";
    else if (/(week|hafte|weekend)/.test(low)) neededBy = "This week";

    let sizeGroup = "Any";
    if (/(infant|baby|newborn|toddler)/.test(low)) sizeGroup = "Infant";
    else if (/(child|kid|kids|bachh|children|boy|girl)/.test(low)) sizeGroup = "Child";
    else if (/(adult|men|women|gents|ladies|bade)/.test(low)) sizeGroup = "Adult";

    let area = "North Campus";
    const knownAreas = ["North Campus", "Riverside", "Old Town", "East Market", "South Gate", "Central Station", "City Center"];
    const knownHit = knownAreas.find((a) => low.includes(a.toLowerCase()));
    if (knownHit) {
      area = knownHit;
    } else {
      const m = text.match(/\b(?:in|at|near|from)\s+([A-Za-z][A-Za-z\s]{2,26})/i) || text.match(/([A-Za-z][A-Za-z\s]{2,24})\s+(?:mein|me|ke paas)\b/i);
      if (m) {
        const cleaned = m[1].replace(/\b(urgent|today|tomorrow|tonight|aaj|kal|please|pls|bhai|ji|for|need|have|blankets|jackets|thermal|kits|adult|child|new|gently|used)\b.*/i, "").trim();
        if (cleaned.length >= 3) area = cleaned.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40);
      }
    }

    const condition = /(used|old|second hand|pre-loved|puran|gently)/.test(low) ? "Gently used" : "New";
    const name = `${area} Community Group`;
    return { type, category, quantity, priority, neededBy, sizeGroup, area, condition, name };
  }

  function openParsedModal(parsed) {
    if (parsed.type === "supply") {
      const form = $("#supply-form");
      form.category.value = parsed.category;
      form.quantity.value = parsed.quantity;
      form.condition.value = parsed.condition;
      form.area.value = parsed.area;
      form.sizeGroup.value = parsed.sizeGroup;
      $("#form-error").textContent = "";
      const note = $("#supply-parse-note");
      note.textContent = `Parsed: Supply · ${parsed.category} · Qty ${parsed.quantity} · ${parsed.condition} · ${parsed.area} · ${parsed.sizeGroup}`;
      note.classList.remove("hidden");
      $("#supply-dialog").showModal();
    } else {
      const form = $("#need-form");
      form.name.value = parsed.name;
      form.category.value = parsed.category;
      form.quantity.value = parsed.quantity;
      form.priority.value = parsed.priority;
      form.area.value = parsed.area;
      form.neededBy.value = parsed.neededBy;
      form.sizeGroup.value = parsed.sizeGroup;
      $("#need-form-error").textContent = "";
      const note = $("#need-parse-note");
      note.textContent = `Parsed: Need · ${parsed.category} · Qty ${parsed.quantity} · ${parsed.priority} · ${parsed.area} · ${parsed.neededBy}`;
      note.classList.remove("hidden");
      $("#need-dialog").showModal();
    }
  }

  // Claim Modal
  function openClaimModal(needId) {
    const need = state.needs.find((n) => n.id === needId);
    const ranked = need ? rankMatches(need) : [];
    if (!need || !ranked.length) return toast("No compatible bundle available right now.");
    activeClaimNeedId = needId;
    const rem = openNeed(need);
    $("#claim-need-title").textContent = `Match for ${need.name}`;
    $("#claim-need-summary").textContent = `${rem} ${need.category.toLowerCase()} needed in ${need.area} · Size: ${need.sizeGroup || "Any"} · Priority: ${need.priority} · By: ${need.neededBy || "Tomorrow"}`;
    $("#claim-bundle-list").innerHTML = ranked.map((r, idx) => `
      <label class="bundle-option ${idx === 0 ? "selected" : ""}">
        <input type="radio" name="supplyId" value="${esc(r.supply.id)}" ${idx === 0 ? "checked" : ""} />
        <div class="bundle-meta">
          <div class="bundle-top">
            <strong>${esc(r.supply.category)} · ${esc(r.supply.area)}</strong>
            <span class="score-pill">Score ${r.score}</span>
          </div>
          <div class="bundle-sub">${r.avail} available · ${esc(r.supply.condition)} · Size: ${esc(r.supply.sizeGroup || "Any")}</div>
          <div class="reason-tags">${r.reasons.map((x) => `<span class="reason-tag">${esc(x)}</span>`).join("")}</div>
        </div>
      </label>`).join("");
    $("#claim-volunteer").value = localStorage.getItem(volunteerKey) || "Aviral (Demo)";
    const firstAvail = ranked[0].avail;
    const qtyInput = $("#claim-quantity");
    qtyInput.max = Math.min(firstAvail, rem);
    qtyInput.value = Math.min(firstAvail, rem);
    $("#claim-qty-hint").textContent = `Max ${Math.min(firstAvail, rem)} for this bundle (partial delivery supported — remaining stays open).`;
    $("#claim-form-error").textContent = "";
    $("#claim-submit-btn").disabled = false;
    $("#claim-dialog").showModal();
  }

  // Delivery Actions
  async function updateStatus(deliveryId, nextStatus) {
    try {
      if (apiBaseUrl) {
        state = await api("/status", "POST", { deliveryId, status: nextStatus });
      } else {
        const d = state.deliveries.find((x) => x.id === deliveryId);
        if (!d) return;
        d.status = nextStatus;
        d.updatedAt = Date.now();
        d.events = [...(d.events || []), { status: nextStatus, at: d.updatedAt, actor: d.volunteer }];
        persistLocal();
      }
      render();
      toast(nextStatus === "DELIVERED" ? "Delivery confirmed. Warmth reached its destination." : "Pickup recorded. One step closer.");
    } catch (error) {
      toast(error.message || "Could not update delivery status.");
    }
  }

  async function cancelDelivery(deliveryId) {
    try {
      if (apiBaseUrl) {
        state = await api("/cancel", "POST", { deliveryId });
      } else {
        const d = state.deliveries.find((x) => x.id === deliveryId);
        if (!d || !["RESERVED", "IN_TRANSIT"].includes(d.status)) return;
        const s = state.supplies.find((x) => x.id === d.supplyId);
        const n = state.needs.find((x) => x.id === d.needId);
        if (s) { s.reserved = Math.max(0, Number(s.reserved || 0) - Number(d.quantity)); s.status = "AVAILABLE"; }
        if (n) { n.fulfilled = Math.max(0, Number(n.fulfilled || 0) - Number(d.quantity)); n.status = "OPEN"; }
        d.status = "CANCELLED";
        d.updatedAt = Date.now();
        d.events = [...(d.events || []), { status: "CANCELLED", at: d.updatedAt, actor: "Coordinator" }];
        persistLocal();
      }
      render();
      toast("Delivery cancelled and bundle stock restored atomically.");
    } catch (error) {
      toast(error.message || "Could not cancel delivery.");
    }
  }

  // AWS Health & Live Double-Claim Race Test
  function pickRaceTarget() {
    if (!state) return null;
    for (const n of state.needs) {
      if (openNeed(n) <= 0) continue;
      const matches = rankMatches(n);
      if (matches.length) {
        const best = matches[0];
        const qty = Math.min(best.avail, openNeed(n));
        if (qty >= 1) return { need: n, supply: best.supply, qty };
      }
    }
    return null;
  }
  function updateRaceTargetLabel() {
    const target = pickRaceTarget();
    const copy = $("#race-target-copy");
    if (!copy) return;
    if (!target) {
      copy.textContent = "Add at least one matching supply bundle and open need to run a live race test.";
      $("#run-race-btn").disabled = true;
    } else {
      copy.textContent = `Target: ${target.qty} ${target.supply.category} (${target.supply.area}) → ${target.need.name}. Fires 2 simultaneous POST /claim calls.`;
      $("#run-race-btn").disabled = false;
    }
  }

  async function pingHealth() {
    const title = $("#health-status-title");
    const meta = $("#health-status-meta");
    if (!apiBaseUrl) {
      title.textContent = "Local Sample Mode (No API URL configured)";
      meta.textContent = "Set apiBaseUrl in config.js to connect to AWS API Gateway.";
      return;
    }
    title.textContent = "Pinging AWS…";
    try {
      const out = await apiRaw("/health", "GET");
      if (out.ok) {
        setConnection("online", `AWS connected · ${out.latency}ms`);
        title.textContent = `● Connected · ${out.latency} ms`;
        meta.textContent = `Region: ${out.data.region || "ap-south-1"} · ${apiBaseUrl}`;
      } else {
        setConnection("offline", `AWS HTTP ${out.status}`);
        title.textContent = `HTTP ${out.status}`;
        meta.textContent = apiBaseUrl;
      }
    } catch (err) {
      setConnection("offline", "AWS offline");
      title.textContent = "Could not reach API Gateway";
      meta.textContent = err.message;
    }
  }

  function openAwsModal() {
    updateRaceTargetLabel();
    $("#aws-dialog").showModal();
    pingHealth();
  }

  async function runRaceTest() {
    const target = pickRaceTarget();
    if (!target) return toast("Add a compatible supply & need first.");
    if (!apiBaseUrl) {
      return toast("Connect the deployed AWS API to run the live concurrency race test.");
    }
    const btn = $("#run-race-btn");
    const results = $("#race-results");
    const cleanup = $("#race-cleanup");
    btn.disabled = true;
    cleanup.classList.add("hidden");
    results.classList.remove("hidden");
    results.innerHTML = `<div class="race-card"><strong>Volunteer A</strong><div class="race-detail">Sending concurrent POST /claim…</div></div><div class="race-card"><strong>Volunteer B</strong><div class="race-detail">Sending concurrent POST /claim…</div></div>`;

    const payloadA = { needId: target.need.id, supplyId: target.supply.id, quantity: target.qty, volunteer: "Race Test A" };
    const payloadB = { needId: target.need.id, supplyId: target.supply.id, quantity: target.qty, volunteer: "Race Test B" };

    const [resA, resB] = await Promise.all([
      apiRaw("/claim", "POST", payloadA),
      apiRaw("/claim", "POST", payloadB)
    ]);

    const card = (label, r) => {
      const cls = r.ok ? "ok" : "blocked";
      const code = r.ok ? `HTTP ${r.status} · RESERVED` : `HTTP ${r.status} · BLOCKED`;
      const detail = r.ok
        ? `Won atomic lock in ${r.latency} ms. Delivery created (${r.data.claim?.deliveryId?.slice(0, 8) || "ok"}).`
        : `${esc(r.data.message || "Blocked by DynamoDB TransactWriteCommand.")} (${r.latency} ms)`;
      return `<div class="race-card ${cls}"><strong>${label}</strong><div class="race-code">${code}</div><div class="race-detail">${detail}</div></div>`;
    };
    results.innerHTML = card("Volunteer A", resA) + card("Volunteer B", resB);

    const winner = resA.ok ? resA : resB.ok ? resB : null;
    if (winner?.data?.claim?.deliveryId) {
      lastRaceDeliveryId = winner.data.claim.deliveryId;
      $("#race-cleanup-copy").textContent = `1 request succeeded, 1 blocked! Restore ${target.qty} ${target.supply.category.toLowerCase()} atomically?`;
      cleanup.classList.remove("hidden");
    }
    await refresh();
    btn.disabled = false;
  }

  // Event Listeners
  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-view]");
    const go = event.target.closest("[data-go]");
    const filter = event.target.closest("[data-filter]");
    const claimOpen = event.target.closest("[data-open-claim]");
    const planClaim = event.target.closest("[data-plan-claim]");
    const statusBtn = event.target.closest("[data-status]");
    const cancelBtn = event.target.closest("[data-cancel]");
    const shareBtn = event.target.closest("[data-share-delivery]");
    const areaPick = event.target.closest("[data-area-pick]");
    const langBtn = event.target.closest("[data-lang]");
    const sampleBtn = event.target.closest("[data-sample]");

    if (nav) { currentView = nav.dataset.view; render(); }
    if (go) { currentView = go.dataset.go; render(); }
    if (filter) { currentFilter = filter.dataset.filter; render(); }
    if (areaPick) { currentArea = currentArea === areaPick.dataset.areaPick ? "all" : areaPick.dataset.areaPick; render(); }
    if (claimOpen) openClaimModal(claimOpen.dataset.openClaim);
    if (planClaim) {
      const needId = planClaim.dataset.planClaim;
      const qtyInput = document.querySelector(`[data-plan-qty="${needId}"]`);
      const customQty = qtyInput ? Number(qtyInput.value) : null;
      openClaimModal(needId);
      if (customQty && customQty >= 1) {
        const cap = Number($("#claim-quantity").max || customQty);
        $("#claim-quantity").value = Math.min(customQty, cap);
      }
    }
    if (statusBtn) updateStatus(statusBtn.dataset.status, statusBtn.dataset.next);
    if (cancelBtn) cancelDelivery(cancelBtn.dataset.cancel);
    if (shareBtn) {
      const d = state.deliveries.find((x) => x.id === shareBtn.dataset.shareDelivery);
      if (d) {
        const s = state.supplies.find((x) => x.id === d.supplyId);
        const n = state.needs.find((x) => x.id === d.needId);
        const msg = `WarmLink Update: ${d.quantity} ${s?.category || "items"} (${s?.area || "supply"} → ${n?.name || "need"}, ${n?.area || "area"}) · Status: ${formatStatus(d.status)} by ${d.volunteer || "Volunteer"}`;
        navigator.clipboard?.writeText(msg).then(() => toast("WhatsApp status update copied!")).catch(() => toast(msg));
      }
    }
    if (langBtn) {
      lang = langBtn.dataset.lang;
      localStorage.setItem(langKey, lang);
      applyLanguage();
    }
    if (sampleBtn) {
      const samples = {
        hindiNeed: "Bhai Old Town mein 18 blankets chahiye, 6 bachche bhi hain, aaj raat tak arrange ho sakta hai?",
        incomplete: "Bachchon ke liye jackets chahiye",
        supply: "Have 10 gently used adult blankets near North Campus"
      };
      $("#quick-paste-input").value = samples[sampleBtn.dataset.sample] || samples.hindiNeed;
      $("#quick-paste-input").focus();
    }

    // Close popovers when clicking outside
    if (!event.target.closest("#notif-btn") && !event.target.closest("#notif-popover")) {
      $("#notif-popover").classList.add("hidden");
      $("#notif-btn").setAttribute("aria-expanded", "false");
    }
    if (!event.target.closest("#activity-menu-btn") && !event.target.closest("#activity-menu")) {
      $("#activity-menu").classList.add("hidden");
      $("#activity-menu-btn").setAttribute("aria-expanded", "false");
    }
  });

  $("#area-filter").addEventListener("change", (e) => { currentArea = e.target.value; render(); });
  $("#toggle-show-all").addEventListener("click", () => { showAllOverview = !showAllOverview; render(); });
  $("#open-supply-modal").addEventListener("click", () => { $("#form-error").textContent = ""; $("#supply-parse-note").classList.add("hidden"); $("#supply-dialog").showModal(); });
  $("#open-need-modal").addEventListener("click", () => { $("#need-form-error").textContent = ""; $("#need-parse-note").classList.add("hidden"); $("#need-dialog").showModal(); });
  $("#open-help-modal").addEventListener("click", openAwsModal);
  $("#open-status-modal").addEventListener("click", openAwsModal);
  $("#open-race-modal").addEventListener("click", openAwsModal);
  $("#close-aws-modal").addEventListener("click", () => $("#aws-dialog").close());
  $("#ping-health-btn").addEventListener("click", pingHealth);
  $("#run-race-btn").addEventListener("click", runRaceTest);
  $("#race-undo-btn").addEventListener("click", async () => {
    if (!lastRaceDeliveryId) return;
    await cancelDelivery(lastRaceDeliveryId);
    lastRaceDeliveryId = null;
    $("#race-cleanup").classList.add("hidden");
    updateRaceTargetLabel();
  });

  $("#notif-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const pop = $("#notif-popover");
    const open = pop.classList.toggle("hidden") === false;
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  $("#notif-refresh").addEventListener("click", refresh);
  $("#activity-menu-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const menu = $("#activity-menu");
    const open = menu.classList.toggle("hidden") === false;
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  $("#menu-refresh").addEventListener("click", () => { $("#activity-menu").classList.add("hidden"); refresh(); toast("Synced with AWS."); });
  $("#menu-copy-summary").addEventListener("click", async () => {
    $("#activity-menu").classList.add("hidden");
    const avail = state.supplies.filter((s) => available(s) > 0).length;
    const open = state.needs.filter((n) => openNeed(n) > 0).length;
    const moving = state.deliveries.filter((d) => ["RESERVED", "IN_TRANSIT"].includes(d.status)).length;
    const delivered = state.deliveries.filter((d) => d.status === "DELIVERED").reduce((sum, d) => sum + Number(d.quantity || 0), 0);
    const txt = `WarmLink Summary (synthetic demo data): ${avail} available supply bundles, ${open} open needs, ${moving} deliveries in progress, ${delivered} items delivered.`;
    try { await navigator.clipboard.writeText(txt); toast("Non-PII impact summary copied."); }
    catch { toast(txt); }
  });
  $("#banner-dismiss").addEventListener("click", () => $("#mode-banner").classList.add("hidden"));

  function toggleReviewKindFields() {
    const isSupply = $("#rev-kind").value === "supply";
    $("#rev-name-wrap").classList.toggle("hidden", isSupply);
    $("#rev-prio-wrap").classList.toggle("hidden", isSupply);
    $("#rev-due-wrap").classList.toggle("hidden", isSupply);
    $("#rev-cond-wrap").classList.toggle("hidden", !isSupply);
  }

  function showAiReview(res) {
    const ext = res.extracted || {};
    const badge = $("#ai-mode-badge");
    badge.classList.remove("hidden", "fallback");
    if (res.mode === "gemini" || res.mode === "bedrock") {
      badge.textContent = `✦ Live AI (${res.model || "LLM"}) · ${res.latencyMs || 0}ms`;
    } else {
      badge.classList.add("fallback");
      badge.textContent = `⚙ Rule Engine`;
    }
    $("#ai-review-meta").textContent = (res.mode === "gemini" || res.mode === "bedrock")
      ? `Extracted via AWS Lambda (${res.region || "ap-south-1"}) → ${res.model}`
      : "Extracted via deterministic rule engine";

    $("#rev-kind").value = ext.kind === "supply" ? "supply" : "need";
    $("#rev-name").value = ext.name || "";
    $("#rev-condition").value = ext.condition === "Gently used" ? "Gently used" : "New";
    $("#rev-category").value = ext.category || "Blankets";
    $("#rev-quantity").value = ext.quantity ?? "";
    $("#rev-area").value = ext.area || "";
    $("#rev-size").value = ext.sizeGroup || "Any";
    $("#rev-priority").value = ext.priority || "Normal";
    $("#rev-due").value = ext.neededBy || "Tomorrow";
    toggleReviewKindFields();

    $("#rev-quantity").classList.toggle("field-missing", ext.quantity === null || ext.quantity === undefined);
    $("#rev-area").classList.toggle("field-missing", !ext.area);

    const flags = [...(ext.clarifications || [])];
    if (ext.missingFields?.length) flags.unshift(`Missing fields flagged (never invented): ${ext.missingFields.join(", ")} — fill highlighted fields below.`);
    const flagsBox = $("#ai-flags-box");
    flagsBox.classList.toggle("hidden", flags.length === 0);
    flagsBox.innerHTML = flags.length ? `<strong>AI Clarification Assistant</strong><ul>${flags.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : "";
    $("#rev-error").textContent = "";
    $("#ai-review-panel").classList.remove("hidden");
  }

  $("#rev-kind").addEventListener("change", toggleReviewKindFields);
  $("#ai-review-close").addEventListener("click", () => $("#ai-review-panel").classList.add("hidden"));

  $("#quick-paste-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#quick-paste-input").value.trim();
    if (!msg) return toast("Paste a short message or click a sample chip.");
    const btn = $("#quick-paste-btn");
    btn.disabled = true;
    try {
      if (apiBaseUrl) {
        const res = await api("/interpret", "POST", { message: msg, lang });
        showAiReview(res);
      } else {
        const parsed = parseQuickMessage(msg);
        showAiReview({
          mode: "deterministic-fallback",
          extracted: {
            kind: parsed.type, name: parsed.name, category: parsed.category, quantity: parsed.quantity,
            area: parsed.area, sizeGroup: parsed.sizeGroup, priority: parsed.priority, neededBy: parsed.neededBy,
            condition: parsed.condition, missingFields: [], clarifications: ["Local demo mode — connect AWS API to use Amazon Bedrock."]
          }
        });
      }
    } catch (err) {
      const parsed = parseQuickMessage(msg);
      showAiReview({
        mode: "deterministic-fallback",
        extracted: {
          kind: parsed.type, name: parsed.name, category: parsed.category, quantity: parsed.quantity,
          area: parsed.area, sizeGroup: parsed.sizeGroup, priority: parsed.priority, neededBy: parsed.neededBy,
          condition: parsed.condition, missingFields: [], clarifications: [`Fallback used (${err.message}).`]
        }
      });
    } finally {
      btn.disabled = false;
    }
  });

  $("#ai-review-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kind = $("#rev-kind").value;
    const category = $("#rev-category").value;
    const quantity = Number($("#rev-quantity").value);
    const area = $("#rev-area").value.trim();
    const sizeGroup = $("#rev-size").value;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !area) {
      $("#rev-error").textContent = "Confirm a valid quantity (1–100) and general area before saving.";
      return;
    }
    const btn = $("#rev-save-btn");
    btn.disabled = true;
    try {
      if (kind === "supply") {
        const supply = { category, quantity, condition: $("#rev-condition").value, area, sizeGroup };
        if (apiBaseUrl) state = await api("/supplies", "POST", supply);
        else { state.supplies.unshift({ ...supply, id: `s-${Date.now()}`, reserved: 0, status: "AVAILABLE", demo: true }); persistLocal(); }
        currentView = "supplies";
        toast("Reviewed supply bundle saved to DynamoDB!");
      } else {
        const name = $("#rev-name").value.trim() || `${area} Community Request`;
        const need = { name, category, quantity, priority: $("#rev-priority").value, area, sizeGroup, neededBy: $("#rev-due").value };
        if (apiBaseUrl) state = await api("/needs", "POST", need);
        else { state.needs.unshift({ ...need, id: `n-${Date.now()}`, fulfilled: 0, status: "OPEN", demo: true }); persistLocal(); }
        currentView = "needs";
        toast("Reviewed community need saved to DynamoDB!");
      }
      $("#ai-review-panel").classList.add("hidden");
      $("#quick-paste-input").value = "";
      render();
    } catch (err) {
      $("#rev-error").textContent = err.message || "Could not save reviewed item.";
    } finally {
      btn.disabled = false;
    }
  });

  $("#sim-slider").addEventListener("input", renderSimulator);
  $("#sim-category").addEventListener("change", renderSimulator);
  $("#sim-area").addEventListener("change", renderSimulator);
  $("#explain-bedrock-btn").addEventListener("click", async () => {
    const btn = $("#explain-bedrock-btn");
    const badge = $("#plan-explain-badge");
    const txt = $("#planner-explain-text");
    const grid = $("#briefing-grid");
    if (!apiBaseUrl) return toast("Connect AWS API to generate AI Crisis Briefing.");
    btn.disabled = true;
    try {
      const res = await api("/plan", "POST", { explain: true, briefing: true, lang, simulation: { extraQuantity: Number($("#sim-slider").value || 0), extraCategory: $("#sim-category").value, extraArea: $("#sim-area").value } });
      txt.textContent = res.explanation;
      txt.dataset.custom = "1";
      const isLiveAi = res.explanationMode === "gemini" || res.explanationMode === "bedrock";
      badge.classList.toggle("fallback", !isLiveAi);
      badge.textContent = isLiveAi ? `✦ Live AI (${res.model || "LLM"})` : "⚙ Deterministic";
      if (res.briefing) {
        grid.classList.remove("hidden");
        grid.innerHTML = `
          <div class="briefing-item"><strong>1. Address First</strong><span>${esc(res.briefing.dispatchFirst)}</span></div>
          <div class="briefing-item"><strong>2. Covered by Stock</strong><span>${esc(res.briefing.coveredByStock)}</span></div>
          <div class="briefing-item alert"><strong>3. Still Pending</strong><span>${esc(res.briefing.stillPending)}</span></div>
          <div class="briefing-item alert"><strong>4. Donation Alerts</strong><span>${esc(res.briefing.donationAlerts)}</span></div>
          ${res.guidance ? `<div class="briefing-item"><strong>5. AI Coordination Tip</strong><span>${esc(res.guidance)}</span></div>` : ""}
        `;
      }
    } catch (err) {
      toast(err.message || "Could not generate briefing.");
    } finally {
      btn.disabled = false;
    }
  });

  $("#claim-bundle-list").addEventListener("change", (e) => {
    const radio = e.target.closest('input[name="supplyId"]');
    if (!radio || !activeClaimNeedId) return;
    $$(".bundle-option").forEach((el) => el.classList.toggle("selected", el.contains(radio)));
    const need = state.needs.find((n) => n.id === activeClaimNeedId);
    const supply = state.supplies.find((s) => s.id === radio.value);
    if (need && supply) {
      const cap = Math.min(available(supply), openNeed(need));
      $("#claim-quantity").max = cap;
      $("#claim-quantity").value = cap;
      $("#claim-qty-hint").textContent = `Max ${cap} for this bundle (partial delivery supported — remaining stays open).`;
    }
  });

  $("#claim-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const supplyId = form.get("supplyId");
    const volunteer = String(form.get("volunteer") || "").trim().slice(0, 40) || "Demo volunteer";
    const quantity = Number(form.get("quantity"));
    const need = state.needs.find((n) => n.id === activeClaimNeedId);
    const supply = state.supplies.find((s) => s.id === supplyId);
    if (!need || !supply || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(available(supply), openNeed(need))) {
      $("#claim-form-error").textContent = "Choose a compatible bundle and a valid quantity.";
      return;
    }
    localStorage.setItem(volunteerKey, volunteer);
    const btn = $("#claim-submit-btn");
    btn.disabled = true;
    try {
      if (apiBaseUrl) {
        state = await api("/claim", "POST", { needId: need.id, supplyId: supply.id, quantity, volunteer });
      } else {
        supply.reserved = Number(supply.reserved || 0) + quantity;
        if (available(supply) === 0) supply.status = "RESERVED_FULL";
        need.fulfilled = Number(need.fulfilled || 0) + quantity;
        if (openNeed(need) === 0) need.status = "FULFILLED";
        const now = Date.now();
        state.deliveries.push({ id: `d-${now}`, supplyId: supply.id, needId: need.id, quantity, status: "RESERVED", volunteer, updatedAt: now, demo: true, events: [{ status: "RESERVED", at: now, actor: volunteer }] });
        persistLocal();
      }
      $("#claim-dialog").close();
      currentView = "deliveries";
      render();
      toast(`${quantity} ${supply.category.toLowerCase()} reserved for ${need.name} by ${volunteer}.`);
    } catch (err) {
      $("#claim-form-error").textContent = err.message || "Could not claim this match.";
      if (err.status === 409) refresh();
    } finally {
      btn.disabled = false;
    }
  });

  $("#supply-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const supply = { category: form.get("category"), quantity: Number(form.get("quantity")), condition: form.get("condition"), area: form.get("area").trim(), sizeGroup: form.get("sizeGroup") };
    if (!Number.isInteger(supply.quantity) || supply.quantity < 1 || supply.quantity > 100 || !supply.area) {
      $("#form-error").textContent = "Add a valid quantity (1–100) and a general pickup area.";
      return;
    }
    try {
      if (apiBaseUrl) state = await api("/supplies", "POST", supply);
      else { state.supplies.unshift({ ...supply, id: `s-${Date.now()}`, reserved: 0, status: "AVAILABLE", demo: true }); persistLocal(); }
      e.currentTarget.reset();
      $("#supply-parse-note").classList.add("hidden");
      $("#supply-dialog").close();
      currentView = "supplies";
      render();
      toast("Your bundle is in the supply room.");
    } catch (error) { $("#form-error").textContent = error.message || "Could not add this bundle."; }
  });

  $("#need-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const need = { name: form.get("name").trim(), category: form.get("category"), quantity: Number(form.get("quantity")), priority: form.get("priority"), area: form.get("area").trim(), sizeGroup: form.get("sizeGroup"), neededBy: form.get("neededBy") || "Tomorrow" };
    if (!need.name || !Number.isInteger(need.quantity) || need.quantity < 1 || need.quantity > 100 || !need.area) {
      $("#need-form-error").textContent = "Add a group name, valid quantity (1–100), and general delivery area.";
      return;
    }
    try {
      if (apiBaseUrl) state = await api("/needs", "POST", need);
      else { state.needs.unshift({ ...need, id: `n-${Date.now()}`, fulfilled: 0, status: "OPEN", demo: true }); persistLocal(); }
      e.currentTarget.reset();
      $("#need-parse-note").classList.add("hidden");
      $("#need-dialog").close();
      currentView = "needs";
      render();
      toast("The community need is posted.");
    } catch (error) { $("#need-form-error").textContent = error.message || "Could not post this need."; }
  });

  // Interactive 4-step Guided Tour for new users & judges
  const tourKey = "warmlink-tour-seen";
  let tourIndex = -1;
  const getTourSteps = () => lang === "hi" ? [
    {
      target: ".quick-paste-card",
      title: "1. हिंदी/अंग्रेज़ी अनुरोध AI से समझें",
      body: "यहाँ कोई भी WhatsApp संदेश पेस्ट करें। AI जानकारी निकालेगा, अधूरी जानकारी पर सवाल पूछेगा और आपसे कन्फ़र्म कराएगा।",
      actionLabel: "हिंदी उदाहरण भरें",
      run: () => {
        currentView = "overview"; render();
        $("#quick-paste-input").value = "Bhai Old Town mein 18 blankets chahiye, 6 bachche bhi hain, aaj raat tak arrange ho sakta hai?";
      }
    },
    {
      target: "#planner-workspace",
      title: "2. AI संकट ब्रीफिंग और प्लानर",
      body: "सीमित कंबलों को प्राथमिकता के आधार पर बांटें, 4-पॉइंट AI ब्रीफिंग बनाएं और नीचे +20 बंडल सिमुलेट करें।",
      actionLabel: "AI प्लानर खोलें",
      run: () => { currentView = "planner"; render(); }
    },
    {
      target: ".match-card",
      title: "3. डबल-क्लेम सुरक्षा (DynamoDB)",
      body: "एक साथ 2 वॉलंटियर एक ही बंडल क्लेम करें तो AWS केवल 1 को अनुमति (200) और दूसरे को रोकता (409) है।",
      actionLabel: "रेस टेस्ट खोलें",
      run: () => { openAwsModal(); }
    },
    {
      target: "#open-status-modal",
      title: "4. लाइव AWS सर्वर से जुड़ा है",
      body: "हर सेव और डिलीवरी अपडेट Amazon API Gateway, Lambda और DynamoDB (ap-south-1) पर लाइव चलता है।",
      actionLabel: "ओवरव्यू पर जाएं",
      run: () => { $("#aws-dialog").close(); currentView = "overview"; render(); }
    }
  ] : [
    {
      target: ".quick-paste-card",
      title: "1. AI Request Intelligence & Clarifications",
      body: "Paste a messy Hindi or English chat message. Live AI extracts fields, flags missing info without guessing, and asks clarifications before saving.",
      actionLabel: "Load Hindi sample",
      run: () => {
        currentView = "overview"; render();
        $("#quick-paste-input").value = "Bhai Old Town mein 18 blankets chahiye, 6 bachche bhi hain, aaj raat tak arrange ho sakta hai?";
      }
    },
    {
      target: "#planner-workspace",
      title: "2. AI Crisis Briefing & Impact Simulator",
      body: "See which need to dispatch first, review deterministic stock allocations, generate an AI Crisis Briefing, and drag the +20 blankets simulator.",
      actionLabel: "Open AI Planner",
      run: () => { currentView = "planner"; render(); }
    },
    {
      target: ".match-card",
      title: "3. Atomic Double-Claim Protection",
      body: "Claim a bundle with a volunteer name, or run the live Race Test to watch DynamoDB TransactWrite allow 1 request (200) and block the duplicate (409).",
      actionLabel: "Open Race Test",
      run: () => { openAwsModal(); }
    },
    {
      target: "#open-status-modal",
      title: "4. Live Serverless AWS Backend",
      body: "Everything runs live on API Gateway, AWS Lambda (Node.js 22), DynamoDB, and CloudWatch in ap-south-1.",
      actionLabel: "Back to Overview",
      run: () => { $("#aws-dialog").close(); currentView = "overview"; render(); }
    }
  ];

  function clearTourHighlight() {
    $$(".tour-highlight").forEach((el) => el.classList.remove("tour-highlight"));
  }
  function renderTourStep() {
    clearTourHighlight();
    const steps = getTourSteps();
    if (tourIndex < 0 || tourIndex >= steps.length) {
      $("#tour-card").classList.add("hidden");
      return;
    }
    const step = steps[tourIndex];
    if (tourIndex === 1 && currentView !== "planner") { currentView = "planner"; render(); }
    if (tourIndex === 0 && currentView !== "overview") { currentView = "overview"; render(); }
    const targetEl = $(step.target);
    if (targetEl) {
      targetEl.classList.add("tour-highlight");
      targetEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    $("#tour-step-pill").textContent = lang === "hi" ? `चरण ${tourIndex + 1} / ${steps.length}` : `Step ${tourIndex + 1} of ${steps.length}`;
    $("#tour-title").textContent = step.title;
    $("#tour-body").textContent = step.body;
    $("#tour-action-btn").textContent = step.actionLabel;
    $("#tour-prev-btn").style.visibility = tourIndex === 0 ? "hidden" : "visible";
    $("#tour-next-btn").textContent = tourIndex === steps.length - 1 ? (lang === "hi" ? "समाप्त ✓" : "Done ✓") : (lang === "hi" ? "आगे →" : "Next →");
    $("#tour-card").classList.remove("hidden");
  }
  function startTour() {
    localStorage.setItem(tourKey, "1");
    tourIndex = 0;
    renderTourStep();
  }
  function closeTour() {
    localStorage.setItem(tourKey, "1");
    tourIndex = -1;
    clearTourHighlight();
    $("#tour-card").classList.add("hidden");
  }

  $("#open-tour-btn").addEventListener("click", startTour);
  $("#tour-close-btn").addEventListener("click", closeTour);
  $("#tour-prev-btn").addEventListener("click", () => { if (tourIndex > 0) { tourIndex -= 1; renderTourStep(); } });
  $("#tour-next-btn").addEventListener("click", () => {
    const steps = getTourSteps();
    if (tourIndex < steps.length - 1) { tourIndex += 1; renderTourStep(); }
    else closeTour();
  });
  $("#tour-action-btn").addEventListener("click", () => {
    const step = getTourSteps()[tourIndex];
    if (step?.run) step.run();
  });

  // Workspace switcher
  function getShareUrl(wsCode) {
    const u = new URL(window.location.href);
    if (wsCode === "demo") u.searchParams.delete("ws");
    else u.searchParams.set("ws", wsCode);
    return u.toString();
  }
  function switchWorkspace(code) {
    currentWorkspace = normalizeWs(code);
    localStorage.setItem(wsKey, currentWorkspace);
    window.history.replaceState({}, "", getShareUrl(currentWorkspace));
    state = null;
    $("#ws-name-label").textContent = currentWorkspace;
    $("#ws-dialog").close();
    refresh();
    toast(`Opened workspace: ${currentWorkspace}`);
  }
  $("#open-ws-modal").addEventListener("click", () => {
    $("#ws-input").value = currentWorkspace === "demo" ? "" : currentWorkspace;
    $("#ws-share-url").textContent = getShareUrl(normalizeWs($("#ws-input").value || currentWorkspace));
    $("#ws-dialog").showModal();
  });
  $("#ws-input").addEventListener("input", () => {
    const preview = normalizeWs($("#ws-input").value || "demo");
    $("#ws-share-url").textContent = getShareUrl(preview);
  });
  $("#ws-copy-link-btn").addEventListener("click", async () => {
    const preview = normalizeWs($("#ws-input").value || currentWorkspace);
    const link = getShareUrl(preview);
    try { await navigator.clipboard.writeText(link); toast("Workspace link copied!"); }
    catch { toast(link); }
  });
  $("#ws-demo-btn").addEventListener("click", () => switchWorkspace("demo"));
  $("#ws-form").addEventListener("submit", (e) => {
    e.preventDefault();
    switchWorkspace($("#ws-input").value || "demo");
  });

  // Backdrop click closes dialogs cleanly
  $$("dialog.modal").forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  });

  applyLanguage();
  if (!apiBaseUrl) { loadLocal(); setConnection("demo", "Sample workspace"); render(); }
  else refresh();
  if (!localStorage.getItem(tourKey)) {
    setTimeout(() => { if (tourIndex === -1) startTour(); }, 700);
  }
})();
