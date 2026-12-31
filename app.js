(function () {
  const DB = window.KAOYAN_DB;
  const STORE_KEY = "kaoyan_11408_hub_state_v1";

  const SUB_LABELS = {
    Math1: "🧮 数学一", OS: "💻 操作系统", CO: "🔧 计组", DS: "🌳 数据结构",
    CN: "🌐 计网", Eng1: "📖 英语一", AI_Workflow: "🤖 协同"
  };
  const SUB_COLORS = {
    Math1: "#6366f1", OS: "#e11d48", CO: "#d97706", DS: "#059669",
    CN: "#0284c7", Eng1: "#9333ea", AI_Workflow: "#7c3aed"
  };
  const SUB_ORDER = ["Math1", "OS", "CO", "DS", "CN", "Eng1", "AI_Workflow"];
  const Q_STATUS_LABELS = {
    error: "🔴 实锤错题", untested: "⚪ 空白待破冰", pending: "🟡 看懂=0分",
    review7: "🔵 等7天复测", mastered: "🟢 闭卷销号"
  };
  const K_STATUS_LABELS = {
    confusing: "🔴 高频易混", untested: "⚪ 未测", pending: "🟡 待复测", mastered: "🟢 已通关"
  };

  function defaultState() {
    return {
      qState: {}, kState: {}, errataDone: {}, attempts: [], dailyLogs: [],
      stars: { q: {}, m: {}, e: {} },
      mmOverrides: {}, mmCustomChildren: {}, mmCollapsed: {},
      groupCollapsed: {}, mExpanded: {},
      themePreset: "sakura", mathInk: "blue", glassAlpha: 72,
      wallOpacity: 22, customWallpaper: "",
      roadmapMode: "priority"
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = Object.assign(defaultState(), JSON.parse(raw));
        if (!Array.isArray(s.dailyLogs)) s.dailyLogs = [];
        if (!s.stars) s.stars = { q: {}, m: {}, e: {} };
        ["q", "m", "e"].forEach(k => { if (!s.stars[k]) s.stars[k] = {}; });
        ["mmOverrides", "mmCustomChildren", "mmCollapsed", "groupCollapsed", "mExpanded"].forEach(k => {
          if (!s[k]) s[k] = {};
        });
        if (s.dark && !s.themePreset) s.themePreset = "night";
        return s;
      }
    } catch (e) {}
    return defaultState();
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function todayISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function escHTML(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function escHTMLText(s) {
    return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // ==================== SITE-WIDE BIDIRECTIONAL JUMP GRAPH & AUTO-LINKER ====================
  const MM_LINK_GRAPH = {
    // Math 1
    "mm-math1-root": { sub: "Math1", k: ["m1-pre","m1-flim","m1-slim","m1-habits","m1-mvt-calc","m1-multi","m1-det"], m: ["mn-m1-1","mn-m1-2","mn-m1-3","mn-m1-4","mn-m1-5","mn-m1-6"], er: ["er-m1-board-5","er-m1-cloud-4","er-m1-cloud-1230","er-m1-seq-enh10"] },
    "mm-m1-calc": { sub: "Math1", k: ["m1-pre","m1-flim","m1-slim","m1-habits","m1-mvt-calc","m1-multi"], m: ["mn-m1-1","mn-m1-2","mn-m1-3","mn-m1-4","mn-m1-5","mn-m1-6"] },
    "mm-m1-pre": { k: ["m1-pre"], m: ["mn-m1-5"], e: ["exp-m1-01","exp-m1-11"], q: ["m1-hand-q09-2","m1-hand-q10-1","m1-27-q01"] },
    "mm-m1-flim": { k: ["m1-flim"], m: ["mn-m1-2"], e: ["exp-m1-02"], er: ["er-m1-board-5"], q: ["m1-cmc18-q5"] },
    "mm-m1-slim": { k: ["m1-slim"], m: ["mn-m1-3","mn-m1-4","mn-m1-6"], e: ["exp-m1-03","exp-m1-04","exp-m1-05","exp-m1-06","exp-m1-07","exp-m1-08","exp-m1-12"], er: ["er-m1-cloud-4","er-m1-cloud-1230","er-m1-seq-enh10"] },
    "mm-m1-slim-def": { k: ["m1-slim"], m: ["mn-m1-3"], e: ["exp-m1-04","exp-m1-06","exp-m1-07"], er: ["er-m1-cloud-4","er-m1-cloud-1230"], q: ["m1-cloud-t4","m1-cloud-t13","m1-cloud-t41","m1-seq-e2","m1-seq-e5"] },
    "mm-m1-slim-proof": { k: ["m1-slim"], m: ["mn-m1-4","mn-m1-6"], e: ["exp-m1-03","exp-m1-05","exp-m1-08","exp-m1-12"], er: ["er-m1-seq-enh10","er-m1-cloud-1230"], q: ["m1-cloud-t19","m1-cloud-t22","m1-cloud-t24","m1-cloud-t25","m1-cloud-t28","m1-cloud-t35","m1-cloud-t43","m1-seq-e6","m1-seq-e7","m1-seq-e10"] },
    "mm-m1-slim-enh": { k: ["m1-slim"], m: ["mn-m1-6"], e: ["exp-m1-12","exp-m1-08"], er: ["er-m1-seq-enh10"], q: ["m1-seq-e2","m1-seq-e5","m1-seq-e6","m1-seq-e7","m1-seq-e10","m1-cloud-t43"] },
    "mm-m1-slim-150": { k: ["m1-slim"], m: ["mn-m1-4","mn-m1-6"], e: ["exp-m1-03","exp-m1-12"], er: ["er-m1-board-5","er-m1-seq-enh10"], q: ["m1-cloud-t35","m1-seq-e7","m1-seq-e10"] },
    "mm-m1-deriv": { k: ["m1-habits","m1-mvt-calc"], m: ["mn-m1-1","mn-m1-5"], e: ["exp-m1-01","exp-m1-09","exp-m1-11"], q: ["m1-hand-q09-2","m1-hand-q10-1","m1-27-q01","m1-27-q20"] },
    "mm-m1-int": { k: ["m1-mvt-calc","m1-habits"], m: ["mn-m1-1","mn-m1-5"], e: ["exp-m1-10","exp-m1-09"], q: ["m1-2022-int","m1-int-cont","m1-hand-q11-1","m1-hand-q18-1"] },
    "mm-m1-ode": { k: ["m1-mvt-calc"], m: ["mn-m1-5"], e: ["exp-m1-10"], q: ["m1-27-q20"] },
    "mm-m1-multi": { k: ["m1-multi","m1-habits"], m: ["mn-m1-5","mn-m1-1"], e: ["exp-m1-11","exp-m1-09"], q: ["m1-hand-q14-2","m1-27-q17"] },
    "mm-m1-series": { k: ["m1-slim","m1-mvt-calc"], m: ["mn-m1-2"], q: ["m1-27-q04"] },
    "mm-m1-la": { k: ["m1-det"], m: ["mn-m1-5"], er: ["er-m1-board-5"] },
    "mm-m1-det": { k: ["m1-det"], m: ["mn-m1-5"], e: ["exp-m1-05"], er: ["er-m1-board-5"] },
    "mm-m1-mat": { k: ["m1-det"], m: ["mn-m1-5"] },
    "mm-m1-vec": { k: ["m1-det"], m: ["mn-m1-5"] },
    "mm-m1-prob": { k: ["m1-habits"], e: ["exp-m1-09","exp-ai-02"] },
    "mm-m1-p1": { k: ["m1-habits"], e: ["exp-m1-09"] },
    "mm-m1-p2": { k: ["m1-habits"], e: ["exp-m1-09"] },
    "mm-m1-p3": { k: ["m1-habits"], e: ["exp-m1-09","exp-ai-02"] },
    // 408
    "mm-408-root": { k: ["ds-1-2","co-3","os-3-page","os-4-inode","os-5-disk","cn-5-6"], m: ["mn-ds-1","mn-co-2","mn-os-3","mn-os-7","mn-cn-2"], e: ["exp-os-05","exp-ds-01","exp-co-01","exp-cn-01"] },
    "mm-ds": { sub: "DS", k: ["ds-1-2","ds-3","ds-5","ds-6","ds-7","ds-8"], m: ["mn-ds-1","mn-ds-2"], e: ["exp-ds-01"] },
    "mm-ds-12": { k: ["ds-1-2"], m: ["mn-ds-1","mn-ds-2"], e: ["exp-ds-01"] },
    "mm-ds-3": { k: ["ds-3"], m: ["mn-ds-1"], e: ["exp-ds-01"] },
    "mm-ds-5": { k: ["ds-5"], m: ["mn-ds-1"], e: ["exp-ds-01"] },
    "mm-ds-6": { k: ["ds-6"], m: ["mn-ds-1"], e: ["exp-ds-01"] },
    "mm-ds-7": { k: ["ds-7"], m: ["mn-ds-1"], e: ["exp-ds-01"] },
    "mm-ds-8": { k: ["ds-8"], m: ["mn-ds-2"], e: ["exp-ds-01"] },
    "mm-co": { sub: "CO", k: ["co-1","co-2","co-3","co-4","co-5","co-6-7"], m: ["mn-co-1","mn-co-2"], e: ["exp-co-01"] },
    "mm-co-1": { k: ["co-1"], m: ["mn-co-1"], e: ["exp-co-01"] },
    "mm-co-2": { k: ["co-2"], m: ["mn-co-1"], e: ["exp-co-01"] },
    "mm-co-3": { k: ["co-3"], m: ["mn-co-2"], e: ["exp-co-01"] },
    "mm-co-4": { k: ["co-4"], m: ["mn-co-2"], e: ["exp-co-01"] },
    "mm-co-5": { k: ["co-5"], m: ["mn-co-2"], e: ["exp-co-01"] },
    "mm-co-67": { k: ["co-6-7"], m: ["mn-co-2"], e: ["exp-co-01"] },
    "mm-os": { sub: "OS", k: ["os-1","os-2-sched","os-2-pv","os-3-page","os-4-inode","os-5-disk"], m: ["mn-os-1","mn-os-2","mn-os-3","mn-os-4","mn-os-5","mn-os-6","mn-os-7"], e: ["exp-os-01","exp-os-02","exp-os-03","exp-os-04","exp-os-05"] },
    "mm-os-1": { k: ["os-1"], er: ["er-os-p15-262-301"] },
    "mm-os-2": { k: ["os-2-sched","os-2-pv","os-2-deadlock","os-2-thread"], m: ["mn-os-1","mn-os-2"], e: ["exp-os-05"], er: ["er-os-p71-73","er-os-p112"] },
    "mm-os-3": { k: ["os-3-page","os-3-vm"], m: ["mn-os-3"], e: ["exp-os-01","exp-os-05"], er: ["er-os-p187","er-os-p191","er-os-p217","er-os-p218-219"] },
    "mm-os-4": { k: ["os-4-logic","os-4-inode","os-4-space"], m: ["mn-os-4","mn-os-5"], e: ["exp-os-01","exp-os-03"], er: ["er-os-p255","er-os-p258","er-os-p273-q29","er-os-p300","er-os-p15-262-301"] },
    "mm-os-5": { k: ["os-5-io","os-5-buf","os-5-disk"], m: ["mn-os-6","mn-os-7"], e: ["exp-os-02","exp-os-04"], er: ["er-os-p347","er-os-p348"] },
    "mm-cn": { sub: "CN", k: ["cn-1-2","cn-3","cn-4","cn-5-6"], m: ["mn-cn-1","mn-cn-2"], e: ["exp-cn-01"] },
    "mm-cn-12": { k: ["cn-1-2"], m: ["mn-cn-1"], e: ["exp-cn-01"] },
    "mm-cn-3": { k: ["cn-3"], m: ["mn-cn-1"], e: ["exp-cn-01"] },
    "mm-cn-4": { k: ["cn-4"], m: ["mn-cn-1"], e: ["exp-cn-01"] },
    "mm-cn-56": { k: ["cn-5-6"], m: ["mn-cn-2"], e: ["exp-cn-01"] }
  };

  // Explicit Knowledge <-> Errata / Experience / Mnemonic fine-grained links
  const ER_TO_K = {
    "er-os-p347": ["os-5-disk"], "er-os-p348": ["os-5-disk"],
    "er-os-p112": ["os-2-pv","os-2-deadlock"], "er-os-p71-73": ["os-2-sched"],
    "er-os-p187": ["os-3-page"], "er-os-p191": ["os-3-page"],
    "er-os-p217": ["os-3-vm"], "er-os-p218-219": ["os-3-vm"],
    "er-os-p255": ["os-4-logic"], "er-os-p258": ["os-4-inode"],
    "er-os-p273-q29": ["os-4-logic"], "er-os-p300": ["os-4-space"],
    "er-os-p15-262-301": ["os-1","os-4-space"],
    "er-m1-board-5": ["m1-flim","m1-det","m1-slim"],
    "er-m1-cloud-4": ["m1-slim"], "er-m1-cloud-1230": ["m1-slim"], "er-m1-seq-enh10": ["m1-slim"]
  };
  const ER_TO_Q = {
    "er-os-p347": ["os-536-q35"], "er-os-p348": ["os-536-q08","os-536-q30","os-536-q35"],
    "er-os-p112": ["os-27-q46"], "er-os-p71-73": ["os-27-q27"],
    "er-os-p187": ["os-27-q45","os-317-q17"], "er-os-p191": ["os-27-q45"],
    "er-os-p273-q29": ["os-4211-q29"], "er-os-p300": ["os-436-q12"],
    "er-os-p15-262-301": ["os-436-q12","os-162-q12"],
    "er-m1-cloud-4": ["m1-cloud-t13","m1-cloud-t19","m1-cloud-t22"],
    "er-m1-cloud-1230": ["m1-cloud-t41","m1-cloud-t43","m1-cloud-t35"],
    "er-m1-seq-enh10": ["m1-seq-e2","m1-seq-e5","m1-seq-e6","m1-seq-e7","m1-seq-e10","m1-cloud-t43"]
  };

  // Build fast bidirectional lookup tables at boot
  const XIDX = {
    kMap: {}, mMap: {}, eMap: {}, erMap: {}, qMap: {},
    kToMM: {}, kToM: {}, kToE: {}, kToEr: {}, kToQ: {},
    mToK: {}, eToK: {}, erToK: {}, mmKeyOf: {}, mmNodeMap: {}
  };
  function uniqPush(map, key, val) {
    if (!key || !val) return;
    if (!map[key]) map[key] = [];
    if (!map[key].includes(val)) map[key].push(val);
  }
  function buildCrossIndex() {
    DB.knowledge.forEach(k => { XIDX.kMap[k.id] = k; });
    DB.mnemonics.forEach(m => { XIDX.mMap[m.id] = m; });
    (DB.experiences || []).forEach(e => { XIDX.eMap[e.id] = e; });
    DB.errata.forEach(er => { XIDX.erMap[er.id] = er; });
    DB.questions.forEach(q => {
      XIDX.qMap[q.id] = q;
      if (q.knowledgeId) uniqPush(XIDX.kToQ, q.knowledgeId, q.id);
    });
    // Index MindMap nodes & their mmKey
    if (DB.mindmaps) {
      ["math1", "cs408"].forEach(mk => {
        (function walk(n) {
          if (!n) return;
          XIDX.mmKeyOf[n.id] = mk;
          XIDX.mmNodeMap[n.id] = n;
          (n.children || []).forEach(walk);
        })(DB.mindmaps[mk]);
      });
    }
    // From MM_LINK_GRAPH (prefer deeper/more specific nodes for kToMM)
    Object.entries(MM_LINK_GRAPH).forEach(([mmId, cfg]) => {
      const isRoot = mmId.endsWith("-root") || ["mm-m1-calc","mm-ds","mm-co","mm-os","mm-cn"].includes(mmId);
      (cfg.k || []).forEach(kid => {
        if (!XIDX.kToMM[kid] || !isRoot) XIDX.kToMM[kid] = mmId;
        (cfg.m || []).forEach(mid => { uniqPush(XIDX.kToM, kid, mid); uniqPush(XIDX.mToK, mid, kid); });
        (cfg.e || []).forEach(eid => { uniqPush(XIDX.kToE, kid, eid); uniqPush(XIDX.eToK, eid, kid); });
      });
    });
    // From Mnemonics linkedIds -> question.knowledgeId
    DB.mnemonics.forEach(m => {
      (m.linkedIds || []).forEach(qid => {
        const q = XIDX.qMap[qid];
        if (q && q.knowledgeId) {
          uniqPush(XIDX.kToM, q.knowledgeId, m.id);
          uniqPush(XIDX.mToK, m.id, q.knowledgeId);
        }
      });
    });
    // From ER_TO_K
    Object.entries(ER_TO_K).forEach(([erid, kids]) => {
      kids.forEach(kid => { uniqPush(XIDX.kToEr, kid, erid); uniqPush(XIDX.erToK, erid, kid); });
    });
  }
  buildCrossIndex();

  function getMMNodeBundle(nodeId) {
    const cfg = MM_LINK_GRAPH[nodeId] || {};
    const ks = (cfg.k || []).map(id => XIDX.kMap[id]).filter(Boolean);
    const ms = (cfg.m || []).map(id => XIDX.mMap[id]).filter(Boolean);
    const es = (cfg.e || []).map(id => XIDX.eMap[id]).filter(Boolean);
    const ers = (cfg.er || []).map(id => XIDX.erMap[id]).filter(Boolean);
    // Questions: explicit cfg.q first, else all questions under cfg.k, else subject
    const qSet = new Set();
    const qs = [];
    const addQObj = (q) => { if (q && !qSet.has(q.id)) { qSet.add(q.id); qs.push(q); } };
    if (cfg.q && cfg.q.length) cfg.q.forEach(id => addQObj(XIDX.qMap[id]));
    else {
      (cfg.k || []).forEach(kid => (XIDX.kToQ[kid] || []).forEach(qid => addQObj(XIDX.qMap[qid])));
      if (!qs.length && cfg.sub) DB.questions.filter(q => q.subject === cfg.sub).forEach(addQObj);
    }
    return { ks, qs, ms, es, ers, sub: cfg.sub || (ks[0]?.subject) || (qs[0]?.subject) || null };
  }

  // Universal Back-History Stack & Cross-Jump Engine
  const navHistory = [];
  const TAB_NAMES = { dashboard: "📊 概览", mindmap: "🌳 导图", codex: "📚 法典", practice: "🎯 刷题", errata: "🚨 排雷" };

  function getCurrentTab() {
    return document.querySelector("#mainTabs .tab.active")?.dataset.tab || "dashboard";
  }
  function updateBackPill() {
    const pill = document.getElementById("navBackPill");
    if (!pill) return;
    if (!navHistory.length) { pill.classList.add("hidden"); return; }
    const top = navHistory[navHistory.length - 1];
    document.getElementById("navBackLabel").textContent = top.label;
    const dep = document.getElementById("navBackDepth");
    if (dep) {
      dep.textContent = navHistory.length > 1 ? `${navHistory.length}层` : "";
      dep.classList.toggle("hidden", navHistory.length <= 1);
    }
    pill.classList.remove("hidden");
  }
  function pushNavHistory(customLabel) {
    const tab = getCurrentTab();
    navHistory.push({
      tab,
      codexMode,
      practiceMode,
      mmKey: currentMMKey,
      selectedMMId,
      scrollY: window.scrollY || 0,
      label: customLabel || TAB_NAMES[tab] || "上一处"
    });
    if (navHistory.length > 20) navHistory.shift();
    updateBackPill();
  }
  window.pushNavHistory = pushNavHistory;
  window.clearNavHistory = function () { navHistory.length = 0; updateBackPill(); };
  window.navGoBack = function () {
    const prev = navHistory.pop();
    updateBackPill();
    if (!prev) return;
    switchTab(prev.tab, true);
    if (prev.tab === "codex") setCodexMode(prev.codexMode || "all");
    if (prev.tab === "practice") setPracticeMode(prev.practiceMode || "bank");
    if (prev.tab === "mindmap") {
      switchMindMap(prev.mmKey || "math1");
      if (prev.selectedMMId) setTimeout(() => inspectMMNode(prev.selectedMMId), 60);
    }
    setTimeout(() => window.scrollTo({ top: prev.scrollY || 0, behavior: "smooth" }), 50);
  };

  function pulseTargetCard(domId, openDrawers = true) {
    setTimeout(() => {
      const card = document.getElementById(domId);
      if (!card) return;
      const gb = card.closest(".group-box");
      if (gb && gb.classList.contains("collapsed")) {
        gb.classList.remove("collapsed");
        state.groupCollapsed[gb.id] = false;
        const caret = gb.querySelector(".group-head-left > span:first-child");
        if (caret) caret.textContent = "▾";
      }
      if (openDrawers) card.querySelectorAll("details").forEach(d => { d.open = true; });
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("jump-highlight");
      void card.offsetWidth;
      card.classList.add("jump-highlight");
      setTimeout(() => card.classList.remove("jump-highlight"), 3200);
    }, 75);
  }

  window.jumpTo = function (type, id, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    pushNavHistory();

    if (type === "knowledge") {
      activeSubs.c = "ALL";
      document.getElementById("cPriority").value = "ALL";
      document.getElementById("cBeyondOnly").checked = false;
      document.getElementById("cStarOnly").checked = false;
      document.getElementById("cSearch").value = "";
      switchTab("codex", true);
      setCodexMode("knowledge");
      pulseTargetCard("card-" + id, true);
      return;
    }
    if (type === "mnemonic") {
      activeSubs.c = "ALL";
      document.getElementById("cPriority").value = "ALL";
      document.getElementById("cBeyondOnly").checked = false;
      document.getElementById("cStarOnly").checked = false;
      document.getElementById("cSearch").value = "";
      state.mExpanded[id] = true;
      switchTab("codex", true);
      setCodexMode("mnemonics");
      pulseTargetCard("card-" + id, true);
      return;
    }
    if (type === "experience") {
      activeSubs.c = "ALL";
      document.getElementById("cPriority").value = "ALL";
      document.getElementById("cBeyondOnly").checked = false;
      document.getElementById("cStarOnly").checked = false;
      document.getElementById("cSearch").value = "";
      switchTab("codex", true);
      setCodexMode("experience");
      pulseTargetCard("card-" + id, true);
      return;
    }
    if (type === "question") {
      activeSubs.q = "ALL";
      window._filterKid = null;
      ["qPriority", "qType", "qStatus", "qErrorTag"].forEach(fid => { document.getElementById(fid).value = "ALL"; });
      document.getElementById("qStarOnly").checked = false;
      document.getElementById("qSearch").value = "";
      switchTab("practice", true);
      setPracticeMode("bank");
      pulseTargetCard("card-" + id, false);
      return;
    }
    if (type === "errata") {
      activeSubs.er = "ALL";
      const uf = document.getElementById("erUnfixedOnly"); if (uf) uf.checked = false;
      const es = document.getElementById("erSearch"); if (es) es.value = "";
      switchTab("errata", true);
      pulseTargetCard("card-" + id, true);
      return;
    }
    if (type === "mindmap") {
      const mk = XIDX.mmKeyOf[id] || "math1";
      // Auto-expand ancestor chain in mindmap
      (function expandPath(n, target) {
        if (!n) return false;
        if (n.id === target) return true;
        for (const c of getMergedChildren(n)) {
          if (expandPath(c, target)) { state.mmCollapsed[n.id] = false; return true; }
        }
        return false;
      })(DB.mindmaps?.[mk], id);
      switchTab("mindmap", true);
      switchMindMap(mk);
      setTimeout(() => { inspectMMNode(id); mmFitView(); }, 60);
      return;
    }
    if (type === "qfilter") {
      // id is JSON or preset descriptor: "Math1", "OS", "error", "starred", "review7", "builder"
      if (id === "builder") { switchTab("practice", true); setPracticeMode("builder"); return; }
      if (id === "drill") { switchTab("practice", true); setPracticeMode("drill"); return; }
      if (id === "errata_unfixed") {
        activeSubs.er = "ALL";
        const uf = document.getElementById("erUnfixedOnly"); if (uf) uf.checked = true;
        switchTab("errata", true);
        return;
      }
      if (id === "checkin") {
        switchTab("dashboard", true);
        setTimeout(() => { const inp = document.getElementById("logHours"); inp?.scrollIntoView({ behavior: "smooth", block: "center" }); inp?.focus(); }, 60);
        return;
      }
      if (id === "mm_408") { switchTab("mindmap", true); switchMindMap("cs408"); return; }
      activeSubs.q = ["Math1","OS","CO","DS","CN"].includes(id) ? id : "ALL";
      window._filterKid = null;
      ["qPriority", "qType", "qStatus", "qErrorTag"].forEach(fid => { document.getElementById(fid).value = "ALL"; });
      document.getElementById("qStarOnly").checked = (id === "starred");
      if (id === "error" || id === "review7") document.getElementById("qStatus").value = id;
      document.getElementById("qSearch").value = "";
      switchTab("practice", true);
      setPracticeMode("bank");
    }
  };

  // Inline Entity Auto-Linker (runs ONLY on plain prose outside KaTeX/code/headings!)
  const INLINE_LINK_RULES = [
    { re: /\bP347\b/g, type: "errata", id: "er-os-p347", cls: "ij-er" },
    { re: /\bP112\b/g, type: "errata", id: "er-os-p112", cls: "ij-er" },
    { re: /\bP348\b/g, type: "errata", id: "er-os-p348", cls: "ij-er" },
    { re: /\bP217\b/g, type: "errata", id: "er-os-p217", cls: "ij-er" },
    { re: /\bP187\b/g, type: "errata", id: "er-os-p187", cls: "ij-er" },
    { re: /\bP191\b/g, type: "errata", id: "er-os-p191", cls: "ij-er" },
    { re: /\bP273(?:\s*Q29)?\b/g, type: "errata", id: "er-os-p273-q29", cls: "ij-er" },
    { re: /\bP300\b/g, type: "errata", id: "er-os-p300", cls: "ij-er" },
    { re: /\bP301(?:\s*Q12)?\b/g, type: "errata", id: "er-os-p15-262-301", cls: "ij-er" },
    { re: /(?:27(?:年)?408\s*)?\bQ45\b/g, type: "question", id: "os-27-q45", cls: "ij-q" },
    { re: /(?:27(?:年)?408\s*)?\bQ46\b/g, type: "question", id: "os-27-q46", cls: "ij-q" },
    { re: /(?:27(?:年)?408\s*)?\bQ43\b/g, type: "question", id: "co-27-q43", cls: "ij-q" },
    { re: /(?:27(?:年)?408\s*)?\bQ44\b/g, type: "question", id: "co-27-q44", cls: "ij-q" },
    { re: /(?:27(?:年)?408\s*)?\bQ41\b/g, type: "question", id: "ds-27-q41", cls: "ij-q" },
    { re: /27(?:年)?数一\s*Q1\b/g, type: "question", id: "m1-27-q01", cls: "ij-q" },
    { re: /27(?:年)?数一\s*Q4\b/g, type: "question", id: "m1-27-q04", cls: "ij-q" },
    { re: /27(?:年)?数一\s*Q17\b/g, type: "question", id: "m1-27-q17", cls: "ij-q" },
    { re: /27(?:年)?数一\s*Q20\b/g, type: "question", id: "m1-27-q20", cls: "ij-q" },
    { re: /\bQ09\(2\)/g, type: "question", id: "m1-hand-q09-2", cls: "ij-q" },
    { re: /\bQ10\(1\)/g, type: "question", id: "m1-hand-q10-1", cls: "ij-q" },
    { re: /\bQ11\(1\)/g, type: "question", id: "m1-hand-q11-1", cls: "ij-q" },
    { re: /\bQ14\(2\)/g, type: "question", id: "m1-hand-q14-2", cls: "ij-q" },
    { re: /\bQ18\(1\)/g, type: "question", id: "m1-hand-q18-1", cls: "ij-q" },
    { re: /强化例2|(?<![0-9])例2(?![0-9\.])/g, type: "question", id: "m1-seq-e2", cls: "ij-q" },
    { re: /强化例5/g, type: "question", id: "m1-seq-e5", cls: "ij-q" },
    { re: /强化例6|(?<![0-9])例6(?![0-9\.])/g, type: "question", id: "m1-seq-e6", cls: "ij-q" },
    { re: /强化例7|(?<![0-9])例7(?![0-9\.])/g, type: "question", id: "m1-seq-e7", cls: "ij-q" },
    { re: /强化例10|(?<![0-9])例10(?![0-9\.])/g, type: "question", id: "m1-seq-e10", cls: "ij-q" },
    { re: /(?<![0-9])例11(?![0-9\.])/g, type: "question", id: "m1-cloud-t43", cls: "ij-q" },
    { re: /页表自映射|自映射/g, type: "knowledge", id: "os-3-page", cls: "" },
    { re: /压缩映射/g, type: "knowledge", id: "m1-slim", cls: "" },
    { re: /三步格式化/g, type: "knowledge", id: "os-5-disk", cls: "" },
    { re: /\bSPOOLing\b/g, type: "knowledge", id: "os-5-buf", cls: "" },
    { re: /\bCLOCK\b/g, type: "knowledge", id: "os-3-vm", cls: "" },
    { re: /最小临界区/g, type: "knowledge", id: "os-2-pv", cls: "" },
    { re: /滑动窗口/g, type: "knowledge", id: "ds-1-2", cls: "" }
  ];

  function autoLinkProse(escapedStr, selfId) {
    // Protect HTML tags (like <strong ...>) and token markers (\u0000MTH/COD)
    const parts = escapedStr.split(/(<[^>]+>|\u0000(?:MTH|COD)\d+\u0000)/g);
    const seen = new Set();
    return parts.map(part => {
      if (!part || part.startsWith("<") || part.startsWith("\u0000")) return part;
      let out = part;
      const slots = [];
      for (const rule of INLINE_LINK_RULES) {
        if (rule.id === selfId) continue;
        const hitKey = rule.type + ":" + rule.id;
        if (seen.has(hitKey)) continue;
        out = out.replace(rule.re, (m) => {
          if (seen.has(hitKey)) return m;
          seen.add(hitKey);
          const idx = slots.length;
          slots.push(`<button type="button" class="inline-jump ${rule.cls}" onclick="jumpTo('${rule.type}','${rule.id}',event)" title="点击直达关联原处">${m}↗</button>`);
          return `\u0000JMP${idx}\u0000`;
        });
      }
      return out.replace(/\u0000JMP(\d+)\u0000/g, (_, i) => slots[Number(i)]);
    }).join("");
  }

  // ==================== Authentic Exam-Paper Math (KaTeX + \displaystyle) & Smart Paragraph Renderer ====================
  function renderKatexSpan(tex, displayMode) {
    let clean = tex.trim();
    // Auto-apply authentic exam-paper \displaystyle for inline tall operators (fractions/integrals/sums/limits)!
    if (!displayMode && /\\(?:frac|int|sum|lim)\b/.test(clean) && !clean.startsWith("\\displaystyle")) {
      clean = "\\displaystyle " + clean;
    }
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(clean, {
          displayMode: !!displayMode,
          throwOnError: false,
          strict: false,
          trust: false
        });
      } catch (e) {}
    }
    return `<span class="math-fallback">${escHTMLText(tex)}</span>`;
  }

  function renderInlineTokens(line, mathTokens, inlineCodes, opts) {
    let s = escHTMLText(line);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="hl-bold">$1</strong>');
    if (!opts || !opts.noAutoLink) {
      s = autoLinkProse(s, opts && opts.selfId);
    }
    s = s.replace(/\u0000MTH(\d+)\u0000/g, (_, i) => mathTokens[Number(i)]);
    s = s.replace(/\u0000COD(\d+)\u0000/g, (_, i) => inlineCodes[Number(i)]);
    return s;
  }

  function renderRichText(raw, opts) {
    if (!raw) return "";
    let text = String(raw).trim();
    const blocks = [];
    const dispMath = [];
    const mathTokens = [];
    const inlineCodes = [];

    // 1. Extract fenced code blocks ```...```
    text = text.replace(/```[a-zA-Z0-9]*\n?([\s\S]*?)```/g, (_, code) => {
      const idx = blocks.length;
      blocks.push(`<pre class="code-box"><code>${escHTMLText(code.trimEnd())}</code></pre>`);
      return `\n\u0000BLK${idx}\u0000\n`;
    });

    // 2. Extract inline `code`
    text = text.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = inlineCodes.length;
      inlineCodes.push(`<code class="inline-code">${escHTMLText(code)}</code>`);
      return `\u0000COD${idx}\u0000`;
    });

    // 3. Extract $$...$$ display math into dedicated centered exam-paper equation bands!
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
      const idx = dispMath.length;
      dispMath.push(`<div class="eq-block">${renderKatexSpan(tex, true)}</div>`);
      return `\n\u0000EQB${idx}\u0000\n`;
    });

    // 4. Extract $...$ inline math
    text = text.replace(/\$([^$\n]+?)\$/g, (_, tex) => {
      const idx = mathTokens.length;
      mathTokens.push(renderKatexSpan(tex, false));
      return `\u0000MTH${idx}\u0000`;
    });

    // 5. Auto-break dense multi-point lines like "① ...；② ...；③ ..." into clean separate step paragraphs!
    text = text.replace(/([；。！!])\s*([②③④⑤⑥⑦⑧⑨]|\([2-5]\)|•\s)/g, "$1\n$2");

    // 6. Render real semantic paragraphs & hanging-indent step blocks (ZERO cramped <br> walls!)
    const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 1 && !/^\u0000(?:BLK|EQB)/.test(lines[0]) && !/^(?:[①②③④⑤⑥⑦⑧⑨]|\([1-9]\)|•|[1-9]\.\s)/.test(lines[0])) {
      return renderInlineTokens(lines[0], mathTokens, inlineCodes, opts);
    }

    return lines.map(line => {
      const blkM = line.match(/^\u0000BLK(\d+)\u0000$/);
      if (blkM) return blocks[Number(blkM[1])];
      const eqM = line.match(/^\u0000EQB(\d+)\u0000$/);
      if (eqM) return dispMath[Number(eqM[1])];

      const stepM = line.match(/^([①②③④⑤⑥⑦⑧⑨]|\([1-9]\)|[1-9]\.|•)\s*(.+)$/);
      if (stepM) {
        return `<div class="rt-step"><span class="rt-mark">${escHTML(stepM[1])}</span><div class="rt-step-body">${renderInlineTokens(stepM[2], mathTokens, inlineCodes, opts)}</div></div>`;
      }
      return `<p class="rt-p">${renderInlineTokens(line, mathTokens, inlineCodes, opts)}</p>`;
    }).join("");
  }

  function trimRich(s, maxChars) {
    const str = String(s || "");
    if (str.indexOf("$") === -1) return str.length > maxChars ? str.slice(0, maxChars - 1) + "…" : str;
    // Truncate outside $...$ spans so LaTeX formulas never split or lose $
    let vis = 0, out = "", i = 0;
    while (i < str.length) {
      if (str[i] === "$") {
        const end = str.indexOf("$", i + 1);
        if (end !== -1) {
          out += str.slice(i, end + 1);
          vis += Math.min(4, end - i);
          i = end + 1;
          continue;
        }
      }
      if (vis >= maxChars - 1) return out + "…";
      out += str[i];
      vis++;
      i++;
    }
    return out;
  }

  // Reusable Site-Wide Jump Rail Builder (Zero Explanation Duplication!)
  function renderJumpRail(label, chips) {
    const valid = (chips || []).filter(Boolean);
    if (!valid.length) return "";
    return `<div class="jump-rail"><span class="jump-rail-lbl">${label}</span>${valid.join("")}</div>`;
  }
  function makeJumpChip(type, id, icon, text, cls) {
    return `<button type="button" class="jump-chip ${cls || ""}" onclick="jumpTo('${type}','${id}',event)">${icon} ${renderRichText(trimRich(text, 22), { noAutoLink: true })} →</button>`;
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
  }

  function copyToClipboard(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(okMsg)).catch(() => fallbackCopy(txt, okMsg));
    } else fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = txt; ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast(okMsg); } catch (e) { toast("复制失败，请手动复制~"); }
    document.body.removeChild(ta);
  }

  function getQInfo(q) {
    const s = state.qState[q.id] || {};
    return { status: s.status || q.status || "error", nextReview: s.nextReview || null, passCount: s.passCount || 0 };
  }
  function getKStatus(k) { return state.kState[k.id] || k.status || "pending"; }

  // ==================== Theme & Translucent Glass Studio (Zero Corner Mascot!) ====================
  function applyVisualSettings() {
    document.body.classList.remove("theme-sakura", "theme-sky", "theme-night", "math-blue", "math-classic", "math-violet");
    const preset = state.themePreset || "sakura";
    const mathInk = state.mathInk || "blue";
    document.body.classList.add("theme-" + preset, "math-" + mathInk);
    const ga = (state.glassAlpha || 72) / 100;
    document.documentElement.style.setProperty("--glass-alpha", ga.toFixed(2));
    const wo = (state.wallOpacity != null ? state.wallOpacity : 22) / 100;
    document.documentElement.style.setProperty("--wall-opacity", wo.toFixed(2));

    const wall = document.getElementById("wallpaperLayer");
    if (wall) {
      if (state.customWallpaper) {
        wall.style.backgroundImage = `url("${state.customWallpaper}")`;
        wall.classList.remove("hidden");
      } else {
        wall.style.backgroundImage = "";
        wall.classList.add("hidden");
      }
    }

    const rGa = document.getElementById("glassAlphaRange");
    if (rGa) { rGa.value = state.glassAlpha || 72; document.getElementById("glassAlphaVal").textContent = `${state.glassAlpha || 72}%`; }
    const rWo = document.getElementById("wallOpRange");
    if (rWo) { rWo.value = state.wallOpacity != null ? state.wallOpacity : 22; document.getElementById("wallOpVal").textContent = `${rWo.value}%`; }
    document.querySelectorAll("#themePills button").forEach(b => {
      b.classList.toggle("btn-primary", b.dataset.th === preset);
      b.classList.toggle("btn-glass", b.dataset.th !== preset);
    });
    document.querySelectorAll("#mathInkPills button").forEach(b => {
      b.classList.toggle("btn-primary", b.dataset.mi === mathInk);
      b.classList.toggle("btn-glass", b.dataset.mi !== mathInk);
    });
  }

  window.openThemeStudio = function () { applyVisualSettings(); document.getElementById("themeModal").classList.remove("hidden"); };
  window.closeThemeStudio = function () { document.getElementById("themeModal").classList.add("hidden"); };
  window.setThemePreset = function (th) { state.themePreset = th; saveState(); applyVisualSettings(); };
  window.setMathInk = function (mi) { state.mathInk = mi; saveState(); applyVisualSettings(); toast(mi === "classic" ? "🖤 已切换纯正国考黑白印刷风格！" : mi === "violet" ? "💜 已切换靛紫高对比公式！" : "🔵 已切换试卷蓝黑分色（公式更清晰）！"); };
  window.setGlassAlpha = function (v) { state.glassAlpha = Number(v); saveState(); applyVisualSettings(); };
  window.setWallOpacity = function (v) { state.wallOpacity = Number(v); saveState(); applyVisualSettings(); };
  window.clearWallpaper = function () { state.customWallpaper = ""; saveState(); applyVisualSettings(); toast("✨ 已恢复纯净渐变背景！"); };

  document.getElementById("wallUpload")?.addEventListener("change", (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    if (f.size > 4.5 * 1024 * 1024) { toast("背景图建议小于 4.5MB 哦~"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.customWallpaper = reader.result;
      saveState();
      applyVisualSettings();
      toast("🖼️ 自定义柔和背景壁纸已生效！");
    };
    reader.readAsDataURL(f);
  });

  // ==================== Navigation & Shortcuts ====================
  function initHeader() {
    applyVisualSettings();
    const diffDays = Math.max(0, Math.ceil((new Date(DB.meta.examDate) - new Date()) / 86400000));
    document.getElementById("countdownPill").textContent = `距初试 ${diffDays} 天`;
    document.getElementById("todayLogText").innerHTML = renderRichText(DB.meta.todayLog);
    const upd = document.getElementById("heroUpdatedAt");
    if (upd) upd.textContent = DB.meta.updatedAt || "实时同步";
  }

  window.switchTab = function (tabName, keepScroll) {
    document.querySelectorAll("#mainTabs .tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + tabName));
    if (!keepScroll) window.scrollTo({ top: 0, behavior: "instant" });
    if (tabName === "dashboard") renderDashboard();
    if (tabName === "mindmap") { renderMindMap(); if (mmViewMode === "graph") setTimeout(mmFitView, 30); }
    if (tabName === "codex") renderCodex();
    if (tabName === "practice") renderQuestions();
    if (tabName === "errata") renderErrata();
  };
  document.querySelectorAll("#mainTabs .tab").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      e.preventDefault(); openGlobalSearch();
    } else if (e.altKey && e.key === "ArrowLeft" && navHistory.length) {
      e.preventDefault(); navGoBack();
    } else if (e.key === "Escape") {
      closeGlobalSearch(); closeFocusTimer(); closeThemeStudio(); closeSyncModal();
    }
  });

  window.toggleStar = function (kind, id, ev) {
    if (ev) ev.stopPropagation();
    state.stars[kind][id] = !state.stars[kind][id];
    saveState();
    toast(state.stars[kind][id] ? "⭐ 已标星收藏！" : "已取消标星");
    if (kind === "q") renderQuestions();
    if (kind === "m" || kind === "e") renderCodex();
    renderDashboard();
  };

  // ==================== Subject Pills Helper ====================
  const activeSubs = { c: "ALL", q: "ALL", er: "ALL" };
  function renderSubPills(containerId, key, items) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const counts = { ALL: items.length };
    items.forEach(it => { counts[it.subject] = (counts[it.subject] || 0) + 1; });
    const keys = ["ALL"].concat(SUB_ORDER.filter(s => counts[s] > 0));
    el.innerHTML = keys.map(k => `
      <button class="sub-pill ${activeSubs[key] === k ? "active" : ""}" onclick="setSubFilter('${key}','${k}')">
        <span>${k === "ALL" ? "✨ 全部" : (SUB_LABELS[k] || k)}</span>
        <span class="cnt">${counts[k] || 0}</span>
      </button>
    `).join("");
  }
  window.setSubFilter = function (key, val) {
    activeSubs[key] = val;
    if (key === "c") renderCodex();
    if (key === "q") { window._filterKid = null; renderQuestions(); }
    if (key === "er") renderErrata();
  };

  window.toggleGroupBox = function (cid) {
    state.groupCollapsed[cid] = !state.groupCollapsed[cid];
    saveState();
    const box = document.getElementById(cid);
    if (box) {
      box.classList.toggle("collapsed", !!state.groupCollapsed[cid]);
      const caret = box.querySelector(".group-head-left > span:first-child");
      if (caret) caret.textContent = state.groupCollapsed[cid] ? "▸" : "▾";
    }
  };

  // ==================== TAB 1: DASHBOARD (CLICKABLE SVG RINGS & KPIS -> DIRECT JUMP!) ====================
  function makeRingSVG(pct, color, label, valText, jumpArg) {
    const r = 26, circ = 2 * Math.PI * r;
    const offset = circ * (1 - Math.min(100, Math.max(0, pct)) / 100);
    return `
      <button type="button" class="ring-item" onclick="jumpTo('qfilter','${jumpArg}',event)" title="点击直达「${label}」">
        <svg class="ring-svg" viewBox="0 0 64 64">
          <circle class="ring-bg" cx="32" cy="32" r="${r}"/>
          <circle class="ring-fg" cx="32" cy="32" r="${r}" stroke="${color}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
        </svg>
        <div class="ring-val" style="color:${color}">${valText}</div>
        <div class="ring-lbl">${label} ↗</div>
      </button>
    `;
  }

  function renderDashboard() {
    const today = todayISO(0);
    let errCnt = 0, untCnt = 0, dueCnt = 0, masteredCnt = 0, starCnt = 0;
    DB.questions.forEach(q => {
      const info = getQInfo(q);
      if (info.status === "error") errCnt++;
      if (info.status === "untested") untCnt++;
      if (info.status === "mastered") masteredCnt++;
      if (info.nextReview && info.nextReview <= today && info.status !== "mastered") dueCnt++;
      if (state.stars.q[q.id]) starCnt++;
    });
    const fixedErrata = DB.errata.filter(e => state.errataDone[e.id]).length;
    const remainErrata = DB.errata.length - fixedErrata;
    document.getElementById("errataBadge").textContent = remainErrata;

    // Smart Alerts
    const dow = new Date().getDay();
    const alerts = [];
    if (dow === 5) alerts.push({ cls: "alert-urgent", text: "🚨 明天周六闭卷周测！今晚 21:00 前一键带本周记录领 150 分级周测卷！", btn: "📝 领周测卷", fn: "copyWeeklyExamPrompt()" });
    else if (dow === 6) alerts.push({ cls: "alert-urgent", text: "⚔️ 今日周六 150 分级闭卷周测日（限时 90 分钟）！", btn: "⏱️ 90m计时", fn: "openFocusTimer(90)" });
    else if (dow === 0) alerts.push({ cls: "alert-info", text: "🔋 周日 7 天复测 + 合法充电半天！先刷 20 分钟复测队列～", btn: "⏰ 刷复测", fn: "startPresetDrill('due')" });
    else {
      const daysToSat = (6 - dow + 7) % 7;
      alerts.push({ cls: "alert-info", text: `📅 距本周六闭卷周测还有 ${daysToSat} 天 · 全库 ${DB.questions.length} 题已升级正统 KaTeX 试卷公式！`, btn: "🌳 看树状导图", fn: "switchTab('mindmap')" });
    }
    if (dueCnt > 0) alerts.push({ cls: "alert-warn", text: `⏰ 今日有 ${dueCnt} 道 7 天到期复测题待独立验收！`, btn: "立刻回马枪", fn: "startPresetDrill('due')" });
    document.getElementById("smartAlerts").innerHTML = alerts.map(a => `
      <div class="alert-pill ${a.cls}"><span>${a.text}</span><button class="btn btn-sm btn-primary" onclick="${a.fn}">${a.btn}</button></div>
    `).join("");

    // Streak & Weekly Hours
    const logs = (state.dailyLogs || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const weekAgo = todayISO(-6);
    const weekHours = logs.filter(l => l.date >= weekAgo).reduce((s, l) => s + (parseFloat(l.hours) || 0), 0);
    const targetH = DB.meta.weeklyHoursTarget || 70;
    const weekPct = Math.min(100, Math.round((weekHours / targetH) * 100));
    document.getElementById("streakChip").textContent = `🔥 已打卡 ${logs.length} 天`;
    document.getElementById("weekHoursText").textContent = `近 7 天累计 ${weekHours.toFixed(1)} / ${targetH} 小时 (${weekPct}%)`;
    document.getElementById("weekHoursBar").style.width = `${Math.max(weekPct, 2)}%`;

    // Visual SVG Rings (Weekly Hours + Math1 + OS + 408 Other + Errata)
    const calcSubPct = (subs) => {
      const qs = DB.questions.filter(q => subs.includes(q.subject));
      const ok = qs.filter(q => ["review7", "mastered"].includes(getQInfo(q).status)).length;
      return { pct: qs.length ? Math.round((ok / qs.length) * 100) : 0, text: `${ok}/${qs.length}` };
    };
    const rM = calcSubPct(["Math1"]), rOS = calcSubPct(["OS"]), r408 = calcSubPct(["CO", "DS", "CN"]);
    const errPct = DB.errata.length ? Math.round((fixedErrata / DB.errata.length) * 100) : 0;
    document.getElementById("visualRings").innerHTML =
      makeRingSVG(weekPct, "#6366f1", "本周70h", `${weekPct}%`, "checkin") +
      makeRingSVG(rM.pct, "#7c3aed", "数一闭卷", rM.text, "Math1") +
      makeRingSVG(rOS.pct, "#e11d48", "OS闭卷", rOS.text, "OS") +
      makeRingSVG(r408.pct, "#0284c7", "408导图", r408.text, "mm_408") +
      makeRingSVG(errPct, "#059669", "红笔排雷", `${fixedErrata}/${DB.errata.length}`, "errata_unfixed");

    document.getElementById("kpiGrid").innerHTML = `
      <button type="button" class="kpi" onclick="jumpTo('qfilter','error',event)"><div class="kpi-label">待清错题 / 空白破冰 ↗</div><div class="kpi-val" style="color:var(--p0)">${errCnt} / ${untCnt}</div><div class="kpi-sub">共 ${DB.questions.length} 题 · 点击直达错题库</div></button>
      <button type="button" class="kpi" onclick="jumpTo('qfilter','drill',event)"><div class="kpi-label">真实独立闭卷提交 ↗</div><div class="kpi-val" style="color:var(--accent)">${state.attempts.length}</div><div class="kpi-sub">销号 ${masteredCnt} 题 · 点击进训练场</div></button>
      <button type="button" class="kpi" onclick="${dueCnt ? "startPresetDrill('due')" : "jumpTo('qfilter','review7',event)"}"><div class="kpi-label">今日到期复测 ↗</div><div class="kpi-val" style="color:var(--p1)">${dueCnt}</div><div class="kpi-sub">看懂一律记 0 分 · 点击直刷</div></button>
      <button type="button" class="kpi" onclick="jumpTo('qfilter','starred',event)"><div class="kpi-label">⭐ 标星考前必看 ↗</div><div class="kpi-val" style="color:#d97706">${starCnt}</div><div class="kpi-sub">排雷剩余 ${remainErrata} 条 · 点击查看</div></button>
    `;

    renderDailyLogs();
    renderDailyPlan();

    // Error Radar
    const errCounts = {};
    DB.questions.forEach(q => { if (getQInfo(q).status !== "mastered") errCounts[q.errorTag] = (errCounts[q.errorTag] || 0) + 1; });
    const topErrs = Object.entries(errCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    window._topErrorTags = topErrs.map(x => x[0]);
    const maxE = topErrs[0] ? topErrs[0][1] : 1;
    document.getElementById("errorRadar").innerHTML = topErrs.map(([tag, cnt], idx) => `
      <div class="bar-row clickable" onclick="drillTopError(${idx})">
        <div class="bar-top"><span>🎯 ${escHTML(tag)}</span><span style="color:var(--p0)">${cnt} 题 → 专刷</span></div>
        <div class="bar-track"><div class="bar-fill danger" style="width:${Math.max(12, Math.round((cnt / maxE) * 100))}%"></div></div>
      </div>
    `).join("");

    // P0 Queue
    const p0Items = [
      { title: "强化数列前 10 题 6 大暗雷 + 5 题闭卷验收", sub: "已并入例2/5/6/7/10/11 完整原题", btn: "开刷数一", fn: "startPresetDrill('math1')" },
      { title: "OS 84 道原书错题 A/B/C/D 自动判分回马枪", sub: "做完每题自动推最相似同类题！", btn: "开刷 OS", fn: "startPresetDrill('os_err')" },
      { title: "每日 1 道 408 综合大题 25min 破冰（打破 0 动笔！）", sub: "27年 Q45自映射 / Q46 PV / Q43 Cache / Q41滑窗", btn: "开宰大题", fn: "startPresetDrill('synthesis')" },
      { title: "红笔排雷打勾（OS P347印反 / P112 / 强化例2-11）", sub: `剩余 ${remainErrata} 条待打勾`, btn: "去排雷", fn: "switchTab('errata')" }
    ];
    document.getElementById("p0Queue").innerHTML = p0Items.map(it => `
      <div class="queue-item"><div><strong>${it.title}</strong><span>${it.sub}</span></div><button class="btn btn-sm btn-primary" onclick="${it.fn}">${it.btn}</button></div>
    `).join("");

    // Advice & Roadmap (Each advice card gets direct jump buttons!)
    if (DB.advice) {
      const ADVICE_JUMPS = [
        [makeJumpChip("mindmap","mm-m1-slim-enh","🌳","强化数列导图","jc-mm"), makeJumpChip("errata","er-m1-seq-enh10","🚨","前10题排雷","jc-er")],
        [makeJumpChip("question","os-27-q45","🎯","27 Q45自映射","jc-q"), makeJumpChip("question","os-27-q46","🎯","27 Q46 PV","jc-q")],
        [makeJumpChip("qfilter","builder","🧪","150分组卷台","jc-k")],
        [makeJumpChip("knowledge","m1-habits","📐","最后一米防错","jc-k"), makeJumpChip("mnemonic","mn-m1-1","⚡","对应口诀","jc-m")],
        [makeJumpChip("errata","er-os-p347","🚨","P347印反","jc-er"), makeJumpChip("errata","er-os-p112","🚨","P112补码","jc-er")],
        [makeJumpChip("qfilter","checkin","📝","今日打卡","jc-k"), makeJumpChip("mindmap","mm-408-root","🌳","408全科导图","jc-mm")]
      ];
      document.getElementById("adviceGrid").innerHTML = DB.advice.map((a, idx) => `
        <div class="advice-card ${a.priority === "P0" ? "p0" : ""}">
          <span class="chip ${a.priority === "P0" ? "chip-danger" : "chip-accent"}">${escHTML(a.tag)}</span>
          <h4>${escHTML(a.title)}</h4>
          <div>${renderRichText(a.detail)}</div>
          <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">${(ADVICE_JUMPS[idx] || []).join("")}</div>
        </div>
      `).join("");
    }
    renderRoadmap();
  }

  function renderDailyPlan() {
    const today = todayISO(0);
    document.getElementById("dailyPlanList").innerHTML = (DB.schedulePlan || []).map(d => {
      const isToday = d.date === today;
      return `
        <div class="plan-day ${isToday ? "is-today" : ""}">
          <div class="badges"><span class="chip ${isToday ? "chip-danger" : "chip-accent"}">${d.date} ${d.weekday}</span><span class="chip chip-warn">${isToday ? "🔥 今天" : d.badge}</span></div>
          <h4>${escHTML(d.title)}</h4>
          <ul>${d.tasks.map(t => `<li>${renderRichText(t)}</li>`).join("")}</ul>
        </div>
      `;
    }).join("");
  }

  function renderDailyLogs() {
    const di = document.getElementById("logDate");
    if (di && !di.value) di.value = todayISO(0);
    const logs = (state.dailyLogs || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const el = document.getElementById("logHistory");
    el.innerHTML = logs.length ? logs.slice(0, 5).map(l => `
      <div class="log-item">
        <div class="log-item-head"><span>📅 ${escHTML(l.date)}</span><span style="color:var(--accent)">⏱️ ${Number(l.hours) || 0}h</span></div>
        ${l.math ? `<div><strong>数一：</strong>${escHTML(l.math)}</div>` : ""}
        ${l.cs408 ? `<div><strong>408：</strong>${escHTML(l.cs408)}</div>` : ""}
        ${l.eng ? `<div><strong>英一：</strong>${escHTML(l.eng)}</div>` : ""}
        ${l.note ? `<div class="muted">备注：${escHTML(l.note)}</div>` : ""}
      </div>
    `).join("") : `<div class="muted">睡前 30 秒填完保存，周五领周测卷会自动带入本周实绩～</div>`;
  }

  window.saveDailyLog = function () {
    const date = document.getElementById("logDate").value || todayISO(0);
    const hours = parseFloat(document.getElementById("logHours").value) || 0;
    const math = document.getElementById("logMath").value.trim();
    const cs408 = document.getElementById("log408").value.trim();
    const eng = document.getElementById("logEng").value.trim();
    const note = document.getElementById("logNote").value.trim();
    if (!hours && !math && !cs408 && !eng && !note) { toast("至少填一项再打卡呀~"); return; }
    state.dailyLogs = (state.dailyLogs || []).filter(l => l.date !== date);
    state.dailyLogs.push({ date, hours, math, cs408, eng, note });
    saveState(); document.getElementById("logNote").value = "";
    renderDashboard(); toast(`✅ ${date} 打卡成功！`);
  };

  function renderRoadmap() {
    const mode = state.roadmapMode || "priority";
    const rm = DB.roadmaps[mode];
    document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
    document.getElementById("roadmapDesc").textContent = rm.desc;
    document.getElementById("roadmapTimeline").innerHTML = rm.phases.map(p => `
      <div class="phase-box"><span class="chip ${mode === "priority" ? "chip-danger" : "chip-accent"}">${p.tag}</span><h3>${escHTML(p.period)}</h3><ul>${p.items.map(i => `<li>${renderRichText(i)}</li>`).join("")}</ul></div>
    `).join("");
  }
  document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => b.addEventListener("click", () => { state.roadmapMode = b.dataset.mode; saveState(); renderRoadmap(); }));

  // ==================== TAB 2: TRUE GRAPHICAL SVG MIND MAP TREE ====================
  let currentMMKey = "math1", mmViewMode = "graph", selectedMMId = null;
  let mmTransform = { x: 40, y: 40, scale: 0.92 };
  const MM_STATUS_ORDER = ["todo", "active", "danger", "done"];
  const MM_STATUS_LABELS = { todo: "⚪ 待开", active: "🟡 推进中", danger: "🔴 重灾/P0", done: "🟢 已封箱" };
  const MM_STATUS_COLORS = { todo: "#94a3b8", active: "#d97706", danger: "#e11d48", done: "#059669" };
  const BRANCH_PALETTE = ["#6366f1", "#ec4899", "#059669", "#d97706", "#0284c7", "#8b5cf6"];

  function getMergedChildren(node) {
    return (Array.isArray(node.children) ? node.children : []).concat((state.mmCustomChildren && state.mmCustomChildren[node.id]) || []);
  }
  function getNodeState(node) {
    const ov = (state.mmOverrides && state.mmOverrides[node.id]) || {};
    return { status: ov.status || node.status || "todo", note: ov.note !== undefined ? ov.note : (node.note || ""), label: ov.label || node.label };
  }
  function findMMNode(node, id) {
    if (!node) return null;
    if (node.id === id) return node;
    for (const c of getMergedChildren(node)) { const f = findMMNode(c, id); if (f) return f; }
    return null;
  }

  function trimLabel(s, maxChars) {
    const clean = String(s || "")
      .replace(/\\varepsilon/g, "ε").replace(/\\lambda/g, "λ").replace(/\\pi/g, "π")
      .replace(/\\infty/g, "∞").replace(/\\ge/g, "≥").replace(/\\le/g, "≤")
      .replace(/\\to/g, "→").replace(/\$/g, "");
    return clean.length > maxChars ? clean.slice(0, maxChars - 1) + "…" : clean;
  }

  function computeTreeLayout(root, kw) {
    const nodes = [], edges = [];
    const LEVEL_X = [28, 330, 665, 1020, 1365];
    const NODE_W = [245, 275, 295, 295, 265];
    const NODE_H = 56, GAP_Y = 22;
    let nextY = 28;

    function layout(node, depth, branchIdx) {
      const ns = getNodeState(node);
      const kids = getMergedChildren(node);
      const isCol = !kw && !!state.mmCollapsed[node.id];
      const w = NODE_W[Math.min(depth, NODE_W.length - 1)];
      const x = LEVEL_X[Math.min(depth, LEVEL_X.length - 1)] + Math.max(0, depth - 4) * 250;
      const matched = kw ? `${ns.label} ${ns.note}`.toLowerCase().includes(kw) : false;
      const color = depth === 0 ? "#6366f1" : BRANCH_PALETTE[branchIdx % BRANCH_PALETTE.length];

      let y;
      const childLayouts = [];
      if (kids.length && !isCol) {
        kids.forEach((ch, idx) => {
          const bIdx = depth === 0 ? idx : branchIdx;
          childLayouts.push(layout(ch, depth + 1, bIdx));
        });
        y = (childLayouts[0].y + childLayouts[childLayouts.length - 1].y) / 2;
      } else {
        y = nextY;
        nextY += NODE_H + GAP_Y;
      }

      const item = { id: node.id, x, y, w, h: NODE_H, depth, ns, hasKids: kids.length > 0, isCol, matched, color, kidCount: kids.length };
      nodes.push(item);
      childLayouts.forEach(cl => edges.push({ from: item, to: cl, color: cl.color }));
      return item;
    }

    layout(root, 0, 0);
    const maxX = Math.max(...nodes.map(n => n.x + n.w)) + 60;
    const maxY = Math.max(...nodes.map(n => n.y + n.h)) + 40;
    return { nodes, edges, width: maxX, height: maxY };
  }

  let lastTreeBounds = { width: 1000, height: 600 };

  function renderSVGTree() {
    const svg = document.getElementById("mmSvg");
    const root = DB.mindmaps && DB.mindmaps[currentMMKey];
    if (!svg || !root) return;
    const kw = (document.getElementById("mmSearch")?.value || "").trim().toLowerCase();
    const { nodes, edges, width, height } = computeTreeLayout(root, kw);
    lastTreeBounds = { width, height };

    const edgePaths = edges.map(e => {
      const x1 = e.from.x + e.from.w, y1 = e.from.y + e.from.h / 2;
      const x2 = e.to.x, y2 = e.to.y + e.to.h / 2;
      const cx = (x1 + x2) / 2;
      return `<path class="mm-edge" stroke="${e.color}" d="M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}"/>`;
    }).join("");

    const nodeEls = nodes.map(n => {
      const stColor = MM_STATUS_COLORS[n.ns.status] || "#94a3b8";
      const cls = `mm-node-g ${selectedMMId === n.id ? "selected" : ""} ${n.matched ? "matched" : ""}`;
      const mainTitle = escHTML(trimLabel(n.ns.label, n.depth === 0 ? 18 : 22));
      const b = getMMNodeBundle(n.id);
      const counts = [];
      if (b.ks.length) counts.push(`📐${b.ks.length}`);
      if (b.qs.length) counts.push(`🎯${b.qs.length}`);
      if (b.ms.length) counts.push(`⚡${b.ms.length}`);
      if (b.ers.length) counts.push(`🚨${b.ers.length}`);
      const subText = escHTML(MM_STATUS_LABELS[n.ns.status] + (counts.length ? " · " + counts.join(" ") : (n.hasKids ? ` · ${n.kidCount} 分支` : "")));
      const toggleBtn = n.hasKids ? `
        <g class="mm-toggle-btn" onclick="event.stopPropagation();toggleMMNode('${n.id}')">
          <circle class="mm-toggle-circle" cx="${n.x + n.w}" cy="${n.y + n.h / 2}" r="11"/>
          <text class="mm-toggle-txt" x="${n.x + n.w}" y="${n.y + n.h / 2 + 4.2}" text-anchor="middle">${n.isCol ? "+" : "−"}</text>
        </g>` : "";
      return `
        <g class="${cls}" onclick="inspectMMNode('${n.id}')" ondblclick="quickJumpMMNode('${n.id}')">
          <rect class="mm-node-rect" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" stroke="${n.color}"/>
          <circle cx="${n.x + 17}" cy="${n.y + n.h / 2}" r="5.5" fill="${stColor}"/>
          <text class="mm-node-title" x="${n.x + 31}" y="${n.y + 24}">${mainTitle}</text>
          <text class="mm-node-sub" x="${n.x + 31}" y="${n.y + 43}">${subText}</text>
          ${toggleBtn}
        </g>
      `;
    }).join("");

    svg.innerHTML = `<g id="mmViewport" transform="translate(${mmTransform.x},${mmTransform.y}) scale(${mmTransform.scale})">${edgePaths}${nodeEls}</g>`;
  }

  function applyMMTransform() {
    const vp = document.getElementById("mmViewport");
    if (vp) vp.setAttribute("transform", `translate(${mmTransform.x},${mmTransform.y}) scale(${mmTransform.scale})`);
  }

  window.mmZoom = function (factor) {
    mmTransform.scale = Math.min(2.1, Math.max(0.32, mmTransform.scale * factor));
    applyMMTransform();
  };

  window.mmFitView = function () {
    const stage = document.getElementById("mmSvgStage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const sx = (rect.width - 36) / lastTreeBounds.width;
    const sy = (rect.height - 36) / lastTreeBounds.height;
    mmTransform.scale = Math.min(1.08, Math.max(0.38, Math.min(sx, sy)));
    mmTransform.x = Math.max(14, (rect.width - lastTreeBounds.width * mmTransform.scale) / 2);
    mmTransform.y = Math.max(14, (rect.height - lastTreeBounds.height * mmTransform.scale) / 2);
    applyMMTransform();
  };

  // Drag-Pan & Wheel-Zoom on SVG Stage
  (function bindMMStageInteractions() {
    const stage = document.getElementById("mmSvgStage");
    if (!stage) return;
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".mm-node-g") || e.target.closest(".mm-toggle-btn")) return;
      dragging = true; sx = e.clientX; sy = e.clientY; ox = mmTransform.x; oy = mmTransform.y;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      mmTransform.x = ox + (e.clientX - sx);
      mmTransform.y = oy + (e.clientY - sy);
      applyMMTransform();
    });
    stage.addEventListener("pointerup", () => { dragging = false; });
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      mmZoom(e.deltaY < 0 ? 1.1 : 0.91);
    }, { passive: false });
  })();

  window.quickJumpMMNode = function (id) {
    const b = getMMNodeBundle(id);
    if (b.ks.length) { jumpTo("knowledge", b.ks[0].id); return; }
    if (b.qs.length) { jumpTo("question", b.qs[0].id); return; }
    if (b.ms.length) { jumpTo("mnemonic", b.ms[0].id); return; }
    inspectMMNode(id);
  };

  window.inspectMMNode = function (id) {
    selectedMMId = id;
    const node = findMMNode(DB.mindmaps?.[currentMMKey], id);
    if (!node) return;
    const ns = getNodeState(node);
    const insp = document.getElementById("mmInspector");
    insp.classList.remove("hidden");

    const stEl = document.getElementById("mmInspStatus");
    stEl.textContent = MM_STATUS_LABELS[ns.status] + " · 点切状态";
    stEl.className = `chip chip-click ${ns.status==="danger"?"chip-danger":ns.status==="done"?"chip-ok":ns.status==="active"?"chip-warn":"chip-muted"}`;
    stEl.onclick = () => cycleMMStatus(id, ns.status);

    document.getElementById("mmInspTitle").innerHTML = renderRichText(ns.label, { noAutoLink: true });

    // Pure Direct-Jump Hub (ZERO repetitive explanation dump!) + Live Visual Diagram Thumbnail!
    const b = getMMNodeBundle(id);
    window._mmRelatedIds = b.qs.map(q => q.id);
    const sections = [];

    if (b.ks.length && DB.diagrams?.[b.ks[0].id]) {
      const pk = b.ks[0];
      sections.push(`
        <button type="button" class="mm-diag-preview" onclick="jumpTo('knowledge','${pk.id}',event)" title="点击直达完整图解知识卡">
          <div class="mm-diag-cap"><span>🖼️ 核心机理图解</span><span>全屏看详解 →</span></div>
          ${DB.diagrams[pk.id]}
        </button>
      `);
    }

    if (b.ks.length) {
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head"><span>📐 直达图解知识（${b.ks.length}）</span><span>点开看原理与SVG图</span></div>
          ${b.ks.map(k => `
            <button type="button" class="mm-jump-card" onclick="jumpTo('knowledge','${k.id}',event)">
              <div class="mm-jump-card-main">
                <strong>${renderRichText(k.title, { noAutoLink: true })}</strong>
                <span>${k.priority} · ${escHTML(k.chapter)}${DB.diagrams?.[k.id] ? " · 含SVG图解" : ""}</span>
              </div>
              <span class="mm-jump-arrow">直达 →</span>
            </button>
          `).join("")}
        </div>
      `);
    }

    if (b.qs.length) {
      const safeLbl = escHTML(ns.label).replace(/'/g, "");
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head">
            <span>🎯 直达关联原题（${b.qs.length} 题）</span>
            <button type="button" class="btn btn-sm btn-primary" onclick="drillMMRelated('${safeLbl}')">⚔️ 闭卷连刷</button>
          </div>
          ${b.qs.slice(0, 4).map(q => `
            <button type="button" class="mm-jump-card" onclick="jumpTo('question','${q.id}',event)">
              <div class="mm-jump-card-main">
                <strong>${renderRichText(q.title, { noAutoLink: true })}</strong>
                <span>${escHTML(q.source)} · ${escHTML(q.errorTag)}</span>
              </div>
              <span class="mm-jump-arrow">看题 →</span>
            </button>
          `).join("")}
          ${b.qs.length > 4 && b.ks[0] ? `<button type="button" class="btn btn-sm btn-glass" style="width:100%" onclick="pushNavHistory('🌳 导图');jumpQuestionsByK('${b.ks[0].id}','${b.ks[0].subject}')">📋 在题库查看全部 ${b.qs.length} 道原题 →</button>` : ""}
        </div>
      `);
    }

    if (b.ms.length) {
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head"><span>⚡ 直达逐句口诀（${b.ms.length}）</span></div>
          ${b.ms.map(m => `
            <button type="button" class="mm-jump-card" onclick="jumpTo('mnemonic','${m.id}',event)">
              <div class="mm-jump-card-main">
                <strong>${escHTML(m.title)}</strong>
                <span>${escHTML(m.category || "逐句拆解")}</span>
              </div>
              <span class="mm-jump-arrow">直达 →</span>
            </button>
          `).join("")}
        </div>
      `);
    }

    if (b.es.length) {
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head"><span>🏆 直达实战经验 SOP（${b.es.length}）</span></div>
          ${b.es.slice(0, 4).map(e => `
            <button type="button" class="mm-jump-card" onclick="jumpTo('experience','${e.id}',event)">
              <div class="mm-jump-card-main">
                <strong>${renderRichText(e.title, { noAutoLink: true })}</strong>
                <span>${escHTML(e.sourceLabel)}</span>
              </div>
              <span class="mm-jump-arrow">直达 →</span>
            </button>
          `).join("")}
        </div>
      `);
    }

    if (b.ers.length) {
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head"><span>🚨 直达红笔排雷（${b.ers.length}）</span></div>
          ${b.ers.map(er => `
            <button type="button" class="mm-jump-card" onclick="jumpTo('errata','${er.id}',event)">
              <div class="mm-jump-card-main">
                <strong>${escHTML(trimLabel(er.page, 34))}</strong>
                <span>${escHTML(er.severity)}</span>
              </div>
              <span class="mm-jump-arrow" style="color:var(--p0)">排雷 →</span>
            </button>
          `).join("")}
        </div>
      `);
    }

    const kids = getMergedChildren(node);
    if (kids.length) {
      sections.push(`
        <div class="mm-jump-group">
          <div class="mm-jump-head"><span>🌿 下属子节点（${kids.length}）</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${kids.map(ch => `<button type="button" class="jump-chip jc-mm" onclick="inspectMMNode('${ch.id}')">${escHTML(trimLabel(getNodeState(ch).label, 18))} →</button>`).join("")}
          </div>
        </div>
      `);
    }

    document.getElementById("mmJumpHub").innerHTML = sections.join("") || `<div class="muted">此节点暂未挂载题库卡片，可点下方「➕ 加子节点」或切状态～</div>`;

    // Folded personal memo (collapsed by default so drawer stays a pure Jump Hub!)
    const fold = document.getElementById("mmMemoFold");
    if (fold) fold.open = false;
    document.getElementById("mmInspNote").innerHTML = renderRichText(ns.note || "暂无自定义短注，点下方「✏️ 改短注」记录你的专属心得～");

    document.getElementById("mmInspActions").innerHTML = `
      <button class="btn btn-sm btn-glass" onclick="editMMNote('${id}')">✏️ 改短注</button>
      <button class="btn btn-sm btn-glass" onclick="addMMChild('${id}')">➕ 加子节点</button>
    `;
    renderSVGTree();
  };

  window.drillMMRelated = function (label) {
    pushNavHistory("🌳 导图");
    const ids = new Set(window._mmRelatedIds || []);
    const pool = DB.questions.filter(q => ids.has(q.id));
    openDrillWithPool(pool, `🌳 导图联动 · ${label.slice(0, 18)}`);
  };

  window.closeMMInspector = function () { selectedMMId = null; document.getElementById("mmInspector").classList.add("hidden"); renderSVGTree(); };
  window.switchMindMap = function (key) {
    currentMMKey = key; selectedMMId = null; document.getElementById("mmInspector").classList.add("hidden");
    document.querySelectorAll("#mmSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mm === key));
    renderMindMap(); if (mmViewMode === "graph") setTimeout(mmFitView, 25);
  };
  window.setMMView = function (view) {
    mmViewMode = view;
    document.querySelectorAll("#mmViewSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    document.getElementById("mmGraphWrap").classList.toggle("hidden", view !== "graph");
    document.getElementById("mmZoomControls").classList.toggle("hidden", view !== "graph");
    document.getElementById("mindmapOutline").classList.toggle("hidden", view !== "outline");
    renderMindMap(); if (view === "graph") setTimeout(mmFitView, 25);
  };

  function renderOutlineNode(node, kw) {
    const ns = getNodeState(node);
    const kids = getMergedChildren(node);
    const isCol = !kw && !!state.mmCollapsed[node.id];
    const b = getMMNodeBundle(node.id);
    const chips = [
      ...b.ks.slice(0, 2).map(k => makeJumpChip("knowledge", k.id, "📐", k.chapter || k.title, "jc-k")),
      b.qs.length ? `<button type="button" class="jump-chip jc-q" onclick="window._mmRelatedIds=${JSON.stringify(b.qs.map(x=>x.id))};drillMMRelated('${escHTML(ns.label).replace(/'/g,"")}')">🎯 刷原题(${b.qs.length}) →</button>` : "",
      ...b.ms.slice(0, 2).map(m => makeJumpChip("mnemonic", m.id, "⚡", m.title, "jc-m")),
      ...b.ers.slice(0, 2).map(er => makeJumpChip("errata", er.id, "🚨", er.page, "jc-er"))
    ].filter(Boolean);
    return `
      <div class="mm-item" id="mm-${node.id}">
        <div class="mm-node-card">
          <div class="mm-node-head">
            <div class="mm-node-left">
              ${kids.length ? `<button class="btn btn-sm btn-ghost" onclick="toggleMMNode('${node.id}')">${isCol ? "▸" : "▾"}</button>` : `<span>•</span>`}
              <button class="chip chip-click" onclick="cycleMMStatus('${node.id}','${ns.status}')">${MM_STATUS_LABELS[ns.status]}</button>
              <strong>${renderRichText(ns.label, { noAutoLink: true })}</strong>
            </div>
            <div>
              <button class="btn btn-sm btn-ghost" onclick="editMMNote('${node.id}')">✏️</button>
              <button class="btn btn-sm btn-ghost" onclick="addMMChild('${node.id}')">➕</button>
            </div>
          </div>
          ${chips.length ? `<div style="margin-top:9px;padding-left:24px;display:flex;gap:6px;flex-wrap:wrap">${chips.join("")}</div>` : ""}
        </div>
        ${kids.length ? `<div class="mm-branch mm-children ${isCol ? "collapsed" : ""}">${kids.map(c => renderOutlineNode(c, kw)).join("")}</div>` : ""}
      </div>
    `;
  }

  window.renderMindMap = function () {
    if (!DB.mindmaps) return;
    if (mmViewMode === "graph") renderSVGTree();
    else {
      const kw = (document.getElementById("mmSearch")?.value || "").trim().toLowerCase();
      document.getElementById("mindmapOutline").innerHTML = renderOutlineNode(DB.mindmaps[currentMMKey], kw);
    }
  };
  window.toggleMMNode = function (id) { state.mmCollapsed[id] = !state.mmCollapsed[id]; saveState(); renderMindMap(); if (mmViewMode === "graph") setTimeout(mmFitView, 25); };
  window.toggleAllMM = function (expand) {
    const root = DB.mindmaps?.[currentMMKey]; if (!root) return;
    (function walk(n, d) {
      state.mmCollapsed[n.id] = expand ? false : (d >= 1);
      getMergedChildren(n).forEach(c => walk(c, d + 1));
    })(root, 0);
    saveState(); renderMindMap(); if (mmViewMode === "graph") setTimeout(mmFitView, 25);
  };
  window.cycleMMStatus = function (id, cur) {
    const next = MM_STATUS_ORDER[(MM_STATUS_ORDER.indexOf(cur) + 1) % MM_STATUS_ORDER.length];
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { status: next });
    saveState(); renderMindMap(); if (selectedMMId === id) inspectMMNode(id);
    toast(`已切换状态为 ${MM_STATUS_LABELS[next]}`);
  };
  window.editMMNote = function (id) {
    const node = findMMNode(DB.mindmaps?.[currentMMKey], id);
    const val = prompt("编辑该导图节点备注：", node ? getNodeState(node).note : "");
    if (val === null) return;
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { note: val.trim() });
    saveState(); renderMindMap(); if (selectedMMId === id) inspectMMNode(id);
  };
  window.addMMChild = function (pid) {
    const title = prompt("输入新增子节点标题："); if (!title || !title.trim()) return;
    const note = prompt("补充一句核心要点（可留空）：") || "";
    if (!Array.isArray(state.mmCustomChildren[pid])) state.mmCustomChildren[pid] = [];
    state.mmCustomChildren[pid].push({ id: `mm-custom-${Date.now()}`, label: title.trim(), status: "active", note: note.trim(), children: [] });
    state.mmCollapsed[pid] = false; saveState(); renderMindMap(); if (mmViewMode === "graph") setTimeout(mmFitView, 25);
    toast("✨ 已新增子节点！");
  };
  window.exportMindMapMD = function () {
    const root = DB.mindmaps?.[currentMMKey]; if (!root) return;
    const lines = [];
    (function emit(n, d) {
      const ns = getNodeState(n);
      lines.push(`${d < 6 ? "#".repeat(d + 1) + " " : "  ".repeat(d - 5) + "- "}[${MM_STATUS_LABELS[ns.status]}] ${ns.label}`);
      if (ns.note) lines.push(`> ${ns.note.replace(/\n/g, "\n> ")}`);
      lines.push("");
      getMergedChildren(n).forEach(c => emit(c, d + 1));
    })(root, 0);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    a.download = `28kaoyan_${currentMMKey}_mindmap_${todayISO(0)}.md`; a.click();
    toast("📥 已导出 XMind/Markmap 标准大纲！");
  };
  window.copyMindMapSync = function () {
    const ov = Object.entries(state.mmOverrides || {}).map(([id, v]) => `- 节点 \`${id}\`: 状态=${v.status||"不变"}｜备注=${v.note||"不变"}`);
    const cu = Object.entries(state.mmCustomChildren || {}).flatMap(([pid, arr]) => (arr||[]).map(c => `- 在 \`${pid}\` 下新增「${c.label}」(${c.status}): ${c.note||""}`));
    copyToClipboard(`【28考研 · 导图同步（${todayISO(0)}）】\n${ov.concat(cu).join("\n") || "- （按我口头新要求同步）"}`, "📋 已复制导图同步指令！");
  };

  // ==================== TAB 3: UNIFIED CODEX (知识 + 图解 + 经验 + 逐句口诀) ====================
  let codexMode = "all";
  window.setCodexMode = function (mode) {
    codexMode = mode;
    document.querySelectorAll("#codexModeSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.cmode === mode));
    renderCodex();
  };

  function renderCodex() {
    const allItemsForCount = DB.knowledge.concat(DB.mnemonics, DB.experiences || []);
    renderSubPills("cSubTabs", "c", allItemsForCount);
    const sub = activeSubs.c;
    const pri = document.getElementById("cPriority").value;
    const bey = document.getElementById("cBeyondOnly").checked;
    const starOnly = document.getElementById("cStarOnly").checked;
    const kw = (document.getElementById("cSearch").value || "").trim().toLowerCase();

    const kList = (codexMode === "all" || codexMode === "knowledge") ? DB.knowledge.filter(k => {
      if (sub !== "ALL" && k.subject !== sub) return false;
      if (pri !== "ALL" && k.priority !== pri) return false;
      if (bey && !k.beyondWangdao) return false;
      if (starOnly) return false;
      const blob = `${k.chapter} ${k.title} ${k.prereqNext||""} ${(k.coreNotes||[]).join(" ")} ${k.wangdaoGap} ${k.example||""} ${k.mnemonic}`.toLowerCase();
      return !kw || blob.includes(kw);
    }) : [];

    const mList = (codexMode === "all" || codexMode === "mnemonics") ? DB.mnemonics.filter(m => {
      if (sub !== "ALL" && m.subject !== sub) return false;
      if (bey) return false;
      if (starOnly && !state.stars.m[m.id]) return false;
      const bd = (m.breakdown || []).map(b => `${b.clause} ${b.meaning}`).join(" ");
      return !kw || `${m.title} ${m.category||""} ${m.text} ${m.context||""} ${bd} ${m.example||""}`.toLowerCase().includes(kw);
    }) : [];

    const eList = (codexMode === "all" || codexMode === "experience") ? (DB.experiences || []).filter(e => {
      if (sub !== "ALL" && e.subject !== sub) return false;
      if (bey) return false;
      if (starOnly && !state.stars.e[e.id]) return false;
      return !kw || `${e.title} ${e.trigger} ${e.rule} ${e.pitfall} ${e.origin}`.toLowerCase().includes(kw);
    }) : [];

    document.getElementById("cSummary").textContent = `当前视图含：📐 图解知识 ${kList.length} ｜ ⚡ 逐句口诀 ${mList.length} ｜ 🏆 实战经验 ${eList.length}（同类已按学科合并，点击抽屉按需展开）`;

    const sections = [];
    // Group by Subject cleanly!
    const subsToShow = SUB_ORDER.filter(s => kList.some(x=>x.subject===s) || mList.some(x=>x.subject===s) || eList.some(x=>x.subject===s));

    subsToShow.forEach((s, idx) => {
      const sk = kList.filter(x => x.subject === s);
      const sm = mList.filter(x => x.subject === s);
      const se = eList.filter(x => x.subject === s);
      const cid = "cx-" + codexMode + "-" + s;
      const autoOpen = kw || subsToShow.length <= 2 || idx === 0;
      const isCol = state.groupCollapsed[cid] !== undefined ? !!state.groupCollapsed[cid] : !autoOpen;

      const kHtml = sk.map(k => {
        const curSt = getKStatus(k);
        const linkedQs = XIDX.kToQ[k.id] || [];
        const linkedMs = (XIDX.kToM[k.id] || []).map(id => XIDX.mMap[id]).filter(Boolean);
        const linkedEs = (XIDX.kToE[k.id] || []).map(id => XIDX.eMap[id]).filter(Boolean);
        const linkedErs = (XIDX.kToEr[k.id] || []).map(id => XIDX.erMap[id]).filter(Boolean);
        const mmId = XIDX.kToMM[k.id];
        const svgDiag = (DB.diagrams && DB.diagrams[k.id]) ? `<div class="diagram-box">${DB.diagrams[k.id]}</div>` : "";
        const kJumpChips = [
          linkedQs.length ? `<button type="button" class="jump-chip jc-q" onclick="pushNavHistory('📚 法典');jumpQuestionsByK('${k.id}','${k.subject}')">🎯 关联原题 (${linkedQs.length}) →</button>` : "",
          ...linkedMs.slice(0, 2).map(m => makeJumpChip("mnemonic", m.id, "⚡", m.title, "jc-m")),
          ...linkedEs.slice(0, 2).map(e => makeJumpChip("experience", e.id, "🏆", e.title, "jc-e")),
          ...linkedErs.slice(0, 2).map(er => makeJumpChip("errata", er.id, "🚨", er.page, "jc-er")),
          mmId ? makeJumpChip("mindmap", mmId, "🌳", "导图定位", "jc-mm") : ""
        ];
        return `
          <div class="codex-card" id="card-${k.id}">
            <div class="q-top">
              <div class="badges">
                <span class="chip ${k.priority==="P0"?"chip-danger":k.priority==="P1"?"chip-warn":"chip-muted"}">${k.priority}</span>
                <span class="chip chip-accent">${escHTML(k.chapter)}</span>
                ${k.beyondWangdao ? `<span class="chip chip-warn">27/28补盲</span>` : ""}
              </div>
              <select style="padding:4px 8px;border-radius:8px;border:1px solid var(--line);background:var(--glass-bg);color:var(--text);font-size:12px" onchange="setKStatus('${k.id}',this.value)">
                ${Object.entries(K_STATUS_LABELS).map(([v, l]) => `<option value="${v}" ${curSt===v?"selected":""}>${l}</option>`).join("")}
              </select>
            </div>
            <h3>${renderRichText(k.title, { noAutoLink: true })}</h3>
            ${svgDiag}
            ${renderJumpRail("🔗 关联直达", kJumpChips)}
            <details class="codex-drawer" ${kw ? "open" : ""}>
              <summary>📘 展开核心原理、前后文与 27/28 补盲（${(k.coreNotes||[]).length}要点）</summary>
              <div class="codex-drawer-body">
                ${k.prereqNext ? `<span class="codex-section-lbl">🔗 前后文脉络</span><div>${renderRichText(k.prereqNext, { selfId: k.id })}</div>` : ""}
                <span class="codex-section-lbl">📘 核心原理与易混深拆</span>
                <ul class="codex-notes-list">${(k.coreNotes || []).map(n => `<li>${renderRichText(n, { selfId: k.id })}</li>`).join("")}</ul>
                <span class="codex-section-lbl">🚀 27/28 补盲与考法深挖</span>
                <div>${renderRichText(k.wangdaoGap, { selfId: k.id })}</div>
                ${k.example ? `<span class="codex-section-lbl">🧪 典型考场实战</span><div>${renderRichText(k.example, { selfId: k.id })}</div>` : ""}
              </div>
            </details>
          </div>
        `;
      }).join("");

      const mHtml = sm.map(m => {
        const open = kw ? true : !!state.mExpanded[m.id];
        const starred = !!state.stars.m[m.id];
        const linked = Array.isArray(m.linkedIds) ? m.linkedIds : [];
        const mKs = (XIDX.mToK[m.id] || []).map(id => XIDX.kMap[id]).filter(Boolean);
        const mmId = mKs[0] ? XIDX.kToMM[mKs[0].id] : null;
        const mChips = [
          ...mKs.slice(0, 2).map(k => makeJumpChip("knowledge", k.id, "📐", k.chapter || k.title, "jc-k")),
          ...linked.slice(0, 3).map(qid => XIDX.qMap[qid] ? makeJumpChip("question", qid, "🎯", XIDX.qMap[qid].source, "jc-q") : ""),
          linked.length ? `<button type="button" class="jump-chip jc-q" onclick="pushNavHistory('📚 口诀');drillMnemonic('${m.id}')">⚔️ 连刷${linked.length}题 →</button>` : "",
          mmId ? makeJumpChip("mindmap", mmId, "🌳", "导图定位", "jc-mm") : ""
        ];
        return `
          <div class="codex-card" id="card-${m.id}">
            <div class="q-top">
              <div class="badges"><span class="chip chip-accent">⚡ 口诀 · ${escHTML(m.category||"")}</span></div>
              <div style="display:flex;gap:5px">
                <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('m','${m.id}',event)">${starred ? "★" : "☆"}</button>
                <button class="btn btn-sm btn-ghost" onclick="copyMnemonic('${m.id}')">📋</button>
              </div>
            </div>
            <h3>${escHTML(m.title)}</h3>
            <div class="m-chant">${renderRichText(m.text, { noAutoLink: true })}</div>
            ${renderJumpRail("🔗 关联直达", mChips)}
            <details class="codex-drawer" ${open ? "open" : ""}>
              <summary>🔍 点击展开上下文 + 逐句白话翻译（${(m.breakdown||[]).length}句）</summary>
              <div class="codex-drawer-body">
                ${m.context ? `<p><strong>📖 何时用：</strong>${renderRichText(m.context, { selfId: m.id })}</p>` : ""}
                <div class="m-clauses">
                  ${(m.breakdown || []).map(b => `<div class="m-clause"><strong>「${renderRichText(b.clause, { noAutoLink: true })}」</strong><div>${renderRichText(b.meaning, { selfId: m.id })}</div></div>`).join("")}
                </div>
                ${m.example ? `<p style="margin-top:8px"><strong>🧪 实战秒杀：</strong>${renderRichText(m.example, { selfId: m.id })}</p>` : ""}
              </div>
            </details>
          </div>
        `;
      }).join("");

      const eHtml = se.map(e => {
        const starred = !!state.stars.e[e.id];
        const eKs = (XIDX.eToK[e.id] || []).map(id => XIDX.kMap[id]).filter(Boolean);
        const mmId = eKs[0] ? XIDX.kToMM[eKs[0].id] : null;
        const eErs = eKs.flatMap(k => XIDX.kToEr[k.id] || []).slice(0, 2).map(id => XIDX.erMap[id]).filter(Boolean);
        const eChips = [
          ...eKs.slice(0, 2).map(k => makeJumpChip("knowledge", k.id, "📐", k.chapter || k.title, "jc-k")),
          ...eErs.map(er => makeJumpChip("errata", er.id, "🚨", er.page, "jc-er")),
          mmId ? makeJumpChip("mindmap", mmId, "🌳", "导图定位", "jc-mm") : ""
        ];
        return `
          <div class="codex-card" id="card-${e.id}">
            <div class="q-top">
              <div class="badges"><span class="chip ${e.source==="pitfall"?"chip-danger":e.source==="self"?"chip-warn":"chip-accent"}">${escHTML(e.sourceLabel)}</span></div>
              <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('e','${e.id}',event)">${starred ? "★" : "☆"}</button>
            </div>
            <h3>${renderRichText(e.title, { noAutoLink: true })}</h3>
            <div class="muted">🎯 触发：${renderRichText(e.trigger, { selfId: e.id })}</div>
            ${renderJumpRail("🔗 关联直达", eChips)}
            <details class="codex-drawer" ${kw ? "open" : ""}>
              <summary>⚡ 展开考场动作 SOP 与曾踩血泪坑</summary>
              <div class="codex-drawer-body">
                <div><strong>✅ 实战铁律：</strong><br>${renderRichText(e.rule, { selfId: e.id })}</div>
                <div style="margin-top:7px;color:var(--p0)"><strong>💣 曾踩坑：</strong>${renderRichText(e.pitfall, { selfId: e.id })}</div>
              </div>
            </details>
          </div>
        `;
      }).join("");

      const bodyCls = (codexMode === "mnemonics" || codexMode === "experience") ? "group-body grid-2" : "group-body reading-stream";
      sections.push(`
        <div class="group-box ${isCol ? "collapsed" : ""}" id="${cid}">
          <div class="group-head sub-${s}" onclick="toggleGroupBox('${cid}')">
            <div class="group-head-left">
              <span>${isCol ? "▸" : "▾"}</span>
              <span class="group-title">${SUB_LABELS[s] || s}</span>
              ${sk.length ? `<span class="chip chip-accent">📐 知识 ${sk.length}</span>` : ""}
              ${sm.length ? `<span class="chip chip-ok">⚡ 口诀 ${sm.length}</span>` : ""}
              ${se.length ? `<span class="chip chip-warn">🏆 经验 ${se.length}</span>` : ""}
            </div>
          </div>
          <div class="${bodyCls}">${kHtml}${mHtml}${eHtml}</div>
        </div>
      `);
    });

    document.getElementById("codexContainer").innerHTML = sections.join("") || `<div class="glass-card muted">当前筛选条件下暂无内容～</div>`;
  }

  window.toggleAllCodexGroups = function (expand) {
    document.querySelectorAll("#codexContainer .group-box").forEach(b => { state.groupCollapsed[b.id] = !expand; });
    saveState(); renderCodex();
  };
  window.setKStatus = function (id, val) { state.kState[id] = val; saveState(); toast("已更新知识点状态"); };
  window.copyMnemonic = function (id) {
    const m = DB.mnemonics.find(x => x.id === id);
    if (m) copyToClipboard(`${m.title}：${m.text}`, "📋 已复制口诀！");
  };
  window.drillMnemonic = function (id) {
    const m = DB.mnemonics.find(x => x.id === id);
    if (!m || !Array.isArray(m.linkedIds)) return;
    const set = new Set(m.linkedIds);
    openDrillWithPool(DB.questions.filter(q => set.has(q.id)), `⚡ 口诀联动 · ${m.title}`);
  };
  ["cPriority", "cBeyondOnly", "cStarOnly", "cSearch"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", renderCodex);
    document.getElementById(id)?.addEventListener("change", renderCodex);
  });

  // ==================== TAB 4: UNIFIED PRACTICE + SIMILAR QUESTION RECOMMENDER ====================
  let practiceMode = "bank", qGroupMode = "chapter";

  window.setPracticeMode = function (mode) {
    practiceMode = mode;
    document.querySelectorAll("#practiceSubSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.pmode === mode));
    document.getElementById("bankControls").classList.toggle("hidden", mode !== "bank");
    document.getElementById("practice-bank").classList.toggle("hidden", mode !== "bank");
    document.getElementById("practice-drill").classList.toggle("hidden", mode !== "drill");
    document.getElementById("practice-builder").classList.toggle("hidden", mode !== "builder");
    if (mode === "bank") renderQuestions();
  };

  window.setQGroupMode = function (mode) {
    qGroupMode = mode;
    document.querySelectorAll("#qGroupSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.grp === mode));
    renderQuestions();
  };

  window.jumpQuestionsByK = function (kid, sub) {
    activeSubs.q = sub; window._filterKid = kid;
    ["qPriority", "qType", "qStatus", "qErrorTag"].forEach(id => { document.getElementById(id).value = "ALL"; });
    document.getElementById("qStarOnly").checked = false; document.getElementById("qSearch").value = "";
    switchTab("practice"); setPracticeMode("bank");
  };

  function initErrorTags() {
    const counts = {};
    DB.questions.forEach(q => { counts[q.errorTag] = (counts[q.errorTag] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    document.getElementById("qErrorTag").innerHTML = `<option value="ALL">全部错因 (${sorted.length}类)</option>` +
      sorted.map(([t, c]) => `<option value="${escHTML(t)}">${escHTML(t)} (${c})</option>`).join("");
  }

  // Smart Multi-Signal Similar Question Recommender!
  const METHOD_KEYWORDS = [
    "压缩映射", "归纳", "夹逼", "反例", "渐近线", "连乘", "周期", "泰勒", "尖角", "绝对值", "极值", "罗尔",
    "格式化", "柱面", "位图", "除8", "混合索引", "隐式链接", "FAT", "inode", "SPOOLing", "单缓冲", "DMA",
    "中断", "驱动程序", "设备无关", "自映射", "页表", "CLOCK", "PV", "临界区", "补码", "移码", "小端",
    "Cache", "LRU", "流水线", "滑动窗口", "遍历", "拓扑", "散列", "排序", "TCP", "FIN", "SR", "时延"
  ];

  function findSimilarQuestions(targetQ, limit = 4) {
    const tBlob = `${targetQ.title} ${targetQ.errorTag} ${targetQ.chapter} ${targetQ.analysis}`;
    const tKws = METHOD_KEYWORDS.filter(k => tBlob.includes(k));
    const scored = [];

    DB.questions.forEach(q => {
      if (q.id === targetQ.id) return;
      let score = 0;
      const reasons = [];
      if (q.errorTag === targetQ.errorTag) { score += 45; reasons.push("同错因"); }
      if (q.knowledgeId && q.knowledgeId === targetQ.knowledgeId) { score += 40; reasons.push("同核心考点"); }
      if (q.chapter === targetQ.chapter) { score += 22; reasons.push("同章节"); }
      else if (q.subject === targetQ.subject) { score += 10; }
      if (q.qType === targetQ.qType && q.subject === targetQ.subject) { score += 12; reasons.push(`同${q.qType}`); }
      const qBlob = `${q.title} ${q.errorTag} ${q.chapter} ${q.analysis}`;
      const shared = tKws.filter(k => qBlob.includes(k));
      if (shared.length) { score += Math.min(30, shared.length * 10); reasons.push(`关联:${shared[0]}`); }
      if (score >= 22) scored.push({ q, score, reason: reasons.slice(0, 2).join(" · ") });
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  window._similarPools = {};
  function renderSimilarBlock(q, inDrill) {
    const sims = findSimilarQuestions(q, 4);
    window._similarPools[q.id] = sims.map(s => s.q.id);
    return `
      <div class="similar-box">
        <div class="similar-head">
          <span>🔁 做完顺手巩固 · 智能推荐同类/相似题</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            ${sims.length ? `<button class="btn btn-sm btn-primary" onclick="pushNavHistory();drillSimilarSet('${q.id}')">⚔️ 连刷这 ${sims.length} 道同类题</button>` : ""}
            <button class="btn btn-sm btn-glass" onclick="copyAIVariantPrompt('${q.id}')">🤖 让 AI 再出 3 道 150 分新变式</button>
          </div>
        </div>
        ${sims.length ? `
          <div class="similar-list">
            ${sims.map(s => `
              <button type="button" class="similar-chip" onclick="${inDrill ? `pushNavHistory('⚔️ 闭卷');startSingleDrill('${s.q.id}')` : `jumpTo('question','${s.q.id}',event)`}">
                <strong>${renderRichText(s.q.title, { noAutoLink: true })}</strong>
                <span>${escHTML(s.reason)} ｜ ${escHTML(s.q.source)} →</span>
              </button>
            `).join("")}
          </div>
        ` : `<div class="muted">本考点暂无库内重复题，直接点右上角让 AI 现场生成 3 道 150 分级新变式！</div>`}
      </div>
    `;
  }

  window.drillSimilarSet = function (qid) {
    const ids = new Set(window._similarPools[qid] || []);
    const baseQ = DB.questions.find(x => x.id === qid);
    const pool = DB.questions.filter(q => ids.has(q.id));
    openDrillWithPool(pool, `🔁 同类题巩固 · ${baseQ ? baseQ.errorTag : "相似题"}`);
  };

  window.copyAIVariantPrompt = function (qid) {
    const q = DB.questions.find(x => x.id === qid);
    if (!q) return;
    const msg = `【同类变式加练请求 · 150分/135+级】\n我刚做完这道题：\n- 来源：${q.source}（${SUB_LABELS[q.subject]} · ${q.chapter}）\n- 考点/错因：${q.title}（${q.errorTag}）\n- 原题干：${q.stem}\n请基于同一核心机理与易错陷阱，现场为我原创/改造 **3 道陌生外壳的 150 分级同源变式题**（1 道换皮反杀 + 1 道边界挖坑 + 1 道跨节压轴），默认**隐藏答案与解析**，等我闭卷写完拍草稿发你批改！`;
    copyToClipboard(msg, "🤖 已复制「AI 生成 3 道 150 分级同类新变式」指令，发给 AI 即可！");
  };

  function classifySourceBucket(src) {
    if (/2027年408/.test(src)) return "🚀 2027年408压轴真题";
    if (/2027年数学一/.test(src)) return "🚀 2027年数学一压轴真题";
    if (/2027王道OS/.test(src)) return "💻 2027王道OS原书错题";
    if (/强化课|大题30道/.test(src)) return "🔥 强化数列板书(38p)";
    if (/云端/.test(src)) return "☁️ 云端手写数学精批";
    if (/30页/.test(src)) return "📒 30页高数精批手册";
    return "📚 ChatGPT & 其余精选";
  }

  function getFilteredQuestions() {
    const sub = activeSubs.q;
    const pri = document.getElementById("qPriority").value;
    const qt = document.getElementById("qType").value;
    const st = document.getElementById("qStatus").value;
    const tag = document.getElementById("qErrorTag").value;
    const starOnly = document.getElementById("qStarOnly").checked;
    const kw = (document.getElementById("qSearch").value || "").trim().toLowerCase();
    return DB.questions.filter(q => {
      const info = getQInfo(q);
      if (window._filterKid && q.knowledgeId !== window._filterKid) return false;
      if (sub !== "ALL" && q.subject !== sub) return false;
      if (pri !== "ALL" && q.priority !== pri) return false;
      if (qt !== "ALL" && q.qType !== qt) return false;
      if (st !== "ALL" && info.status !== st) return false;
      if (tag !== "ALL" && q.errorTag !== tag) return false;
      if (starOnly && !state.stars.q[q.id]) return false;
      return !kw || `${q.source} ${q.chapter} ${q.title} ${q.stem} ${(q.options||[]).join(" ")} ${q.errorTag} ${q.myMistake} ${q.analysis}`.toLowerCase().includes(kw);
    });
  }

  window._groupDrills = {};
  function renderQuestions() {
    renderSubPills("qSubTabs", "q", DB.questions);
    const list = getFilteredQuestions();
    const kidNote = window._filterKid ? ` · 已按知识节点过滤 <button class="btn btn-sm btn-ghost" onclick="window._filterKid=null;renderQuestions()">✕ 清除</button>` : "";
    document.getElementById("qSummary").innerHTML = `共筛选出 <strong>${list.length}</strong> / ${DB.questions.length} 道正统试卷公式完整原题${kidNote}`;

    const groups = new Map();
    list.forEach(q => {
      let gKey, gTitle;
      if (qGroupMode === "chapter") { gKey = `${q.subject}||${q.chapter}`; gTitle = `${SUB_LABELS[q.subject]} · ${q.chapter}`; }
      else if (qGroupMode === "qType") { gKey = `type||${q.qType}`; gTitle = `🏷️ ${q.qType}`; }
      else if (qGroupMode === "errorTag") { gKey = `err||${q.errorTag}`; gTitle = `🎯 ${q.errorTag}`; }
      else { const b = classifySourceBucket(q.source); gKey = `src||${b}`; gTitle = b; }
      if (!groups.has(gKey)) groups.set(gKey, { key: gKey, subject: q.subject, title: gTitle, items: [] });
      groups.get(gKey).items.push(q);
    });

    const el = document.getElementById("questionGroups");
    if (!groups.size) { el.innerHTML = `<div class="glass-card muted">当前筛选条件下暂无题目～</div>`; return; }

    const kw = (document.getElementById("qSearch").value || "").trim();
    const arr = Array.from(groups.values());
    if (qGroupMode === "errorTag" || qGroupMode === "qType") arr.sort((a, b) => b.items.length - a.items.length);

    window._groupDrills = {};
    el.innerHTML = arr.map((g, gi) => {
      const cid = "qg-" + qGroupMode + "-" + gi;
      const autoExpand = kw || window._filterKid || arr.length <= 2 || gi < 1;
      const isCol = state.groupCollapsed[cid] !== undefined ? !!state.groupCollapsed[cid] : !autoExpand;
      const mast = g.items.filter(x => getQInfo(x).status === "mastered").length;
      window._groupDrills[cid] = { title: g.title, ids: g.items.map(x => x.id) };
      return `
        <div class="group-box ${isCol ? "collapsed" : ""}" id="${cid}">
          <div class="group-head sub-${g.subject}" onclick="toggleGroupBox('${cid}')">
            <div class="group-head-left">
              <span>${isCol ? "▸" : "▾"}</span>
              <span class="group-title">${escHTML(g.title)}</span>
              <span class="chip chip-muted">${g.items.length} 题</span>
              <span class="chip chip-ok">销号 ${mast}/${g.items.length}</span>
            </div>
            <div onclick="event.stopPropagation()"><button class="btn btn-sm btn-primary" onclick="startGroupDrill('${cid}')">⚔️ 专刷本组</button></div>
          </div>
          <div class="group-body">${g.items.map(q => renderQuestionCard(q)).join("")}</div>
        </div>
      `;
    }).join("");
  }

  function buildQuestionJumpRail(q) {
    const k = q.knowledgeId ? XIDX.kMap[q.knowledgeId] : null;
    const ms = DB.mnemonics.filter(m => (m.linkedIds || []).includes(q.id));
    if (!ms.length && k) (XIDX.kToM[k.id] || []).slice(0, 1).forEach(id => { if (XIDX.mMap[id]) ms.push(XIDX.mMap[id]); });
    const ers = Object.entries(ER_TO_Q).filter(([, qids]) => qids.includes(q.id)).map(([erid]) => XIDX.erMap[erid]).filter(Boolean);
    if (!ers.length && k) (XIDX.kToEr[k.id] || []).slice(0, 1).forEach(id => { if (XIDX.erMap[id]) ers.push(XIDX.erMap[id]); });
    const es = k ? (XIDX.kToE[k.id] || []).slice(0, 1).map(id => XIDX.eMap[id]).filter(Boolean) : [];
    const mmId = k ? XIDX.kToMM[k.id] : null;

    const chips = [
      k ? makeJumpChip("knowledge", k.id, "📐", k.chapter || k.title, "jc-k") : "",
      ...ms.slice(0, 1).map(m => makeJumpChip("mnemonic", m.id, "⚡", m.title, "jc-m")),
      ...es.map(e => makeJumpChip("experience", e.id, "🏆", e.title, "jc-e")),
      ...ers.slice(0, 1).map(er => makeJumpChip("errata", er.id, "🚨", er.page, "jc-er")),
      mmId ? makeJumpChip("mindmap", mmId, "🌳", "导图定位", "jc-mm") : ""
    ];
    return renderJumpRail("🔗 溯源直达", chips);
  }

  function buildQuestionDiagramFold(q, defaultOpen) {
    const diag = q.knowledgeId && DB.diagrams?.[q.knowledgeId];
    if (!diag) return "";
    const k = XIDX.kMap[q.knowledgeId];
    return `
      <details class="q-diag-fold" ${defaultOpen ? "open" : ""}>
        <summary>🖼️ 核心机理图解（${escHTML(k ? k.chapter : "图解速览")} · 点击收起/展开）</summary>
        <div class="diagram-box">${diag}</div>
      </details>
    `;
  }

  function renderQuestionCard(q) {
    const info = getQInfo(q);
    const starred = !!state.stars.q[q.id];
    const optsHtml = Array.isArray(q.options) && q.options.length
      ? `<div class="q-options-static">${q.options.map(o => `<div class="q-opt-line">${renderRichText(o, { noAutoLink: true })}</div>`).join("")}</div>` : "";
    const openDiag = q.subject === "Math1" || ["综合大题", "证明", "代码"].includes(q.qType);
    return `
      <div class="q-card" id="card-${q.id}">
        <div class="q-top">
          <div class="badges">
            <span class="chip ${q.priority==="P0"?"chip-danger":q.priority==="P1"?"chip-warn":"chip-muted"}">${q.priority}</span>
            <span class="chip chip-accent">${escHTML(q.qType)} · ${escHTML(q.errorTag)}</span>
            <span class="chip ${info.status==="mastered"?"chip-ok":"chip-muted"}">${Q_STATUS_LABELS[info.status]}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="muted">${escHTML(q.source)}</span>
            <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('q','${q.id}',event)">${starred ? "★" : "☆"}</button>
          </div>
        </div>
        <div class="q-stem">${renderRichText(q.stem, { selfId: q.id })}</div>
        ${optsHtml}
        <div id="ans-${q.id}" class="solution-panel hidden">
          <div class="q-mistake"><div class="band-title" style="color:var(--p0)">⚠️ 原错与警示</div>${renderRichText(q.myMistake, { selfId: q.id })}</div>
          <div class="q-answer-band"><div class="band-title" style="color:var(--ok)">✅ 标准答案</div>${renderRichText(q.answer, { selfId: q.id })}</div>
          <div class="q-analysis-band"><div class="band-title" style="color:var(--accent)">💡 逐步推导与核心解析</div>${renderRichText(q.analysis, { selfId: q.id })}</div>
          ${buildQuestionDiagramFold(q, openDiag)}
          ${buildQuestionJumpRail(q)}
          ${renderSimilarBlock(q)}
        </div>
        <div class="q-actions">
          <button class="btn btn-sm btn-glass" onclick="toggleAns('${q.id}')">👁️ 答案/解析 &amp; 同类题</button>
          <button class="btn btn-sm btn-primary" onclick="startSingleDrill('${q.id}')">⚔️ 闭卷单刷</button>
          ${q.knowledgeId ? `<button class="btn btn-sm btn-ghost" onclick="jumpTo('knowledge','${q.knowledgeId}',event)">📐 溯源知识 →</button>` : ""}
          <button class="btn btn-sm btn-ok" onclick="rateQuestion('${q.id}','pass',true)">✅ 独立对</button>
          <button class="btn btn-sm btn-warn" onclick="rateQuestion('${q.id}','understand',true)">🟡 看懂=0分</button>
          <button class="btn btn-sm btn-danger" onclick="rateQuestion('${q.id}','fail',true)">❌ 卡壳</button>
        </div>
      </div>
    `;
  }

  window.toggleAns = function (id) { document.getElementById("ans-" + id)?.classList.toggle("hidden"); };
  window.printExamSheet = function () {
    const list = getFilteredQuestions().slice(0, 25);
    if (!list.length) { toast("当前筛选没有可打印的题目～"); return; }
    document.getElementById("printSheet").innerHTML = `
      <h2 style="text-align:center;margin:0 0 6pt">28考研 · 11408 闭卷自测模拟卷（${todayISO(0)}）</h2>
      <p style="text-align:center;font-size:9.5pt;margin:0 0 14pt">共 ${list.length} 题 · 严守闭卷铁律，不翻书不看答案</p>
      ${list.map((q, i) => `
        <div class="print-q">
          <h4>${i + 1}. [${escHTML(q.source)} · ${escHTML(q.qType)}]</h4>
          <div>${renderRichText(q.stem, { noAutoLink: true })}</div>
          ${(q.options || []).length ? `<div style="margin-top:4pt">${q.options.map(o => `<div>${renderRichText(o, { noAutoLink: true })}</div>`).join("")}</div>` : `<div style="height:56pt"></div>`}
        </div>
      `).join("")}
    `;
    window.print();
  };

  ["qPriority", "qType", "qStatus", "qErrorTag", "qStarOnly", "qSearch"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", () => { window._filterKid = null; renderQuestions(); });
    document.getElementById(id)?.addEventListener("change", () => { window._filterKid = null; renderQuestions(); });
  });

  // ==================== DRILL ENGINE (WITH SIMILAR QUESTIONS RIGHT AFTER ANSWERING!) ====================
  let drillDeck = [], drillIdx = 0, drillStats = { pass: 0, understand: 0, fail: 0 }, timerSec = 0, timerHandle = null;
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function openDrillWithPool(pool, name) {
    if (!pool.length) { toast("该分组当前暂无题目～"); return; }
    switchTab("practice"); setPracticeMode("drill");
    drillDeck = pool; drillIdx = 0; drillStats = { pass: 0, understand: 0, fail: 0 }; timerSec = 0;
    clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      timerSec++;
      document.getElementById("timerText").textContent = `${String(Math.floor(timerSec/60)).padStart(2,"0")}:${String(timerSec%60).padStart(2,"0")}`;
    }, 1000);
    document.getElementById("drillDeckName").textContent = name;
    document.getElementById("drillStage").classList.remove("hidden");
    document.getElementById("drillDone").classList.add("hidden");
    renderDrillCard();
    document.getElementById("drillStage").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  window.startGroupDrill = function (cid) {
    const info = window._groupDrills[cid]; if (!info) return;
    const set = new Set(info.ids);
    openDrillWithPool(DB.questions.filter(q => set.has(q.id)), `⚔️ ${info.title}`);
  };
  window.startSingleDrill = function (qid) {
    const q = DB.questions.find(x => x.id === qid);
    if (q) openDrillWithPool([q], `🎯 单题精练 · ${q.source}`);
  };
  window.startFilteredDrill = function () { openDrillWithPool(getFilteredQuestions(), "🎯 自定义筛选闭卷"); };
  window.drillTopError = function (idx) {
    const tag = (window._topErrorTags || [])[idx];
    if (tag) openDrillWithPool(DB.questions.filter(q => q.errorTag === tag), `🎯 错因狙击 · ${tag}`);
  };
  window.startPresetDrill = function (preset) {
    const today = todayISO(0), all = DB.questions;
    const map = {
      p0: [shuffle(all.filter(q => q.priority === "P0" && getQInfo(q).status !== "mastered")).slice(0, 10), "🔥 全科 P0 核弹突击"],
      os_err: [shuffle(all.filter(q => q.subject === "OS" && getQInfo(q).status === "error")).slice(0, 15), "💻 OS 错题互动回马枪"],
      math1: [all.filter(q => q.subject === "Math1"), "🧮 数一红牌与强化数列"],
      "27_826": [all.filter(q => /2027|826|自映射|滑窗|临界区/.test(q.source + q.title)), "🚀 27真题+清华826压轴"],
      synthesis: [all.filter(q => ["综合大题", "证明", "代码"].includes(q.qType)), "🧱 综合大题与证明破冰"],
      due: [all.filter(q => { const i = getQInfo(q); return i.status !== "mastered" && i.nextReview && i.nextReview <= today; }), "⏰ 7天到期复测"],
      starred: [all.filter(q => !!state.stars.q[q.id]), "⭐ 我的标星精选组"]
    };
    const [pool, name] = map[preset] || [[], ""];
    openDrillWithPool(pool, name);
  };

  function renderDrillCard() {
    if (drillIdx >= drillDeck.length) {
      clearInterval(timerHandle);
      document.getElementById("drillStage").classList.add("hidden");
      const done = document.getElementById("drillDone");
      done.classList.remove("hidden");
      done.innerHTML = `
        <h3>🏁 本轮闭卷验收完成！</h3>
        <p class="muted">用时 ${document.getElementById("timerText").textContent} · 独立对 <strong>${drillStats.pass}</strong> · 看懂0分 <strong>${drillStats.understand}</strong> · 卡壳 <strong>${drillStats.fail}</strong></p>
        <div class="sync-actions" style="margin-top:10px">
          <button class="btn btn-primary" onclick="copySyncMarkdown()">📋 复制战报给 AI</button>
          <button class="btn btn-glass" onclick="switchTab('dashboard')">📊 回概览看进度环</button>
        </div>
      `;
      return;
    }
    const q = drillDeck[drillIdx];
    const hasOpts = Array.isArray(q.options) && q.options.length > 0;
    const starred = !!state.stars.q[q.id];
    document.getElementById("drillProgress").textContent = `第 ${drillIdx + 1} / ${drillDeck.length} 题`;
    document.getElementById("drillCardBody").innerHTML = `
      <div class="q-top">
        <div class="badges">
          <span class="chip ${q.priority==="P0"?"chip-danger":"chip-accent"}">${q.priority} · ${SUB_LABELS[q.subject]}</span>
          <span class="chip chip-muted">${escHTML(q.source)}</span>
        </div>
        <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('q','${q.id}',event);renderDrillCard()">${starred ? "★ 已标星" : "☆ 标星"}</button>
      </div>
      <div class="q-stem" style="font-size:14.4px">${renderRichText(q.stem, { noAutoLink: true })}</div>
      ${hasOpts ? `
        <div class="drill-opts" id="drillOpts">${q.options.map((o, i) => `<button class="opt-btn" onclick="pickDrillOption(${i})">${renderRichText(o, { noAutoLink: true })}</button>`).join("")}</div>
        <div id="optFeedback" class="opt-feedback hidden"></div>
      ` : `<p class="muted">先闭卷在草稿纸上独立写完，再点下方揭晓核对！</p>`}
      <button id="revealBtn" class="btn btn-primary" onclick="revealDrill()">👁️ ${hasOpts ? "跳过选项查看标答" : "揭晓标答与同类题推荐"}</button>
      <div id="drillReveal" class="solution-panel hidden">
        <div class="q-mistake"><div class="band-title" style="color:var(--p0)">⚠️ 上次踩坑（${escHTML(q.errorTag)}）</div>${renderRichText(q.myMistake, { selfId: q.id })}</div>
        <div class="q-answer-band"><div class="band-title" style="color:var(--ok)">✅ 标准答案</div>${renderRichText(q.answer, { selfId: q.id })}</div>
        <div class="q-analysis-band"><div class="band-title" style="color:var(--accent)">💡 逐步推导与核心解析</div>${renderRichText(q.analysis, { selfId: q.id })}</div>
        ${buildQuestionDiagramFold(q, true)}
        <div class="drill-rate-row">
          <button class="btn btn-ok" onclick="nextDrill('pass')">✅ 独立一次对 (+7天)</button>
          <button class="btn btn-warn" onclick="nextDrill('understand')">🟡 看解析才懂 (记0分)</button>
          <button class="btn btn-danger" onclick="nextDrill('fail')">❌ 卡壳/又错 (标重灾)</button>
        </div>
        ${buildQuestionJumpRail(q)}
        ${renderSimilarBlock(q, true)}
      </div>
    `;
  }

  window.pickDrillOption = function (idx) {
    const q = drillDeck[drillIdx];
    const btns = document.querySelectorAll("#drillOpts .opt-btn");
    const ansMatch = String(q.answer || "").trim().match(/^([A-D])/i);
    const correctLetter = ansMatch ? ansMatch[1].toUpperCase() : "";
    const pickedLetter = ((q.options || [])[idx] || "").trim().match(/^([A-D])/i)?.[1]?.toUpperCase() || String.fromCharCode(65 + idx);
    btns.forEach((b, i) => {
      b.disabled = true;
      const l = ((q.options || [])[i] || "").trim().match(/^([A-D])/i)?.[1]?.toUpperCase() || String.fromCharCode(65 + i);
      if (l === correctLetter) b.classList.add("opt-correct");
      else if (i === idx && pickedLetter !== correctLetter) b.classList.add("opt-wrong");
    });
    const fb = document.getElementById("optFeedback");
    fb.classList.remove("hidden");
    const ok = correctLetter && pickedLetter === correctLetter;
    fb.className = `opt-feedback ${ok ? "ok" : "bad"}`;
    fb.textContent = ok ? `🎉 选对啦（${pickedLetter}）！确认不是蒙的就点下方独立做对，还可以顺手刷下面推荐的同类题！` : `💥 选了 ${pickedLetter}，标答是 ${correctLetter || q.answer}——按铁律记 0 分，建议立刻刷下方同类题反杀！`;
    revealDrill();
  };
  window.revealDrill = function () { document.getElementById("revealBtn")?.classList.add("hidden"); document.getElementById("drillReveal")?.classList.remove("hidden"); };
  window.nextDrill = function (res) { drillStats[res]++; rateQuestion(drillDeck[drillIdx].id, res, false); drillIdx++; renderDrillCard(); };

  window.rateQuestion = function (qid, result, rerenderList = false) {
    const prev = state.qState[qid] || { passCount: 0 };
    const now = todayISO(0);
    if (result === "pass") {
      const pc = (prev.passCount || 0) + 1;
      state.qState[qid] = { status: pc >= 2 ? "mastered" : "review7", passCount: pc, lastAttempt: now, nextReview: pc >= 2 ? null : todayISO(7) };
      toast(pc >= 2 ? "🏆 两次独立通关，正式销号！" : "✅ 已排入 7 天复测队列！");
    } else if (result === "understand") {
      state.qState[qid] = { status: "pending", passCount: 0, lastAttempt: now, nextReview: todayISO(1) };
      toast("🟡 按铁律记 0 分，明日回马枪！");
    } else {
      state.qState[qid] = { status: "error", passCount: 0, lastAttempt: now, nextReview: todayISO(1) };
      toast("🔴 已标重灾，优先突击！");
    }
    state.attempts.push({ qid, result, date: new Date().toISOString() });
    saveState();
    if (rerenderList) renderQuestions();
    renderDashboard();
  };

  // ==================== EXAM PROMPTS & ICS ====================
  let selectedExamMode = "chapter";
  const EXAM_MODE_SPECS = {
    chapter: { name: "📘 章节封箱测 (40min)", desc: "40% 概念反例与前提陷阱 + 60% 本章压轴计算证明（150分/135+标准）" },
    weekly: { name: "⚔️ 每周闭卷周测 (90min)", desc: "30% 本周错题换皮反杀 + 40% 张宇8/李艳芳3/Last_Gift/清华826改造 + 30% 跨节查漏补缺" },
    deep150: { name: "🔥 专题深挖拔高满分测 (120min)", desc: "全卷无送分题：大数赛(CMC)/Last_Gift/清华826/CSAPP 底层硬核建模" },
    monthly: { name: "🏆 月度全真模拟考 (180min)", desc: "3 小时全真题量与 27 级难度体检，输出能力体检单" },
    predict28: { name: "🔮 28命题趋势预测测", desc: "27新风向（微内核/COW/NPU/自映射/滑窗/Hessian=0）+ 28大纲陌生建模" }
  };
  window.selectExamMode = function (m) { selectedExamMode = m; document.querySelectorAll("#examModeGrid .exam-mode-card").forEach(b => b.classList.toggle("active", b.dataset.exam === m)); };
  window.copyWeeklyExamPrompt = function () {
    const recent = (state.dailyLogs || []).slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-7)
      .map(l => `- ${l.date} (${l.hours}h): 数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]`).join("\n") || "- （请我口头补充本周进度）";
    copyToClipboard(`【每周闭卷周测 · 150分/135+高难领卷（${todayISO(0)}）】\n本周实绩：\n${recent}\n请按 30% 换皮错题 + 40% 高难改造 + 30% 概念反例建模出限时 90min 无答案闭卷卷！`, "📋 已复制 150 分级周测领卷指令！");
  };
  window.copyCustomExamPrompt = function () {
    const spec = EXAM_MODE_SPECS[selectedExamMode] || EXAM_MODE_SPECS.chapter;
    const sub = document.getElementById("examSubjectSel").value;
    const topic = document.getElementById("examTopicInput").value.trim() || "按最新进度自动匹配";
    const prompt = `【出卷指令 · ${spec.name}（${todayISO(0)}）】\n- 科目：${sub}\n- 范围：${topic}\n- 配方：${spec.desc}\n请直接输出【无答案闭卷试卷】（附分值与限时），等我写完拍草稿发你扣步骤分！`;
    const pre = document.getElementById("examPromptPreview");
    if (pre) { pre.textContent = prompt; pre.classList.remove("hidden"); }
    copyToClipboard(prompt, "📋 已复制定制出卷指令！");
  };
  window.downloadCalendarICS = function () {
    const ics = [
      "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Kaoyan28//Reminders//CN","CALSCALE:GREGORIAN",
      "BEGIN:VEVENT","UID:k28-fri@zaichek","DTSTART;TZID=Asia/Shanghai:20270101T210000","DTEND;TZID=Asia/Shanghai:20270101T211500","RRULE:FREQ=WEEKLY;BYDAY=FR","SUMMARY:⚠️明天周测！打开28考研领150分级周测卷","END:VEVENT",
      "BEGIN:VEVENT","UID:k28-sat@zaichek","DTSTART;TZID=Asia/Shanghai:20270102T090000","DTEND;TZID=Asia/Shanghai:20270102T103000","RRULE:FREQ=WEEKLY;BYDAY=SA","SUMMARY:⚔️28考研闭卷周测开考(90min)","END:VEVENT",
      "BEGIN:VEVENT","UID:k28-day@zaichek","DTSTART;TZID=Asia/Shanghai:20261231T220000","DTEND;TZID=Asia/Shanghai:20261231T221500","RRULE:FREQ=DAILY","SUMMARY:📝30秒打卡 & 清7天到期复测","END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" })); a.download = "28kaoyan_reminders.ics"; a.click();
    toast("📅 已导出手机日历提醒文件！");
  };

  // ==================== TAB 5: SLEEK COLLAPSIBLE ERRATA ====================
  window.renderErrata = function () {
    renderSubPills("erSubTabs", "er", DB.errata);
    const sub = activeSubs.er;
    const unfixed = document.getElementById("erUnfixedOnly")?.checked;
    const kw = (document.getElementById("erSearch")?.value || "").trim().toLowerCase();
    const done = DB.errata.filter(e => state.errataDone[e.id]).length;
    document.getElementById("errataProgressText").textContent = `已订正 ${done} / ${DB.errata.length}`;
    document.getElementById("errataBadge").textContent = DB.errata.length - done;

    const list = DB.errata.filter(e => {
      if (sub !== "ALL" && e.subject !== sub) return false;
      if (unfixed && state.errataDone[e.id]) return false;
      return !kw || `${e.page} ${e.severity} ${e.context||""} ${e.wrong} ${e.whyWrong||""} ${e.fix}`.toLowerCase().includes(kw);
    });
    document.getElementById("errataList").innerHTML = list.map((e, i) => {
      const checked = !!state.errataDone[e.id];
      const erKs = (XIDX.erToK[e.id] || []).map(id => XIDX.kMap[id]).filter(Boolean);
      const erQs = (ER_TO_Q[e.id] || []).map(id => XIDX.qMap[id]).filter(Boolean);
      const erMs = erKs.flatMap(k => XIDX.kToM[k.id] || []).slice(0, 1).map(id => XIDX.mMap[id]).filter(Boolean);
      const mmId = erKs[0] ? XIDX.kToMM[erKs[0].id] : null;
      const erChips = [
        ...erKs.slice(0, 2).map(k => makeJumpChip("knowledge", k.id, "📐", k.chapter || k.title, "jc-k")),
        ...erQs.slice(0, 3).map(q => makeJumpChip("question", q.id, "🎯", q.source, "jc-q")),
        ...erMs.map(m => makeJumpChip("mnemonic", m.id, "⚡", m.title, "jc-m")),
        mmId ? makeJumpChip("mindmap", mmId, "🌳", "导图定位", "jc-mm") : ""
      ];
      return `
        <div class="errata-item ${checked ? "fixed" : ""}" id="card-${e.id}">
          <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleErrata('${e.id}', this.checked)" />
          <details class="errata-details" ${(!checked && i < 2) || kw ? "open" : ""}>
            <summary>
              <div class="badges"><span class="chip chip-danger">${escHTML(e.severity)}</span><span class="chip chip-accent">${SUB_LABELS[e.subject]} · ${escHTML(e.page)}</span></div>
              <div class="errata-summary-line">▸ ${renderRichText(e.wrong.split("\n")[0], { noAutoLink: true })}</div>
            </summary>
            <div class="errata-body">
              ${renderJumpRail("🔗 关联直达", erChips)}
              ${erKs[0] && DB.diagrams?.[erKs[0].id] ? `<details class="q-diag-fold"><summary>🖼️ 展开对应核心机理图解（${escHTML(erKs[0].chapter)}）</summary><div class="diagram-box">${DB.diagrams[erKs[0].id]}</div></details>` : ""}
              ${e.context ? `<div class="errata-ctx"><strong>📖 原书/板书上下文：</strong><br>${renderRichText(e.context, { selfId: e.id })}</div>` : ""}
              <div class="errata-wrong"><strong>❌ 原错/印反：</strong><br>${renderRichText(e.wrong, { selfId: e.id })}</div>
              ${e.whyWrong ? `<div class="errata-why"><strong>💣 底层原理：</strong><br>${renderRichText(e.whyWrong, { selfId: e.id })}</div>` : ""}
              <div class="errata-fix"><strong>✅ 红笔改法：</strong><br>${renderRichText(e.fix, { selfId: e.id })}</div>
            </div>
          </details>
        </div>
      `;
    }).join("") || `<div class="muted">没有匹配的排雷项～</div>`;
  };
  window.toggleErrata = function (id, val) { state.errataDone[id] = val; saveState(); renderErrata(); renderDashboard(); };

  // ==================== CATEGORIZED GLOBAL SEARCH MODAL ====================
  window.openGlobalSearch = function () {
    document.getElementById("searchModal").classList.remove("hidden");
    const inp = document.getElementById("globalSearchInput");
    inp.focus(); inp.select(); runGlobalSearch();
  };
  window.closeGlobalSearch = function () { document.getElementById("searchModal").classList.add("hidden"); };
  window.fillSearch = function (kw) { const inp = document.getElementById("globalSearchInput"); inp.value = kw; inp.focus(); runGlobalSearch(); };

  window.runGlobalSearch = function () {
    const kw = (document.getElementById("globalSearchInput").value || "").trim().toLowerCase();
    const out = document.getElementById("globalSearchResults");
    if (!kw) { out.innerHTML = `<div class="muted">点上方热门标签或输入关键词，一秒横搜 142 原题 + 39 知识 + 19 口诀 + 22 经验 + 17 排雷 + 双科导图～</div>`; return; }

    const buckets = [
      { label: "🎯 完整原题", items: [] },
      { label: "📚 知识法典（知识 / 口诀 / 经验）", items: [] },
      { label: "🚨 红笔排雷", items: [] },
      { label: "🌳 思维导图节点", items: [] }
    ];
    DB.questions.forEach(q => {
      if (`${q.source} ${q.chapter} ${q.title} ${q.stem} ${q.errorTag}`.toLowerCase().includes(kw))
        buckets[0].items.push({ tab: "practice", id: q.id, title: `${q.source} · ${q.title}`, sub: `${SUB_LABELS[q.subject]} · ${q.errorTag}` });
    });
    DB.knowledge.forEach(k => {
      if (`${k.chapter} ${k.title} ${k.wangdaoGap} ${(k.coreNotes||[]).join(" ")}`.toLowerCase().includes(kw))
        buckets[1].items.push({ tab: "codex", cmode: "knowledge", id: k.id, title: `📐 ${k.title}`, sub: `${SUB_LABELS[k.subject]} · ${k.chapter}` });
    });
    DB.mnemonics.forEach(m => {
      if (`${m.title} ${m.text} ${m.context||""}`.toLowerCase().includes(kw))
        buckets[1].items.push({ tab: "codex", cmode: "mnemonics", id: m.id, title: `⚡ ${m.title}`, sub: m.text.slice(0, 70) });
    });
    (DB.experiences || []).forEach(e => {
      if (`${e.title} ${e.rule} ${e.trigger}`.toLowerCase().includes(kw))
        buckets[1].items.push({ tab: "codex", cmode: "experience", id: e.id, title: `🏆 ${e.title}`, sub: e.sourceLabel });
    });
    DB.errata.forEach(e => {
      if (`${e.page} ${e.wrong} ${e.fix} ${e.context||""}`.toLowerCase().includes(kw))
        buckets[2].items.push({ tab: "errata", id: e.id, title: e.page, sub: e.wrong.slice(0, 78) });
    });
    if (DB.mindmaps) {
      ["math1", "cs408"].forEach(mk => {
        (function walk(n) {
          if (!n) return;
          const ns = getNodeState(n);
          if (`${ns.label} ${ns.note}`.toLowerCase().includes(kw))
            buckets[3].items.push({ tab: "mindmap", mmKey: mk, id: n.id, title: ns.label, sub: (ns.note || "").slice(0, 78) });
          getMergedChildren(n).forEach(walk);
        })(DB.mindmaps[mk]);
      });
    }

    const flat = [];
    let html = "";
    buckets.forEach(b => {
      if (!b.items.length) return;
      html += `<div class="sr-group-title">${b.label}（${b.items.length}）</div>`;
      b.items.slice(0, 8).forEach(it => {
        const idx = flat.length; flat.push(it);
        html += `<div class="sr-item" onclick="jumpSearchHit(${idx})"><strong>${renderRichText(it.title, { noAutoLink: true })}</strong><span>${renderRichText(it.sub, { noAutoLink: true })}</span></div>`;
      });
    });
    window._searchFlat = flat;
    out.innerHTML = html || `<div class="muted">没搜到「${escHTML(kw)}」，换个词试试～</div>`;
  };

  window.jumpSearchHit = function (idx) {
    const h = (window._searchFlat || [])[idx]; if (!h) return;
    closeGlobalSearch();
    if (h.tab === "practice") jumpTo("question", h.id);
    else if (h.tab === "codex") jumpTo(h.cmode === "mnemonics" ? "mnemonic" : h.cmode === "experience" ? "experience" : "knowledge", h.id);
    else if (h.tab === "errata") jumpTo("errata", h.id);
    else if (h.tab === "mindmap") jumpTo("mindmap", h.id);
  };

  // ==================== FOCUS TIMER & SYNC MODALS ====================
  let focusTargetSec = 2400, focusRemainSec = 2400, focusElapsedSec = 0, focusRunning = false, focusTick = null;
  function renderFocusClock() {
    document.getElementById("focusClock").textContent = `${String(Math.floor(focusRemainSec/60)).padStart(2,"0")}:${String(focusRemainSec%60).padStart(2,"0")}`;
    document.getElementById("focusElapsedHint").textContent = `本次已专注 ${(focusElapsedSec/60).toFixed(1)} 分钟（${(focusElapsedSec/3600).toFixed(2)} 小时）`;
    document.getElementById("focusStartBtn").textContent = focusRunning ? "⏸️ 暂停" : "▶️ 开始计时";
  }
  window.openFocusTimer = function (min) { document.getElementById("timerModal").classList.remove("hidden"); if (min) setFocusPreset(min); else renderFocusClock(); };
  window.closeFocusTimer = function () { document.getElementById("timerModal").classList.add("hidden"); };
  window.setFocusPreset = function (min) { clearInterval(focusTick); focusRunning = false; focusTargetSec = min * 60; focusRemainSec = focusTargetSec; renderFocusClock(); };
  window.toggleFocusRun = function () {
    if (focusRunning) { clearInterval(focusTick); focusRunning = false; renderFocusClock(); }
    else { focusRunning = true; focusTick = setInterval(() => { focusElapsedSec++; if (focusRemainSec > 0) focusRemainSec--; renderFocusClock(); if (focusRemainSec === 0) { clearInterval(focusTick); focusRunning = false; renderFocusClock(); toast("⏰ 倒计时到！可一键累加入打卡！"); } }, 1000); renderFocusClock(); }
  };
  window.resetFocusTimer = function () { clearInterval(focusTick); focusRunning = false; focusRemainSec = focusTargetSec; renderFocusClock(); };
  window.commitFocusToLog = function () {
    const addH = Math.round((focusElapsedSec / 3600) * 10) / 10;
    if (addH <= 0) { toast("还没开始计时呢，专注几分钟再累加呀~"); return; }
    const inp = document.getElementById("logHours"); inp.value = ((parseFloat(inp.value) || 0) + addH).toFixed(1);
    focusElapsedSec = 0; closeFocusTimer(); switchTab("dashboard"); toast(`✅ 已累加 +${addH} 小时至今日打卡！`);
  };

  window.openSyncModal = function () { document.getElementById("syncModal").classList.remove("hidden"); };
  window.closeSyncModal = function () { document.getElementById("syncModal").classList.add("hidden"); };
  window.exportSnapshot = function () {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" }));
    a.download = `28kaoyan_progress_${todayISO(0)}.json`; a.click(); toast("📥 已导出进度快照！");
  };
  window.copySyncMarkdown = function () {
    const fixed = DB.errata.filter(e => state.errataDone[e.id]).length;
    const mastered = DB.questions.filter(q => getQInfo(q).status === "mastered").length;
    const logs = (state.dailyLogs || []).slice(-7).map(l => `- ${l.date} (${l.hours}h): 数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]`).join("\n") || "- 暂无打卡";
    const md = `【28考研同步汇报 · ${todayISO(0)}】\n- 累计独立闭卷提交：${state.attempts.length}（销号 ${mastered} 题）｜红笔改书：${fixed}/${DB.errata.length}\n- 近 7 天打卡：\n${logs}\n请同步更新到 Zaichek/kaoyan-11408-hub！`;
    const pre = document.getElementById("syncPreview"); if (pre) { pre.textContent = md; pre.classList.remove("hidden"); }
    copyToClipboard(md, "📋 已复制同步汇报！");
  };
  document.getElementById("importFile")?.addEventListener("change", (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { state = Object.assign(defaultState(), JSON.parse(r.result).state || JSON.parse(r.result)); saveState(); initHeader(); renderDashboard(); renderCodex(); renderQuestions(); renderErrata(); toast("✅ 导入成功！"); } catch (e) { toast("JSON 无效"); } };
    r.readAsText(f);
  });
  window.resetProgress = function () {
    if (!confirm("确定重置本地闭卷、标星、导图自定义与打卡记录吗？")) return;
    state = Object.assign(defaultState(), { themePreset: state.themePreset, glassAlpha: state.glassAlpha, customWallpaper: state.customWallpaper, wallOpacity: state.wallOpacity });
    saveState(); renderDashboard(); renderMindMap(); renderCodex(); renderQuestions(); renderErrata(); toast("已重置本地记录");
  };

  // Boot!
  initHeader();
  initErrorTags();
  renderDashboard();
  renderMindMap();
  renderCodex();
  renderQuestions();
  renderErrata();
})();
