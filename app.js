(function () {
  const DB = window.KAOYAN_DB;
  const STORE_KEY = "kaoyan_11408_hub_state_v1";

  const SUB_LABELS = {
    Math1: "🧮 数学一", OS: "💻 操作系统", CO: "🔧 计组", DS: "🌳 数据结构",
    CN: "🌐 计网", Eng1: "📖 英语一", AI_Workflow: "🤖 人机协同"
  };
  const SUB_ORDER = ["Math1", "OS", "CO", "DS", "CN", "Eng1", "AI_Workflow"];
  const Q_STATUS_LABELS = {
    error: "🔴 实锤错题/重灾",
    untested: "⚪ 空白待破冰",
    pending: "🟡 看懂=0分(待复测)",
    review7: "🔵 已初对(等7天复测)",
    mastered: "🟢 7天闭卷销号"
  };
  const K_STATUS_LABELS = {
    confusing: "🔴 高频易混",
    untested: "⚪ 未刷题/未测",
    pending: "🟡 看懂待复测",
    mastered: "🟢 7天闭卷通关"
  };

  function defaultState() {
    return {
      qState: {}, kState: {}, errataDone: {}, attempts: [], dailyLogs: [],
      stars: { q: {}, m: {}, e: {} },
      mmOverrides: {}, mmCustomChildren: {}, mmCollapsed: {},
      groupCollapsed: {}, mExpanded: {},
      dark: false, roadmapMode: "priority"
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = Object.assign(defaultState(), JSON.parse(raw));
        if (!Array.isArray(s.dailyLogs)) s.dailyLogs = [];
        if (!s.stars) s.stars = { q: {}, m: {}, e: {} };
        if (!s.stars.q) s.stars.q = {};
        if (!s.stars.m) s.stars.m = {};
        if (!s.stars.e) s.stars.e = {};
        if (!s.mmOverrides) s.mmOverrides = {};
        if (!s.mmCustomChildren) s.mmCustomChildren = {};
        if (!s.mmCollapsed) s.mmCollapsed = {};
        if (!s.groupCollapsed) s.groupCollapsed = {};
        if (!s.mExpanded) s.mExpanded = {};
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
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function escHTML(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function escHTMLText(s) {
    return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // ==================== Textbook-Grade Offline Math & Rich-Text Renderer ====================
  function formatRadicals(s) {
    let out = "", i = 0;
    while (i < s.length) {
      if (s[i] === "√" && s[i + 1] === "(") {
        let depth = 1, j = i + 2;
        while (j < s.length && depth > 0) {
          if (s[j] === "(") depth++;
          else if (s[j] === ")") depth--;
          j++;
        }
        if (depth === 0 && (j - i - 3) <= 44) {
          const inner = formatRadicals(s.slice(i + 2, j - 1));
          out += `<span class="m-sqrt"><span class="m-sqrt-sym">√</span><span class="m-rad">${inner}</span></span>`;
          i = j;
          continue;
        }
      }
      out += s[i++];
    }
    return out;
  }

  function formatMathAtom(s) {
    // lim(n→∞) / lim(x→0+)
    s = s.replace(/lim\(([^()]{1,16})\)/g, '<span class="m-lim">lim<sub>$1</sub></span>');
    // ∫_{a}^{b}, ∫_0^π, ∫_0^(π/2), Σ_{k=1}^{3n}, and evaluation brackets ]_0^1, ]_0^(π/2-)
    s = s.replace(/([∫Σ\]])_\{([^}]+)\}\^\{([^}]+)\}/g, '$1<sub>$2</sub><sup>$3</sup>');
    s = s.replace(/([∫Σ\]])_\{([^}]+)\}\^\(([^()]+)\)/g, '$1<sub>$2</sub><sup>$3</sup>');
    s = s.replace(/([∫Σ\]])_\{([^}]+)\}\^([A-Za-z0-9\-∞+π]+)/g, '$1<sub>$2</sub><sup>$3</sup>');
    s = s.replace(/([∫Σ\]])_([A-Za-z0-9\-∞+π]+)\^\{([^}]+)\}/g, '$1<sub>$2</sub><sup>$3</sup>');
    s = s.replace(/([∫Σ\]])_([A-Za-z0-9\-∞+π]+)\^\(([^()]+)\)/g, '$1<sub>$2</sub><sup>$3</sup>');
    s = s.replace(/([∫Σ\]])_([A-Za-z0-9\-∞+π]+)\^([A-Za-z0-9\-∞+π]+)/g, '$1<sub>$2</sub><sup>$3</sup>');
    // Balanced-paren overbar radicals √(...)
    s = formatRadicals(s);
    // Braced superscripts & subscripts: ^{...}, _{...}
    s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
    // Parenthesized powers: ^(-x), ^(1/n), ^(-1/2), ^(n-1), ^(log2 n), ^(2^(n-1)-1)
    s = s.replace(/\^\(([^()]{1,22})\)/g, '<sup>$1</sup>');
    // log2 -> log<sub>2</sub> (after parenthesized powers so 2^(log2 n) nests cleanly!)
    s = s.replace(/\blog2\b/g, 'log<sub>2</sub>');
    // Simple math powers: 2^32, 10^-6, x^2, n^2, e^x, e^-X, a^2, T^2, (log2 n)^2
    s = s.replace(/([A-Za-z0-9\)\]|])\^(-?[0-9]+|-?[nkijmTxXt])(?![A-Za-z0-9])/g, '$1<sup>$2</sup>');
    // Math single-letter/prime subscripts (never corrupting snake_case like ack_seq or t_switch!)
    s = s.replace(/(^|[^A-Za-z0-9_])((?:[a-zA-Z]|ASL)(?:'{1,2})?)_([+-]|[0-9]+|[nkmijxyuvTR]|11|12|21|22|xx|yy|xy|yx|n\+1|k\+1|n-1|k-1|失败)(?![A-Za-z0-9_])/g, '$1$2<sub>$3</sub>');
    return s;
  }

  function formatInlineMath(segment) {
    let s = segment;
    // Bold **...**
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="hl-bold">$1</strong>');
    // Extract stacked explicit fractions ⟦num∣den⟧ so outer formatMathAtom never double-processes them
    const fracs = [];
    s = s.replace(/⟦([^⟦⟧∣]+)∣([^⟦⟧∣]+)⟧/g, (_, num, den) => {
      const idx = fracs.length;
      fracs.push(`<span class="m-frac"><span class="m-num">${formatMathAtom(num)}</span><span class="m-den">${formatMathAtom(den)}</span></span>`);
      return `\u0000FRAC${idx}\u0000`;
    });
    s = formatMathAtom(s);
    s = s.replace(/\u0000FRAC(\d+)\u0000/g, (_, i) => fracs[Number(i)]);
    return s;
  }

  function renderRichText(raw) {
    if (!raw) return "";
    const text = String(raw);
    const blocks = [];
    // 1. Extract fenced code blocks ```lang\n...\n```
    let tmp = text.replace(/```[a-zA-Z0-9]*\n?([\s\S]*?)```/g, (_, code) => {
      const idx = blocks.length;
      blocks.push(`<pre class="code-box"><code>${escHTMLText(code.trimEnd())}</code></pre>`);
      return `\u0000BLOCK${idx}\u0000`;
    });
    // 2. Escape HTML on prose (keep single quotes intact for f'_-(1) / f'_1 math matching!)
    tmp = escHTMLText(tmp);
    // 3. Extract inline `code`
    const inlines = [];
    tmp = tmp.replace(/`([^`\n]+)`/g, (_, c) => {
      const idx = inlines.length;
      inlines.push(`<code class="inline-code">${c}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    // 4. Format bold & textbook math
    tmp = formatInlineMath(tmp);
    // 5. Convert newlines to <br>
    tmp = tmp.replace(/\n/g, "<br>");
    // 6. Restore inline code & fenced blocks
    tmp = tmp.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => inlines[Number(i)]);
    tmp = tmp.replace(/(?:<br>)*\u0000BLOCK(\d+)\u0000(?:<br>)*/g, (_, i) => blocks[Number(i)]);
    return tmp;
  }

  function copyToClipboard(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(okMsg)).catch(() => fallbackCopy(txt, okMsg));
    } else {
      fallbackCopy(txt, okMsg);
    }
  }

  function fallbackCopy(txt, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast(okMsg); } catch (e) { toast("复制失败，请手动复制~"); }
    document.body.removeChild(ta);
  }

  function getQInfo(q) {
    const s = state.qState[q.id] || {};
    return {
      status: s.status || q.status || "error",
      nextReview: s.nextReview || null,
      passCount: s.passCount || 0,
      lastAttempt: s.lastAttempt || null
    };
  }

  function getKStatus(k) {
    return state.kState[k.id] || k.status || "pending";
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
  }

  // ==================== Star Bookmarks ====================
  window.toggleStar = function (kind, id, ev) {
    if (ev) ev.stopPropagation();
    state.stars[kind][id] = !state.stars[kind][id];
    saveState();
    toast(state.stars[kind][id] ? "⭐ 已加入考前必看标星收藏！" : "已取消标星");
    if (kind === "q") renderQuestions();
    if (kind === "m") renderMnemonics();
    if (kind === "e") renderExperiences();
    renderDashboard();
  };

  // ==================== Reusable Subject Pill Tabs ====================
  const activeSubs = { k: "ALL", q: "ALL", er: "ALL", m: "ALL", exp: "ALL" };

  function renderSubPills(containerId, stateKey, items, onChange) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const counts = { ALL: items.length };
    items.forEach(it => { counts[it.subject] = (counts[it.subject] || 0) + 1; });
    const keys = ["ALL"].concat(SUB_ORDER.filter(s => counts[s] > 0));
    el.innerHTML = keys.map(k => `
      <button class="sub-pill ${activeSubs[stateKey] === k ? "active" : ""}" onclick="setSubFilter('${stateKey}','${k}')">
        <span>${k === "ALL" ? "✨ 全部" : (SUB_LABELS[k] || k)}</span>
        <span class="cnt">${counts[k] || 0}</span>
      </button>
    `).join("");
  }

  window.setSubFilter = function (key, val) {
    activeSubs[key] = val;
    if (key === "k") renderKnowledge();
    if (key === "q") { window._filterKid = null; renderQuestions(); }
    if (key === "er") renderErrata();
    if (key === "m") renderMnemonics();
    if (key === "exp") renderExperiences();
  };

  // ==================== Header & Tabs ====================
  function initHeader() {
    if (state.dark) document.body.classList.add("dark");
    document.getElementById("themeToggle").textContent = state.dark ? "☀️ 日间" : "🌙 夜间";
    const diffDays = Math.max(0, Math.ceil((new Date(DB.meta.examDate) - new Date()) / 86400000));
    document.getElementById("countdownPill").textContent = `距初试 ${diffDays} 天 · 周目标 ${DB.meta.weeklyHoursTarget}h+`;
    document.getElementById("todayLogText").innerHTML = renderRichText(DB.meta.todayLog);
    const upd = document.getElementById("heroUpdatedAt");
    if (upd) upd.textContent = DB.meta.updatedAt || "实时同步";

    document.getElementById("themeToggle").onclick = () => {
      state.dark = !state.dark;
      document.body.classList.toggle("dark", state.dark);
      document.getElementById("themeToggle").textContent = state.dark ? "☀️ 日间" : "🌙 夜间";
      saveState();
    };
    document.getElementById("quickSyncBtn").onclick = () => {
      switchTab("mnemonics");
      setTimeout(() => document.querySelector(".sync-box")?.scrollIntoView({ behavior: "smooth" }), 80);
    };
  }

  window.switchTab = function (tabName) {
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + tabName));
    window.scrollTo({ top: 0, behavior: "instant" });
    if (tabName === "dashboard") renderDashboard();
    if (tabName === "mindmap") { renderMindMap(); renderExperiences(); }
    if (tabName === "knowledge") renderKnowledge();
    if (tabName === "questions") renderQuestions();
    if (tabName === "errata") renderErrata();
    if (tabName === "mnemonics") renderMnemonics();
  };

  document.querySelectorAll("#mainTabs .tab").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Keyboard shortcut `/` -> Global Search
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      openGlobalSearch();
    } else if (e.key === "Escape") {
      closeGlobalSearch();
      closeFocusTimer();
    }
  });

  // ==================== Smart Alerts, Plan & Daily Check-in ====================
  function renderSmartAlerts(dueCnt, remainErrata) {
    const now = new Date();
    const dow = now.getDay();
    const dom = now.getDate();
    const today = todayISO(0);
    const alerts = [];

    if (dow === 5) {
      alerts.push({
        cls: "alert-urgent",
        text: "🚨 明天（周六）就是闭卷周测日！今晚 21:00 前点右侧按钮，一键带本周打卡领 150 分级周测卷！",
        btn: "📝 一键领周测卷", fn: "copyWeeklyExamPrompt()"
      });
    } else if (dow === 6) {
      alerts.push({
        cls: "alert-urgent",
        text: "⚔️ 今天是周六闭卷周测日（限时 90 分钟，不看书不问 AI）！考完拍草稿发 AI 逐行扣步骤分入库！",
        btn: "⏱️ 开 90m 倒计时", fn: "openFocusTimer(90)"
      });
    } else if (dow === 0) {
      alerts.push({
        cls: "alert-info",
        text: "🔋 周日「7 天复测回马枪 + 合法充电半天」日！上午清 20min 复测，下午彻底离桌充电～",
        btn: "⏰ 刷复测队列", fn: "startPresetDrill('due')"
      });
    } else {
      const daysToSat = (6 - dow + 7) % 7;
      alerts.push({
        cls: "alert-info",
        text: `📅 距本周六 150 分级闭卷周测还有 ${daysToSat} 天（周五 21:00 领卷）· 睡前别忘花 30 秒在下方打卡！`,
        btn: "📅 导手机日历", fn: "downloadCalendarICS()"
      });
    }
    if (dom >= 28) {
      alerts.push({
        cls: "alert-warn",
        text: "🏆 月末全真模考体检窗口！可随时去「⚔️ 闭卷 → 组卷指挥台」生成 3 小时月考卷！",
        btn: "📋 去组卷台", fn: "switchTab('drill')"
      });
    }
    if (dueCnt > 0) {
      alerts.push({
        cls: "alert-warn",
        text: `⏰ 今日有 ${dueCnt} 道 7 天到期复测题待验收（看懂=0分，独立做对才销号！）`,
        btn: "立刻回马枪", fn: "startPresetDrill('due')"
      });
    }
    if (remainErrata > 0 && today <= "2027-01-05") {
      alerts.push({
        cls: "alert-warn",
        text: `✍️ 红笔改书排雷还有 ${remainErrata} 条待打勾（含王道 OS P347 印反 & 强化数列例3 讲义印错！）`,
        btn: "去对照排雷", fn: "switchTab('errata')"
      });
    }
    document.getElementById("smartAlerts").innerHTML = alerts.map(a => `
      <div class="alert-pill ${a.cls}">
        <span>${a.text}</span>
        <button class="btn btn-sm btn-primary" onclick="${a.fn}">${a.btn}</button>
      </div>
    `).join("");
  }

  function renderDailyPlan() {
    const today = todayISO(0);
    const list = DB.schedulePlan || [];
    document.getElementById("dailyPlanList").innerHTML = list.map(d => {
      const isToday = d.date === today;
      return `
        <div class="plan-day ${isToday ? "is-today" : ""}">
          <div class="badges">
            <span class="tag ${isToday ? "tag-p0" : "tag-sub"}">${d.date} ${d.weekday}</span>
            <span class="tag tag-p1">${isToday ? "🔥 就是今天" : d.badge}</span>
          </div>
          <h4>${escHTML(d.title)}</h4>
          <ul>${d.tasks.map(t => `<li>${renderRichText(t)}</li>`).join("")}</ul>
        </div>
      `;
    }).join("");
  }

  function renderDailyLogs() {
    const dateInput = document.getElementById("logDate");
    if (dateInput && !dateInput.value) dateInput.value = todayISO(0);
    const logs = (state.dailyLogs || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const weekAgo = todayISO(-6);
    const weekHours = logs.filter(l => l.date >= weekAgo).reduce((s, l) => s + (parseFloat(l.hours) || 0), 0);
    const targetH = DB.meta.weeklyHoursTarget || 70;
    const pct = Math.min(100, Math.round((weekHours / targetH) * 100));
    document.getElementById("weekHoursText").textContent = `近 7 天累计已打卡 ${weekHours.toFixed(1)} / ${targetH} 小时 (${pct}%)`;
    document.getElementById("weekHoursBar").style.width = `${Math.max(pct, 2)}%`;

    const el = document.getElementById("logHistory");
    if (!logs.length) {
      el.innerHTML = `<div class="muted">还没有本地打卡记录～每晚花 30 秒填一下上面 4 格点保存，周五领周测卷会自动带进去！</div>`;
      return;
    }
    el.innerHTML = logs.slice(0, 7).map(l => `
      <div class="log-item">
        <div class="log-item-head"><span>📅 ${escHTML(l.date)}</span><span style="color:var(--accent)">⏱️ ${Number(l.hours) || 0}h</span></div>
        ${l.math ? `<div><strong>数一：</strong>${escHTML(l.math)}</div>` : ""}
        ${l.cs408 ? `<div><strong>408：</strong>${escHTML(l.cs408)}</div>` : ""}
        ${l.eng ? `<div><strong>英一：</strong>${escHTML(l.eng)}</div>` : ""}
        ${l.note ? `<div class="muted">备注：${escHTML(l.note)}</div>` : ""}
      </div>
    `).join("");
  }

  window.saveDailyLog = function () {
    const date = document.getElementById("logDate").value || todayISO(0);
    const hours = parseFloat(document.getElementById("logHours").value) || 0;
    const math = document.getElementById("logMath").value.trim();
    const cs408 = document.getElementById("log408").value.trim();
    const eng = document.getElementById("logEng").value.trim();
    const note = document.getElementById("logNote").value.trim();
    if (!hours && !math && !cs408 && !eng && !note) {
      toast("至少填一项今天学了啥再打卡呀~");
      return;
    }
    state.dailyLogs = (state.dailyLogs || []).filter(l => l.date !== date);
    state.dailyLogs.push({ date, hours, math, cs408, eng, note });
    saveState();
    document.getElementById("logNote").value = "";
    renderDailyLogs();
    toast(`✅ ${date} 学习打卡已保存！`);
  };

  // ==================== 5-Mode 150pt Exam Prompts & .ics ====================
  window.copyWeeklyExamPrompt = function () {
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
    const logLines = recentLogs.length
      ? recentLogs.map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"无"}]｜408[${l.cs408||"无"}]｜英一[${l.eng||"无"}]${l.note ? `｜卡壳:${l.note}` : ""}`).join("\n")
      : "- （本周尚未填写打卡，请我口头补充最新进度）";
    const prompt = `【每周闭卷周测 · 150分/135+高难领卷请求（${todayISO(0)}）】\n我本周实际推进如下：\n${logLines}\n请严格按【数一150分满分 / 408 27-28级135+】要求出卷（绝不准拿简单旧真题水卷！），限时 90 分钟全闭卷：\n- 数一配方：30% 本周/历史错题换皮反杀 + 40% 张宇8套/李艳芳3套/Last_Gift/大数赛/强化压轴改造 + 30% 概念反例与跨章证明；\n- 408配方：25% 王道错题变式反杀 + 45% 清华826/27真题风格/王道8套压轴 + 30% CSAPP/OSTEP 陌生系统情境推演；\n默认【隐藏全部答案与解析】，等我闭卷拍草稿发你再逐行扣步骤分并同步回 GitHub！`;
    copyToClipboard(prompt, "📋 已复制「150分级周测领卷指令」，发给 AI 即可！");
    const pre = document.getElementById("syncPreview");
    if (pre) { pre.textContent = prompt; pre.classList.remove("hidden"); }
  };

  let selectedExamMode = "chapter";
  const EXAM_MODE_SPECS = {
    chapter: {
      name: "📘 章节封箱测（概念测 + 难点测 + 重点测合一 · 限时 40min）",
      desc: "聚焦刚封箱的章节/强化板块：40% 概念反例与前提陷阱（专杀水平渐近线/假归纳/循环论证/定义边界） + 60% 本章最恶心压轴计算与证明（严格按 150 分/135+ 难度出）！"
    },
    weekly: {
      name: "⚔️ 每周闭卷周测（错题测 + 针对测 + 查漏补缺测合一 · 限时 90min）",
      desc: "30% 本周实锤错题与 6 大惯性换皮反杀 + 40% 本周推进章节高难改造（张宇8套/李艳芳3套/Last_Gift/清华826） + 30% 跨小节综合查漏补缺！"
    },
    deep150: {
      name: "🔥 专题深挖·拔高满分测（深挖测 + 拔高满分测合一 · 限时 90–120min）",
      desc: "彻底拉满 150 分 / 135+ 终极压轴强度！全卷无送分题：数一混入大数赛(CMC)/Last_Gift/谢惠民考研化改编；408 混入清华826/CSAPP/OSTEP 底层硬核建模！"
    },
    monthly: {
      name: "🏆 月度全真模拟考（替代半月测+月考 · 限时 180min 考场全真）",
      desc: "严格模拟正式考研 3 小时题量与 27 级难度做全真体检，考完生成《月度能力体检单》暴露薄弱项与时间分配漏洞！"
    },
    predict28: {
      name: "🔮 28 命题趋势预测测（冲刺期适用 · 限时 120–180min）",
      desc: "基于 2027 新风向（微内核/COW/NPU/自映射/滑窗/Hessian=0边界/高阶罗尔）+ 28 大纲变动，构造陌生题干训练现场建模！"
    }
  };

  window.selectExamMode = function (mode) {
    selectedExamMode = mode;
    document.querySelectorAll("#examModeGrid .exam-mode-card").forEach(b => b.classList.toggle("active", b.dataset.exam === mode));
  };

  window.copyCustomExamPrompt = function () {
    const spec = EXAM_MODE_SPECS[selectedExamMode] || EXAM_MODE_SPECS.chapter;
    const subSel = document.getElementById("examSubjectSel").value;
    const subText = subSel === "Math1" ? "数学一（目标 150 分）" : subSel === "CS408" ? "408 专业课（目标 135+）" : "全科 11408（数一 150 + 408 135+）";
    const topic = (document.getElementById("examTopicInput").value || "").trim() || "按近 7 天打卡与 STATE.md 最新进度自动匹配";
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
    const logLines = recentLogs.length
      ? recentLogs.map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]`).join("\n")
      : "- （暂无本地打卡，请直接参照 STATE.md 基线）";
    const prompt = `【出卷指令 · ${spec.name}（${todayISO(0)}）】\n- 考核科目：${subText}\n- 覆盖范围/章节：${topic}\n- 难度与配方铁律（严禁拿简单旧真题水卷！）：${spec.desc}\n- 我近 7 天实绩参考：\n${logLines}\n请直接输出【无答案闭卷试卷】（附每题分值与建议用时），隐藏全部答案和解析，等我闭卷拍草稿发你再逐行扣步骤分并同步入库！`;
    const pre = document.getElementById("examPromptPreview");
    if (pre) { pre.textContent = prompt; pre.classList.remove("hidden"); }
    copyToClipboard(prompt, `📋 已复制「${spec.name.split("（")[0]}」出卷指令！`);
  };

  window.downloadCalendarICS = function () {
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kaoyan28//Reminders//CN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE", "TZID:Asia/Shanghai", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0800", "TZOFFSETTO:+0800", "TZNAME:CST", "END:STANDARD", "END:VTIMEZONE",
      "BEGIN:VEVENT", "UID:kaoyan28-fri-eve@zaichek", "DTSTART;TZID=Asia/Shanghai:20270101T210000", "DTEND;TZID=Asia/Shanghai:20270101T211500", "RRULE:FREQ=WEEKLY;BYDAY=FR",
      "SUMMARY:⚠️明天周测！打开28考研领150分级周测卷", "DESCRIPTION:打开 https://zaichek.github.io/kaoyan-11408-hub/ 点「一键领周测卷」发给 AI！",
      "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:明天周测，记得领卷！", "END:VALARM", "END:VEVENT",
      "BEGIN:VEVENT", "UID:kaoyan28-sat-exam@zaichek", "DTSTART;TZID=Asia/Shanghai:20270102T090000", "DTEND;TZID=Asia/Shanghai:20270102T103000", "RRULE:FREQ=WEEKLY;BYDAY=SA",
      "SUMMARY:⚔️28考研闭卷周测开考(限时90分钟)", "DESCRIPTION:不看书不问AI独立完成！考完拍草稿发AI逐行精批。",
      "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:10分钟后闭卷周测开考！", "END:VALARM", "END:VEVENT",
      "BEGIN:VEVENT", "UID:kaoyan28-nightly@zaichek", "DTSTART;TZID=Asia/Shanghai:20261231T220000", "DTEND;TZID=Asia/Shanghai:20261231T221500", "RRULE:FREQ=DAILY",
      "SUMMARY:📝30秒今日打卡 & 清7天到期复测", "DESCRIPTION:打开 https://zaichek.github.io/kaoyan-11408-hub/ 打卡今天进度，顺手刷到期复测题！",
      "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:30秒打卡时间到！", "END:VALARM", "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "28kaoyan_reminders.ics";
    a.click();
    toast("📅 已下载日历提醒文件！手机点开即可导入永久日程闹钟！");
  };

  // ==================== Dashboard ====================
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
    renderSmartAlerts(dueCnt, remainErrata);
    renderDailyPlan();
    renderDailyLogs();

    document.getElementById("kpiGrid").innerHTML = `
      <div class="kpi"><div class="kpi-label">待杀错题 / 空白破冰</div><div class="kpi-val" style="color:var(--p0)">${errCnt} / ${untCnt}</div><div class="kpi-sub">共 ${DB.questions.length} 道 100% 完整原题</div></div>
      <div class="kpi"><div class="kpi-label">真实独立闭卷提交</div><div class="kpi-val" style="color:var(--accent)">${state.attempts.length}</div><div class="kpi-sub">已 7 天闭卷销号 ${masteredCnt} 题</div></div>
      <div class="kpi"><div class="kpi-label">今日到期 7 天复测</div><div class="kpi-val" style="color:var(--p1)">${dueCnt}</div><div class="kpi-sub">看懂一律记 0 分，到期必重测</div></div>
      <div class="kpi"><div class="kpi-label">红笔改书排雷进度</div><div class="kpi-val" style="color:var(--ok)">${fixedErrata} / ${DB.errata.length}</div><div class="kpi-sub">含 OS P347 &amp; 强化例3 印刷错</div></div>
      <div class="kpi"><div class="kpi-label">⭐ 考前必看标星</div><div class="kpi-val" style="color:#d97706">${starCnt}</div><div class="kpi-sub">随时标星重点硬题、口诀与经验</div></div>
    `;

    // P0 Queue
    const p0Items = [
      { title: "强化数列前 10 题闭卷验真 + 补清今日 4 大红牌（假归纳 / 两关检测 / 连乘平方消）", sub: "已同步强化板书至第10题与云端Turn 24-43", btn: "开刷数一", fn: "startPresetDrill('math1')" },
      { title: "红笔改完王道 OS 与强化数列讲义排雷（P347印反 / P112漏V / 例3印错改A）", sub: `剩余 ${remainErrata} 条待打勾`, btn: "去排雷", fn: "switchTab('errata')" },
      { title: "OS 84 道原书错题 A/B/C/D 互动回马枪", sub: "专杀格式化三步曲 / I/O分层 / 混合索引 / 位图除8", btn: "开刷 OS", fn: "startPresetDrill('os_err')" },
      { title: "每日 1 道 408 综合大题 25min 破冰（打破 0 动笔僵局！）", sub: "27年 Q45自映射 / Q46最小临界区 / Q43 Cache / Q41滑窗", btn: "开宰大题", fn: "startPresetDrill('synthesis')" },
      { title: "DS 第 8 章排序封箱 + 01.01 启动王道计组系统一轮", sub: "每章当天清选择与半数大题", btn: "看408导图", fn: "switchTab('mindmap');switchMindMap('cs408')" }
    ];
    document.getElementById("p0Queue").innerHTML = p0Items.map(it => `
      <div class="queue-item">
        <div><strong>${it.title}</strong><span>${it.sub}</span></div>
        <button class="btn btn-sm btn-primary" onclick="${it.fn}">${it.btn}</button>
      </div>
    `).join("");

    // Error Radar (Top unresolved error clusters -> click to drill!)
    const errCounts = {};
    DB.questions.forEach(q => {
      if (getQInfo(q).status !== "mastered") {
        errCounts[q.errorTag] = (errCounts[q.errorTag] || 0) + 1;
      }
    });
    const topErrs = Object.entries(errCounts).sort((a, b) => b[1] - a[1]).slice(0, 7);
    window._topErrorTags = topErrs.map(x => x[0]);
    const maxE = topErrs[0] ? topErrs[0][1] : 1;
    document.getElementById("errorRadar").innerHTML = topErrs.map(([tag, cnt], idx) => `
      <div class="bar-row clickable" onclick="drillTopError(${idx})" title="点击专刷「${escHTML(tag)}」相关题目">
        <div class="bar-top">
          <span>🎯 ${escHTML(tag)}</span>
          <span style="color:var(--p0)">${cnt} 题待清 → 专刷</span>
        </div>
        <div class="bar-track"><div class="bar-fill danger" style="width:${Math.max(12, Math.round((cnt / maxE) * 100))}%"></div></div>
      </div>
    `).join("");

    // Strategic Advice
    const advEl = document.getElementById("adviceGrid");
    if (advEl && DB.advice) {
      advEl.innerHTML = DB.advice.map(a => `
        <div class="advice-card ${a.priority === "P0" ? "p0" : ""}">
          <span class="tag ${a.priority === "P0" ? "tag-p0" : "tag-sub"}">${escHTML(a.tag)}</span>
          <h4>${escHTML(a.title)}</h4>
          <p>${renderRichText(a.detail)}</p>
        </div>
      `).join("");
    }

    // Subject stats
    const subs = ["Math1", "OS", "CO", "DS", "CN"];
    document.getElementById("subjectStats").innerHTML = subs.map(s => {
      const qs = DB.questions.filter(q => q.subject === s);
      const passed = qs.filter(q => ["review7", "mastered"].includes(getQInfo(q).status)).length;
      const pct = qs.length ? Math.round((passed / qs.length) * 100) : 0;
      const p0Cnt = qs.filter(q => q.priority === "P0" && getQInfo(q).status !== "mastered").length;
      return `
        <div class="bar-row">
          <div class="bar-top">
            <span>${SUB_LABELS[s]}（共 ${qs.length} 题 · 待清 P0: ${p0Cnt}）</span>
            <span>闭卷初过/销号 ${passed}/${qs.length} (${pct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.max(pct, 2)}%"></div></div>
        </div>
      `;
    }).join("");

    renderRoadmap();
  }

  window.drillTopError = function (idx) {
    const tag = (window._topErrorTags || [])[idx];
    if (!tag) return;
    const pool = DB.questions.filter(q => q.errorTag === tag && q.solvable !== false);
    switchTab("drill");
    launchDrill(pool, `🎯 错因专项狙击 · ${tag}`);
  };

  function renderRoadmap() {
    const mode = state.roadmapMode || "priority";
    const rm = DB.roadmaps[mode];
    document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
    document.getElementById("roadmapDesc").textContent = rm.desc;
    document.getElementById("roadmapTimeline").innerHTML = rm.phases.map(p => `
      <div class="phase-box">
        <span class="tag ${mode === "priority" ? "tag-p0" : "tag-sub"}">${p.tag}</span>
        <h3>${escHTML(p.period)}</h3>
        <ul>${p.items.map(i => `<li>${renderRichText(i)}</li>`).join("")}</ul>
      </div>
    `).join("");
  }

  document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => {
    b.addEventListener("click", () => { state.roadmapMode = b.dataset.mode; saveState(); renderRoadmap(); });
  });

  window.jumpQuestionsByK = function (kid, sub) {
    activeSubs.q = sub;
    document.getElementById("qPriority").value = "ALL";
    document.getElementById("qType").value = "ALL";
    document.getElementById("qStatus").value = "ALL";
    document.getElementById("qErrorTag").value = "ALL";
    document.getElementById("qStarOnly").checked = false;
    document.getElementById("qSearch").value = "";
    window._filterKid = kid;
    switchTab("questions");
  };

  // ==================== Knowledge Taxonomy (Subject -> Chapter Accordions!) ====================
  function renderKnowledge() {
    renderSubPills("kSubTabs", "k", DB.knowledge);
    const sub = activeSubs.k;
    const pri = document.getElementById("kPriority").value;
    const st = document.getElementById("kStatus").value;
    const bey = document.getElementById("kBeyondOnly").checked;
    const kw = document.getElementById("kSearch").value.trim().toLowerCase();

    const list = DB.knowledge.filter(k => {
      const curSt = getKStatus(k);
      if (sub !== "ALL" && k.subject !== sub) return false;
      if (pri !== "ALL" && k.priority !== pri) return false;
      if (st !== "ALL" && curSt !== st) return false;
      if (bey && !k.beyondWangdao) return false;
      const blob = `${k.chapter} ${k.title} ${k.prereqNext||""} ${(k.coreNotes||[]).join(" ")} ${k.wangdaoGap} ${k.example||""} ${k.mnemonic}`.toLowerCase();
      if (kw && !blob.includes(kw)) return false;
      return true;
    });

    document.getElementById("kSummary").textContent = `筛选出 ${list.length} / ${DB.knowledge.length} 个知识节点（P0: ${list.filter(x=>x.priority==="P0").length} · 27/28补盲: ${list.filter(x=>x.beyondWangdao).length}）`;

    // Group cleanly by Subject + Chapter!
    const groups = new Map();
    list.forEach(k => {
      const gKey = `${k.subject}||${k.chapter}`;
      if (!groups.has(gKey)) groups.set(gKey, { key: gKey, subject: k.subject, title: `${SUB_LABELS[k.subject]} · ${k.chapter}`, items: [] });
      groups.get(gKey).items.push(k);
    });

    const el = document.getElementById("knowledgeGroups");
    if (!groups.size) {
      el.innerHTML = `<div class="card muted">当前筛选条件下没有匹配的知识节点，点上方「✨ 全部」试试～</div>`;
      return;
    }

    el.innerHTML = Array.from(groups.values()).map(g => {
      const cid = "kg-" + g.key.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, "_");
      const isCol = !kw && !!state.groupCollapsed[cid];
      const p0c = g.items.filter(x => x.priority === "P0").length;
      const mast = g.items.filter(x => getKStatus(x) === "mastered").length;
      return `
        <div class="group-box ${isCol ? "collapsed" : ""}" id="${cid}">
          <div class="group-head sub-${g.subject}" onclick="toggleGroupBox('${cid}')">
            <div class="group-head-left">
              <span>${isCol ? "▸" : "▾"}</span>
              <span class="group-title">${escHTML(g.title)}</span>
              <span class="tag tag-muted">${g.items.length} 节点</span>
              ${p0c > 0 ? `<span class="tag tag-p0">P0: ${p0c}</span>` : ""}
              <span class="tag tag-ok">通关 ${mast}/${g.items.length}</span>
            </div>
          </div>
          <div class="group-body grid-2">
            ${g.items.map(k => {
              const curSt = getKStatus(k);
              const linkedCount = DB.questions.filter(q => q.knowledgeId === k.id).length;
              const notesHtml = Array.isArray(k.coreNotes) && k.coreNotes.length
                ? `<details class="k-details" open><summary>📘 核心原理与易混深拆（${k.coreNotes.length}条）</summary><ul class="k-notes">${k.coreNotes.map(n => `<li>${renderRichText(n)}</li>`).join("")}</ul></details>`
                : "";
              return `
                <div class="k-card" id="card-${k.id}">
                  <div class="badges">
                    <span class="tag tag-${k.priority.toLowerCase()}">${k.priority}</span>
                    ${k.beyondWangdao ? `<span class="tag tag-beyond">27/28补盲</span>` : ""}
                  </div>
                  <h3>${renderRichText(k.title)}</h3>
                  ${k.prereqNext ? `<div class="k-flow"><strong>🔗 前后文脉络：</strong>${renderRichText(k.prereqNext)}</div>` : ""}
                  ${notesHtml}
                  <div class="k-gap"><strong>🚀 27/28 补盲与考法深挖：</strong>${renderRichText(k.wangdaoGap)}</div>
                  ${k.example ? `<div class="k-example"><strong>🧪 典型考场实战 / 反例：</strong>${renderRichText(k.example)}</div>` : ""}
                  <div class="k-mnem">⚡ 口诀：${renderRichText(k.mnemonic)}</div>
                  <div class="k-foot">
                    <select onchange="setKStatus('${k.id}', this.value)">
                      ${Object.entries(K_STATUS_LABELS).map(([v, l]) => `<option value="${v}" ${curSt===v?"selected":""}>${l}</option>`).join("")}
                    </select>
                    ${linkedCount > 0 ? `<button class="btn btn-sm btn-outline" onclick="jumpQuestionsByK('${k.id}','${k.subject}')">关联完整原题 (${linkedCount}) →</button>` : `<span class="muted">无绑定单题</span>`}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");
  }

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

  window.toggleAllKGroups = function (expand) {
    document.querySelectorAll("#knowledgeGroups .group-box").forEach(b => {
      state.groupCollapsed[b.id] = !expand;
    });
    saveState();
    renderKnowledge();
  };

  window.setKStatus = function (id, val) {
    state.kState[id] = val;
    saveState();
    toast("已更新知识点掌握状态");
  };

  ["kPriority", "kStatus", "kBeyondOnly", "kSearch"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderKnowledge);
    document.getElementById(id).addEventListener("change", renderKnowledge);
  });

  // ==================== Questions & Multi-Dimensional Grouping ====================
  let qGroupMode = "chapter";

  window.setQGroupMode = function (mode) {
    qGroupMode = mode;
    document.querySelectorAll("#qGroupSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.grp === mode));
    renderQuestions();
  };

  function initErrorTags() {
    const counts = {};
    DB.questions.forEach(q => { counts[q.errorTag] = (counts[q.errorTag] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const sel = document.getElementById("qErrorTag");
    sel.innerHTML = `<option value="ALL">全部错因聚类 (${sorted.length}类)</option>` +
      sorted.map(([t, c]) => `<option value="${escHTML(t)}">${escHTML(t)} (${c})</option>`).join("");
  }

  function classifySourceBucket(src) {
    if (/2027年408/.test(src)) return "🚀 2027年408全真压轴";
    if (/2027年数学一/.test(src)) return "🚀 2027年数学一全真压轴";
    if (/2027王道OS/.test(src)) return "💻 2027王道OS原书实刷错题";
    if (/强化课|大题30道/.test(src)) return "🔥 强化数列板书 & 大题30道";
    if (/云端/.test(src)) return "☁️ 云端手写数学精批";
    if (/30页/.test(src)) return "📒 30页高数手写精批手册";
    if (/ChatGPT/.test(src)) return "💬 ChatGPT 漏网高危题";
    return "📚 其余精选来源";
  }

  function getFilteredQuestions() {
    const sub = activeSubs.q;
    const pri = document.getElementById("qPriority").value;
    const qt = document.getElementById("qType").value;
    const st = document.getElementById("qStatus").value;
    const tag = document.getElementById("qErrorTag").value;
    const starOnly = document.getElementById("qStarOnly").checked;
    const kw = document.getElementById("qSearch").value.trim().toLowerCase();

    return DB.questions.filter(q => {
      const info = getQInfo(q);
      if (window._filterKid && q.knowledgeId !== window._filterKid) return false;
      if (sub !== "ALL" && q.subject !== sub) return false;
      if (pri !== "ALL" && q.priority !== pri) return false;
      if (qt !== "ALL" && q.qType !== qt) return false;
      if (st !== "ALL" && info.status !== st) return false;
      if (tag !== "ALL" && q.errorTag !== tag) return false;
      if (starOnly && !state.stars.q[q.id]) return false;
      if (kw && !(`${q.source} ${q.chapter} ${q.title} ${q.stem||""} ${(q.options||[]).join(" ")} ${q.errorTag} ${q.myMistake} ${q.analysis}`.toLowerCase().includes(kw))) return false;
      return true;
    });
  }

  window._groupDrills = {};

  function renderQuestions() {
    renderSubPills("qSubTabs", "q", DB.questions);
    const list = getFilteredQuestions();
    const kidNote = window._filterKid
      ? ` · 已按知识节点过滤 <button class="btn btn-sm btn-ghost" onclick="window._filterKid=null;renderQuestions()">✕ 清除节点过滤</button>`
      : "";
    document.getElementById("qSummary").innerHTML = `共筛选出 <strong>${list.length}</strong> / ${DB.questions.length} 道 100% 完整原题（当前分组方式：<strong>${qGroupMode==="chapter"?"按学科章节":qGroupMode==="qType"?"按题型分类":qGroupMode==="errorTag"?"按错因聚类":"按真题/书籍来源"}</strong>）${kidNote}`;

    const groups = new Map();
    list.forEach(q => {
      let gKey, gTitle, gSub = q.subject;
      if (qGroupMode === "chapter") {
        gKey = `${q.subject}||${q.chapter}`;
        gTitle = `${SUB_LABELS[q.subject]} · ${q.chapter}`;
      } else if (qGroupMode === "qType") {
        gKey = `type||${q.qType}`;
        gTitle = `🏷️ 题型：${q.qType}`;
      } else if (qGroupMode === "errorTag") {
        gKey = `err||${q.errorTag}`;
        gTitle = `🎯 错因聚类：${q.errorTag}`;
      } else {
        const b = classifySourceBucket(q.source);
        gKey = `src||${b}`;
        gTitle = b;
      }
      if (!groups.has(gKey)) groups.set(gKey, { key: gKey, subject: gSub, title: gTitle, items: [] });
      groups.get(gKey).items.push(q);
    });

    const el = document.getElementById("questionGroups");
    if (!groups.size) {
      el.innerHTML = `<div class="card muted">当前筛选条件下暂无题目，换个学科胶囊或清除搜索词试试～</div>`;
      return;
    }

    const kw = document.getElementById("qSearch").value.trim();
    const arrGroups = Array.from(groups.values());
    if (qGroupMode === "errorTag" || qGroupMode === "qType") arrGroups.sort((a, b) => b.items.length - a.items.length);

    window._groupDrills = {};
    el.innerHTML = arrGroups.map((g, gi) => {
      const cid = "qg-" + qGroupMode + "-" + gi;
      // Default expand first 2 groups or when searching/filtered to single subject small count
      const autoExpand = kw || window._filterKid || arrGroups.length <= 3 || gi < 2;
      const isCol = state.groupCollapsed[cid] !== undefined ? !!state.groupCollapsed[cid] : !autoExpand;
      const mast = g.items.filter(x => getQInfo(x).status === "mastered").length;
      const errc = g.items.filter(x => getQInfo(x).status === "error").length;
      window._groupDrills[cid] = { title: g.title, ids: g.items.map(x => x.id) };

      return `
        <div class="group-box ${isCol ? "collapsed" : ""}" id="${cid}">
          <div class="group-head sub-${g.subject}" onclick="toggleGroupBox('${cid}')">
            <div class="group-head-left">
              <span>${isCol ? "▸" : "▾"}</span>
              <span class="group-title">${escHTML(g.title)}</span>
              <span class="tag tag-muted">${g.items.length} 题</span>
              ${errc > 0 ? `<span class="tag tag-p0">错题 ${errc}</span>` : ""}
              <span class="tag tag-ok">销号 ${mast}/${g.items.length}</span>
            </div>
            <div class="group-head-right" onclick="event.stopPropagation()">
              <button class="btn btn-sm btn-primary" onclick="startGroupDrill('${cid}')">⚔️ 专刷本组 (${g.items.length})</button>
            </div>
          </div>
          <div class="group-body">
            ${g.items.map(q => renderQuestionCard(q)).join("")}
          </div>
        </div>
      `;
    }).join("");
  }

  function renderQuestionCard(q) {
    const info = getQInfo(q);
    const starred = !!state.stars.q[q.id];
    const revText = info.nextReview ? ` · 下次复测: ${info.nextReview}` : "";
    const optsHtml = Array.isArray(q.options) && q.options.length
      ? `<div class="q-options-static">${q.options.map(o => `<div class="q-opt-line">${renderRichText(o)}</div>`).join("")}</div>`
      : "";
    return `
      <div class="q-card" id="card-${q.id}">
        <div class="q-top">
          <div class="badges">
            <span class="tag tag-${q.priority.toLowerCase()}">${q.priority}</span>
            <span class="tag tag-sub">${SUB_LABELS[q.subject]} · ${escHTML(q.chapter)}</span>
            <span class="tag tag-muted">${escHTML(q.qType)}</span>
            <span class="tag tag-p1">错因：${escHTML(q.errorTag)}</span>
            <span class="tag ${info.status==="mastered"?"tag-ok":"tag-muted"}">${Q_STATUS_LABELS[info.status]}${revText}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="muted">${escHTML(q.source)}</span>
            <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('q','${q.id}',event)">${starred ? "★ 已标星" : "☆ 标星"}</button>
          </div>
        </div>
        <div class="q-title">📌 考点：${renderRichText(q.title)}</div>
        <div class="q-stem">${renderRichText(q.stem || q.title)}</div>
        ${optsHtml}
        <div class="q-mistake"><strong>我的原错/状态：</strong>${renderRichText(q.myMistake)}</div>
        <div id="ans-${q.id}" class="q-answer-box hidden">
          <div><strong>✅ 标准答案：</strong>${renderRichText(q.answer)}</div>
          <div style="margin-top:6px"><strong>💡 核心解析：</strong>${renderRichText(q.analysis)}</div>
        </div>
        <div class="q-actions">
          <button class="btn btn-sm btn-outline" onclick="toggleAns('${q.id}')">👁️ 展开/隐藏解析</button>
          <button class="btn btn-sm btn-primary" onclick="startSingleDrill('${q.id}')">⚔️ 单题闭卷</button>
          <button class="btn btn-sm btn-ok" onclick="rateQuestion('${q.id}','pass',true)">✅ 独立对 (+7天)</button>
          <button class="btn btn-sm btn-warn" onclick="rateQuestion('${q.id}','understand',true)">🟡 看懂=0分</button>
          <button class="btn btn-sm btn-danger" onclick="rateQuestion('${q.id}','fail',true)">❌ 卡壳重灾</button>
        </div>
      </div>
    `;
  }

  window.startGroupDrill = function (cid) {
    const info = window._groupDrills[cid];
    if (!info) return;
    const idSet = new Set(info.ids);
    const pool = DB.questions.filter(q => idSet.has(q.id) && q.solvable !== false);
    switchTab("drill");
    launchDrill(pool, `⚔️ 专项分组闭卷 · ${info.title}`);
  };

  window.startSingleDrill = function (qid) {
    const q = DB.questions.find(x => x.id === qid);
    if (!q) return;
    switchTab("drill");
    launchDrill([q], `🎯 单题闭卷精练 · ${q.source}`);
  };

  window.toggleAns = function (id) {
    document.getElementById("ans-" + id)?.classList.toggle("hidden");
  };

  window.rateQuestion = function (qid, result, rerenderList = false) {
    const prev = state.qState[qid] || { passCount: 0 };
    const now = todayISO(0);
    if (result === "pass") {
      const pc = (prev.passCount || 0) + 1;
      state.qState[qid] = { status: pc >= 2 ? "mastered" : "review7", passCount: pc, lastAttempt: now, nextReview: pc >= 2 ? null : todayISO(7) };
      toast(pc >= 2 ? "🏆 两次独立闭卷通关，正式销号！" : "✅ 独立做对！已排入 7 天后复测队列");
    } else if (result === "understand") {
      state.qState[qid] = { status: "pending", passCount: 0, lastAttempt: now, nextReview: todayISO(1) };
      toast("🟡 已按铁律记 0 分，明日闭卷回马枪！");
    } else {
      state.qState[qid] = { status: "error", passCount: 0, lastAttempt: now, nextReview: todayISO(1) };
      toast("🔴 已标为高频重灾，明日优先突击！");
    }
    state.attempts.push({ qid, result, date: new Date().toISOString() });
    saveState();
    if (rerenderList) renderQuestions();
    renderDashboard();
  };

  ["qPriority", "qType", "qStatus", "qErrorTag", "qStarOnly", "qSearch"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => { window._filterKid = null; renderQuestions(); });
    document.getElementById(id).addEventListener("change", () => { window._filterKid = null; renderQuestions(); });
  });

  // ==================== Closed-Book Drill Engine ====================
  let drillDeck = [], drillIdx = 0, drillStats = { pass: 0, understand: 0, fail: 0 }, timerSec = 0, timerHandle = null;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  window.startPresetDrill = function (preset) {
    switchTab("drill");
    const today = todayISO(0);
    const solvablePool = DB.questions.filter(q => q.solvable !== false);
    let pool = [], name = "";
    if (preset === "p0") {
      pool = shuffle(solvablePool.filter(q => q.priority === "P0" && getQInfo(q).status !== "mastered")).slice(0, 10);
      name = "🔥 全科 P0 核弹突击";
    } else if (preset === "os_err") {
      pool = shuffle(solvablePool.filter(q => q.subject === "OS" && getQInfo(q).status === "error")).slice(0, 15);
      name = "💻 OS 错题 A/B/C/D 互动回马枪";
    } else if (preset === "math1") {
      pool = solvablePool.filter(q => q.subject === "Math1");
      name = "🧮 数一 150分红牌 & 强化数列";
    } else if (preset === "27_826") {
      pool = solvablePool.filter(q => /2027|826|自映射|滑窗|临界区/.test(q.source + q.title));
      name = "🚀 27年408 + 清华826 压轴融合";
    } else if (preset === "due") {
      pool = solvablePool.filter(q => {
        const i = getQInfo(q);
        return i.status !== "mastered" && i.nextReview && i.nextReview <= today;
      });
      name = "⏰ 7 天到期复测队列";
    } else if (preset === "synthesis") {
      pool = solvablePool.filter(q => ["综合大题", "证明", "代码"].includes(q.qType));
      name = "🧱 0 动笔综合大题 & 证明破冰";
    } else if (preset === "starred") {
      pool = solvablePool.filter(q => !!state.stars.q[q.id]);
      name = "⭐ 我的标星考前必看组";
    }
    launchDrill(pool, name);
  };

  window.startFilteredDrill = function () {
    const pool = getFilteredQuestions().filter(q => q.solvable !== false);
    switchTab("drill");
    launchDrill(pool, "🎯 当前筛选自定义闭卷组");
  };

  window.drillLinkedIds = function (ids, title) {
    const set = new Set(ids);
    const pool = DB.questions.filter(q => set.has(q.id) && q.solvable !== false);
    switchTab("drill");
    launchDrill(pool, `⚡ 口诀联动实战 · ${title}`);
  };

  function launchDrill(pool, name) {
    if (!pool.length) {
      toast("该分组当前暂无题目（如果选了标星组，先去题库给重点题点亮 ☆ 标星哦~）");
      return;
    }
    drillDeck = pool; drillIdx = 0; drillStats = { pass: 0, understand: 0, fail: 0 }; timerSec = 0;
    clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      timerSec++;
      const m = String(Math.floor(timerSec / 60)).padStart(2, "0");
      const s = String(timerSec % 60).padStart(2, "0");
      document.getElementById("timerText").textContent = `${m}:${s}`;
    }, 1000);
    document.getElementById("drillDeckName").textContent = name;
    document.getElementById("drillStage").classList.remove("hidden");
    document.getElementById("drillDone").classList.add("hidden");
    renderDrillCard();
    document.getElementById("drillStage").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderDrillCard() {
    if (drillIdx >= drillDeck.length) {
      clearInterval(timerHandle);
      document.getElementById("drillStage").classList.add("hidden");
      const done = document.getElementById("drillDone");
      done.classList.remove("hidden");
      done.innerHTML = `
        <h2>🏁 本轮闭卷验收完成！</h2>
        <p class="muted">耗时 ${document.getElementById("timerText").textContent} · 独立一次做对 <strong>${drillStats.pass}</strong> 题 · 看解析才懂(记0分) <strong>${drillStats.understand}</strong> 题 · 卡壳重灾 <strong>${drillStats.fail}</strong> 题</p>
        <div class="sync-actions">
          <button class="btn btn-primary" onclick="copySyncMarkdown()">📋 复制战报发给 AI</button>
          <button class="btn btn-outline" onclick="switchTab('dashboard')">📊 回总览看新水位</button>
        </div>
      `;
      return;
    }
    const q = drillDeck[drillIdx];
    const hasOpts = Array.isArray(q.options) && q.options.length > 0;
    const starred = !!state.stars.q[q.id];
    document.getElementById("drillProgress").textContent = ` 第 ${drillIdx + 1} / ${drillDeck.length} 题`;
    document.getElementById("drillCardBody").innerHTML = `
      <div class="q-top">
        <div class="badges">
          <span class="tag tag-${q.priority.toLowerCase()}">${q.priority}</span>
          <span class="tag tag-sub">${SUB_LABELS[q.subject]} · ${escHTML(q.chapter)}</span>
          <span class="tag tag-muted">${escHTML(q.qType)}</span>
          <span class="tag tag-muted">${escHTML(q.source)}</span>
        </div>
        <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('q','${q.id}',event);renderDrillCard()">${starred ? "★ 已标星" : "☆ 标星"}</button>
      </div>
      <div class="q-stem" style="margin-top:10px;font-size:14.5px">${renderRichText(q.stem || q.title)}</div>
      ${hasOpts ? `
        <div class="drill-opts" id="drillOpts">
          ${q.options.map((o, i) => `<button class="opt-btn" data-idx="${i}" onclick="pickDrillOption(${i})">${renderRichText(o)}</button>`).join("")}
        </div>
        <div id="optFeedback" class="opt-feedback hidden"></div>
      ` : `
        <p class="muted">先闭卷在草稿纸上完整推导/写代码（绝不边看解析边点头！），写完再点下方揭晓核对！</p>
      `}
      <button id="revealBtn" class="btn btn-primary" onclick="revealDrill()">👁️ ${hasOpts ? "直接跳过选项查看标答与解析" : "揭晓标答与历史踩坑"}</button>
      <div id="drillReveal" class="hidden" style="margin-top:12px">
        <div class="q-mistake"><strong>上次踩坑：</strong>${renderRichText(q.myMistake)}（错因：${escHTML(q.errorTag)}）</div>
        <div class="q-answer-box">
          <div><strong>✅ 标准答案：</strong>${renderRichText(q.answer)}</div>
          <div style="margin-top:6px"><strong>💡 核心解析：</strong>${renderRichText(q.analysis)}</div>
        </div>
        <div class="drill-rate-row">
          <button class="btn btn-ok" onclick="nextDrill('pass')">✅ 独立一次做对 (+7天复测)</button>
          <button class="btn btn-warn" onclick="nextDrill('understand')">🟡 看解析才懂 (记0分, 明日重来)</button>
          <button class="btn btn-danger" onclick="nextDrill('fail')">❌ 卡壳/又错 (标重灾)</button>
        </div>
      </div>
    `;
  }

  window.pickDrillOption = function (idx) {
    const q = drillDeck[drillIdx];
    const btns = document.querySelectorAll("#drillOpts .opt-btn");
    const ansMatch = String(q.answer || "").trim().match(/^([A-D])/i);
    const correctLetter = ansMatch ? ansMatch[1].toUpperCase() : "";
    const pickedOpt = (q.options || [])[idx] || "";
    const pickedMatch = pickedOpt.trim().match(/^([A-D])/i);
    const pickedLetter = pickedMatch ? pickedMatch[1].toUpperCase() : String.fromCharCode(65 + idx);
    btns.forEach((b, i) => {
      b.disabled = true;
      const optLetter = ((q.options || [])[i] || "").trim().match(/^([A-D])/i)?.[1]?.toUpperCase() || String.fromCharCode(65 + i);
      if (optLetter === correctLetter) b.classList.add("opt-correct");
      else if (i === idx && pickedLetter !== correctLetter) b.classList.add("opt-wrong");
    });
    const fb = document.getElementById("optFeedback");
    fb.classList.remove("hidden");
    if (correctLetter && pickedLetter === correctLetter) {
      fb.className = "opt-feedback ok";
      fb.textContent = `🎉 选对了（${pickedLetter}）！确认不是蒙的就点下方「✅ 独立一次做对 (+7天复测)」！`;
    } else {
      fb.className = "opt-feedback bad";
      fb.textContent = `💥 踩坑啦！你选了 ${pickedLetter}，标答是 ${correctLetter || q.answer} —— 看清解析按铁律记 0 分或标重灾！`;
    }
    revealDrill();
  };

  window.revealDrill = function () {
    document.getElementById("revealBtn")?.classList.add("hidden");
    document.getElementById("drillReveal")?.classList.remove("hidden");
  };

  window.nextDrill = function (res) {
    drillStats[res]++;
    rateQuestion(drillDeck[drillIdx].id, res, false);
    drillIdx++;
    renderDrillCard();
  };

  // ==================== Errata (Grouped + Full Rich Context) ====================
  function renderErrata() {
    renderSubPills("erSubTabs", "er", DB.errata);
    const sub = activeSubs.er;
    const unfixed = document.getElementById("erUnfixedOnly")?.checked;
    const kw = (document.getElementById("erSearch")?.value || "").trim().toLowerCase();

    const done = DB.errata.filter(e => state.errataDone[e.id]).length;
    document.getElementById("errataProgressText").textContent = `已红笔订正 ${done} / ${DB.errata.length}`;
    document.getElementById("errataBadge").textContent = DB.errata.length - done;

    const list = DB.errata.filter(e => {
      if (sub !== "ALL" && e.subject !== sub) return false;
      if (unfixed && state.errataDone[e.id]) return false;
      if (kw && !(`${e.page} ${e.severity} ${e.context||""} ${e.wrong} ${e.whyWrong||""} ${e.fix}`.toLowerCase().includes(kw))) return false;
      return true;
    });

    document.getElementById("errataList").innerHTML = list.map(e => {
      const checked = !!state.errataDone[e.id];
      return `
        <div class="errata-item ${checked ? "fixed" : ""}" id="card-${e.id}">
          <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleErrata('${e.id}', this.checked)" />
          <div>
            <div class="badges">
              <span class="tag tag-p0">${escHTML(e.severity)}</span>
              <span class="tag tag-sub">${SUB_LABELS[e.subject]} · ${escHTML(e.page)}</span>
            </div>
            ${e.context ? `<div class="errata-ctx"><strong>📖 原书/笔记完整上下文：</strong><br>${renderRichText(e.context)}</div>` : ""}
            <div class="errata-wrong"><strong>❌ 原错/印反：</strong><br>${renderRichText(e.wrong)}</div>
            ${e.whyWrong ? `<div class="errata-why"><strong>💣 底层原理（为什么错 &amp; 怎么坑你）：</strong><br>${renderRichText(e.whyWrong)}</div>` : ""}
            <div class="errata-fix"><strong>✅ 红笔逐字改法：</strong><br>${renderRichText(e.fix)}</div>
          </div>
        </div>
      `;
    }).join("") || `<div class="muted">没有符合筛选条件的排雷项～</div>`;
  }

  window.toggleErrata = function (id, val) {
    state.errataDone[id] = val;
    saveState();
    renderErrata();
  };

  // ==================== Mnemonics (Full Clause-by-Clause Context + Grouped!) ====================
  window.renderMnemonics = function () {
    renderSubPills("mSubTabs", "m", DB.mnemonics);
    const sub = activeSubs.m;
    const starOnly = document.getElementById("mStarOnly")?.checked;
    const kw = (document.getElementById("mSearch")?.value || "").trim().toLowerCase();

    const list = DB.mnemonics.filter(m => {
      if (sub !== "ALL" && m.subject !== sub) return false;
      if (starOnly && !state.stars.m[m.id]) return false;
      const bd = (m.breakdown || []).map(b => `${b.clause} ${b.meaning}`).join(" ");
      if (kw && !(`${m.title} ${m.category||""} ${m.text} ${m.context||""} ${bd} ${m.example||""}`.toLowerCase().includes(kw))) return false;
      return true;
    });

    const groups = new Map();
    list.forEach(m => {
      const k = m.subject;
      if (!groups.has(k)) groups.set(k, { subject: k, title: SUB_LABELS[k] || k, items: [] });
      groups.get(k).items.push(m);
    });

    const el = document.getElementById("mnemonicGroups");
    if (!groups.size) {
      el.innerHTML = `<div class="card muted">当前筛选条件下暂无口诀～</div>`;
      return;
    }

    el.innerHTML = Array.from(groups.values()).map(g => `
      <div class="group-box">
        <div class="group-head sub-${g.subject}">
          <div class="group-head-left">
            <span class="group-title">${escHTML(g.title)} 专属防错口诀</span>
            <span class="tag tag-muted">${g.items.length} 条（点卡片展开逐句解释）</span>
          </div>
        </div>
        <div class="group-body grid-2">
          ${g.items.map(m => {
            const open = kw ? true : !!state.mExpanded[m.id];
            const starred = !!state.stars.m[m.id];
            const linked = Array.isArray(m.linkedIds) ? m.linkedIds : [];
            return `
              <div class="m-card-rich" id="card-${m.id}">
                <div class="m-head" onclick="toggleMnemonicDetail('${m.id}')">
                  <div class="m-head-top">
                    <div class="badges">
                      <span class="tag tag-sub">${escHTML(m.category || SUB_LABELS[m.subject])}</span>
                      <span class="tag tag-muted">${open ? "▾ 点击收起解释" : "▸ 点击展开逐句上下文解释"}</span>
                    </div>
                    <div style="display:flex;gap:5px" onclick="event.stopPropagation()">
                      <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('m','${m.id}',event)">${starred ? "★" : "☆"}</button>
                      <button class="btn btn-sm btn-ghost" onclick="copyMnemonic('${m.id}')">📋 复制</button>
                    </div>
                  </div>
                  <h4>${escHTML(m.title)}</h4>
                  <div class="m-chant">${renderRichText(m.text)}</div>
                </div>
                <div class="m-detail ${open ? "" : "collapsed"}" id="md-${m.id}">
                  ${m.context ? `<div class="m-ctx"><strong>📖 何时用 &amp; 前后文背景：</strong>${renderRichText(m.context)}</div>` : ""}
                  ${Array.isArray(m.breakdown) && m.breakdown.length ? `
                    <div class="m-clauses">
                      ${m.breakdown.map(b => `
                        <div class="m-clause">
                          <strong>「${renderRichText(b.clause)}」</strong>
                          <div>${renderRichText(b.meaning)}</div>
                        </div>
                      `).join("")}
                    </div>
                  ` : ""}
                  ${m.example ? `<div class="m-ex"><strong>🧪 实战秒杀例子：</strong>${renderRichText(m.example)}</div>` : ""}
                  ${linked.length ? `<div><button class="btn btn-sm btn-primary" onclick="drillMnemonic('${m.id}')">⚔️ 立刻闭卷刷关联真题 (${linked.length}题)</button></div>` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `).join("");
  };

  window.toggleMnemonicDetail = function (id) {
    state.mExpanded[id] = !state.mExpanded[id];
    saveState();
    renderMnemonics();
  };

  window.toggleAllMnemonics = function (open) {
    DB.mnemonics.forEach(m => { state.mExpanded[m.id] = open; });
    saveState();
    renderMnemonics();
  };

  window.copyMnemonic = function (id) {
    const m = DB.mnemonics.find(x => x.id === id);
    if (!m) return;
    copyToClipboard(`${m.title}：${m.text}`, "📋 已复制口诀到剪贴板！");
  };

  window.drillMnemonic = function (id) {
    const m = DB.mnemonics.find(x => x.id === id);
    if (!m || !Array.isArray(m.linkedIds)) return;
    drillLinkedIds(m.linkedIds, m.title);
  };

  // ==================== Interactive Dynamic Mind Maps & Experience Bank ====================
  let currentMMKey = "math1";
  const MM_STATUS_ORDER = ["todo", "active", "danger", "done"];
  const MM_STATUS_LABELS = { todo: "⚪ 待开", active: "🟡 推进中", danger: "🔴 重灾/P0", done: "🟢 已封箱" };

  function getMergedChildren(node) {
    const base = Array.isArray(node.children) ? node.children : [];
    const extra = (state.mmCustomChildren && state.mmCustomChildren[node.id]) || [];
    return base.concat(extra);
  }

  function getNodeState(node) {
    const ov = (state.mmOverrides && state.mmOverrides[node.id]) || {};
    return {
      status: ov.status || node.status || "todo",
      note: ov.note !== undefined ? ov.note : (node.note || ""),
      label: ov.label || node.label
    };
  }

  function nodeMatchesMM(node, kw) {
    if (!kw) return true;
    const ns = getNodeState(node);
    if (`${ns.label} ${ns.note}`.toLowerCase().includes(kw)) return true;
    return getMergedChildren(node).some(ch => nodeMatchesMM(ch, kw));
  }

  function renderMMNode(node, depth, kw) {
    if (!nodeMatchesMM(node, kw)) return "";
    const ns = getNodeState(node);
    const children = getMergedChildren(node);
    const hasKids = children.length > 0;
    const isCollapsed = !kw && !!state.mmCollapsed[node.id];
    const kidsHtml = hasKids
      ? `<div class="mm-branch mm-children ${isCollapsed ? "collapsed" : ""}">${children.map(c => renderMMNode(c, depth + 1, kw)).join("")}</div>`
      : "";
    return `
      <div class="mm-item" id="mm-${node.id}">
        <div class="mm-node-card st-${ns.status}">
          <div class="mm-node-head">
            <div class="mm-node-left">
              ${hasKids ? `<button class="mm-toggle" onclick="toggleMMNode('${node.id}')">${isCollapsed ? "▸" : "▾"}</button>` : `<span style="width:22px;text-align:center;color:var(--muted)">•</span>`}
              <button class="mm-status-btn st-${ns.status}" onclick="cycleMMStatus('${node.id}','${ns.status}')" title="点击切换进度状态">${MM_STATUS_LABELS[ns.status]}</button>
              <span class="mm-label">${renderRichText(ns.label)}</span>
            </div>
            <div class="mm-node-ops">
              <button class="btn btn-sm btn-ghost" onclick="editMMNote('${node.id}')">✏️备注</button>
              <button class="btn btn-sm btn-ghost" onclick="addMMChild('${node.id}')">➕子节点</button>
            </div>
          </div>
          ${ns.note ? `<div class="mm-note">${renderRichText(ns.note)}</div>` : ""}
        </div>
        ${kidsHtml}
      </div>
    `;
  }

  window.switchMindMap = function (key) {
    currentMMKey = key;
    document.querySelectorAll("#mmSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mm === key));
    renderMindMap();
  };

  window.renderMindMap = function () {
    const canvas = document.getElementById("mindmapCanvas");
    if (!canvas || !DB.mindmaps) return;
    const root = DB.mindmaps[currentMMKey];
    if (!root) return;
    const kw = (document.getElementById("mmSearch")?.value || "").trim().toLowerCase();
    canvas.innerHTML = renderMMNode(root, 0, kw) || `<div class="muted">没有匹配该关键词的导图节点~</div>`;
  };

  window.toggleMMNode = function (id) { state.mmCollapsed[id] = !state.mmCollapsed[id]; saveState(); renderMindMap(); };
  window.toggleAllMM = function (expand) {
    const root = DB.mindmaps && DB.mindmaps[currentMMKey];
    if (!root) return;
    function walk(n, d) { if (d >= 1) state.mmCollapsed[n.id] = !expand; getMergedChildren(n).forEach(c => walk(c, d + 1)); }
    walk(root, 0); saveState(); renderMindMap();
  };
  window.cycleMMStatus = function (id, cur) {
    const next = MM_STATUS_ORDER[(MM_STATUS_ORDER.indexOf(cur) + 1) % MM_STATUS_ORDER.length];
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { status: next });
    saveState(); renderMindMap(); toast(`状态已切为 ${MM_STATUS_LABELS[next]}！`);
  };
  function findMMNode(node, id) {
    if (!node) return null;
    if (node.id === id) return node;
    for (const c of getMergedChildren(node)) { const f = findMMNode(c, id); if (f) return f; }
    return null;
  }
  window.editMMNote = function (id) {
    const node = findMMNode(DB.mindmaps?.[currentMMKey], id);
    const val = prompt("编辑/补充该节点备注：", node ? getNodeState(node).note : "");
    if (val === null) return;
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { note: val.trim() });
    saveState(); renderMindMap(); toast("✅ 已更新节点备注！");
  };
  window.addMMChild = function (parentId) {
    const title = prompt("输入要新增的子节点标题：");
    if (!title || !title.trim()) return;
    const note = prompt("顺手写一句核心要点/提醒（可留空）：") || "";
    if (!Array.isArray(state.mmCustomChildren[parentId])) state.mmCustomChildren[parentId] = [];
    state.mmCustomChildren[parentId].push({ id: `mm-custom-${Date.now()}`, label: title.trim(), status: "active", note: note.trim(), children: [] });
    state.mmCollapsed[parentId] = false;
    saveState(); renderMindMap(); toast("✨ 已新增自定义导图子节点！");
  };
  window.exportMindMapMD = function () {
    const root = DB.mindmaps?.[currentMMKey];
    if (!root) return;
    const lines = [];
    function emit(n, d) {
      const ns = getNodeState(n);
      lines.push(`${d < 6 ? "#".repeat(d + 1) + " " : "  ".repeat(d - 5) + "- "}[${MM_STATUS_LABELS[ns.status]}] ${ns.label}`);
      if (ns.note) lines.push(`> ${ns.note.replace(/\n/g, "\n> ")}`);
      lines.push("");
      getMergedChildren(n).forEach(c => emit(c, d + 1));
    }
    emit(root, 0);
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `28kaoyan_${currentMMKey}_mindmap_${todayISO(0)}.md`;
    a.click();
    toast("📥 已导出标准 Markdown 导图大纲（可直接导入 XMind / Markmap）！");
  };
  window.copyMindMapSync = function () {
    const ov = Object.entries(state.mmOverrides || {}).map(([id, v]) => `- 节点 \`${id}\`：状态=${v.status||"不变"}｜备注=${v.note||"不变"}`);
    const cu = Object.entries(state.mmCustomChildren || {}).flatMap(([pid, arr]) => (arr||[]).map(c => `- 在 \`${pid}\` 下新增「${c.label}」(${c.status})：${c.note||"无"}`));
    const msg = `【28考研 · 导图同步请求（${todayISO(0)}）】\n请把以下思维导图调整永久同步到 GitHub：\n${(ov.concat(cu)).join("\n") || "- （按我口头新要求调整）"}`;
    copyToClipboard(msg, "📋 已复制导图调整指令，发给 AI 即可永久同步！");
  };

  window.renderExperiences = function () {
    if (!DB.experiences) return;
    renderSubPills("expSubTabs", "exp", DB.experiences);
    const sub = activeSubs.exp;
    const src = document.getElementById("expSource").value;
    const starOnly = document.getElementById("expStarOnly")?.checked;
    const kw = (document.getElementById("expSearch").value || "").trim().toLowerCase();
    const list = DB.experiences.filter(e => {
      if (sub !== "ALL" && e.subject !== sub) return false;
      if (src !== "ALL" && e.source !== src) return false;
      if (starOnly && !state.stars.e[e.id]) return false;
      if (kw && !(`${e.title} ${e.trigger} ${e.rule} ${e.pitfall} ${e.origin}`.toLowerCase().includes(kw))) return false;
      return true;
    });
    document.getElementById("expSummary").textContent = `当前筛选出 ${list.length} / ${DB.experiences.length} 条实战经验（🌟本人悟出 ${list.filter(x=>x.source==="self").length} · 🩸血泪踩坑 ${list.filter(x=>x.source==="pitfall").length} · 🤖AI SOP ${list.filter(x=>x.source==="ai").length}）`;
    document.getElementById("experienceList").innerHTML = list.map(e => {
      const starred = !!state.stars.e[e.id];
      return `
        <div class="exp-card src-${e.source}" id="card-${e.id}">
          <div class="q-top">
            <div class="badges">
              <span class="tag ${e.source==="self"?"tag-p1":e.source==="pitfall"?"tag-p0":"tag-sub"}">${escHTML(e.sourceLabel)}</span>
              <span class="tag tag-muted">${SUB_LABELS[e.subject] || e.subject}</span>
            </div>
            <button class="star-btn ${starred ? "starred" : ""}" onclick="toggleStar('e','${e.id}',event)">${starred ? "★" : "☆"}</button>
          </div>
          <h3>${renderRichText(e.title)}</h3>
          <div class="exp-trigger"><strong>🎯 何时触发：</strong>${renderRichText(e.trigger)}</div>
          <div class="exp-rule"><strong>⚡ 考场动作 / 实战铁律：</strong><br>${renderRichText(e.rule)}</div>
          <div class="exp-pitfall"><strong>💣 曾踩的坑 / 警示：</strong>${renderRichText(e.pitfall)}</div>
          <div class="exp-origin"><span>📌 来源：${escHTML(e.origin)}</span></div>
        </div>
      `;
    }).join("") || `<div class="muted">没有匹配的经验卡片～</div>`;
  };

  // ==================== Global Instant Search Modal ====================
  window.openGlobalSearch = function () {
    document.getElementById("searchModal").classList.remove("hidden");
    const inp = document.getElementById("globalSearchInput");
    inp.focus();
    inp.select();
    runGlobalSearch();
  };
  window.closeGlobalSearch = function () { document.getElementById("searchModal").classList.add("hidden"); };

  window.runGlobalSearch = function () {
    const kw = (document.getElementById("globalSearchInput").value || "").trim().toLowerCase();
    const out = document.getElementById("globalSearchResults");
    if (!kw) {
      out.innerHTML = `<div class="muted">输入任意关键词秒搜全站 6 大库：例如「压缩映射」「例11」「P347」「自映射」「除8」「假归纳」「CLOCK」~</div>`;
      return;
    }
    const hits = [];
    DB.questions.forEach(q => {
      if (`${q.source} ${q.chapter} ${q.title} ${q.stem} ${q.errorTag}`.toLowerCase().includes(kw))
        hits.push({ tab: "questions", id: q.id, badge: `🎯 原题 · ${SUB_LABELS[q.subject]}`, title: `${q.source} · ${q.title}`, sub: q.stem.slice(0, 90) });
    });
    DB.knowledge.forEach(k => {
      if (`${k.chapter} ${k.title} ${k.wangdaoGap} ${(k.coreNotes||[]).join(" ")}`.toLowerCase().includes(kw))
        hits.push({ tab: "knowledge", id: k.id, badge: `🧭 知识 · ${SUB_LABELS[k.subject]}`, title: k.title, sub: k.chapter });
    });
    DB.mnemonics.forEach(m => {
      if (`${m.title} ${m.text} ${m.context||""}`.toLowerCase().includes(kw))
        hits.push({ tab: "mnemonics", id: m.id, badge: `⚡ 口诀 · ${SUB_LABELS[m.subject]}`, title: m.title, sub: m.text.slice(0, 90) });
    });
    DB.errata.forEach(e => {
      if (`${e.page} ${e.wrong} ${e.fix} ${e.context||""}`.toLowerCase().includes(kw))
        hits.push({ tab: "errata", id: e.id, badge: `🚨 排雷 · ${e.page}`, title: e.wrong.slice(0, 80), sub: e.fix.slice(0, 90) });
    });
    (DB.experiences || []).forEach(e => {
      if (`${e.title} ${e.rule} ${e.trigger}`.toLowerCase().includes(kw))
        hits.push({ tab: "mindmap", id: e.id, badge: `🏆 经验 · ${e.sourceLabel}`, title: e.title, sub: e.trigger.slice(0, 90) });
    });
    if (DB.mindmaps) {
      ["math1", "cs408"].forEach(mk => {
        function walkMM(n) {
          if (!n) return;
          const ns = getNodeState(n);
          if (`${ns.label} ${ns.note}`.toLowerCase().includes(kw))
            hits.push({ tab: "mindmap", id: n.id, mmKey: mk, badge: `🧠 导图 · ${mk === "math1" ? "数学一" : "408"}`, title: ns.label, sub: (ns.note || "").slice(0, 90) });
          getMergedChildren(n).forEach(walkMM);
        }
        walkMM(DB.mindmaps[mk]);
      });
    }
    window._lastSearchHits = hits.slice(0, 35);
    out.innerHTML = window._lastSearchHits.map((h, i) => `
      <div class="sr-item" onclick="jumpSearchHit(${i})">
        <span class="tag tag-sub">${escHTML(h.badge)}</span>
        <strong>${renderRichText(h.title)}</strong>
        <span>${renderRichText(h.sub)}</span>
      </div>
    `).join("") || `<div class="muted">全站没搜到「${escHTML(kw)}」，换个关键词试试～</div>`;
  };

  window.jumpSearchHit = function (idx) {
    const h = (window._lastSearchHits || [])[idx];
    if (!h) return;
    closeGlobalSearch();
    const { tab, id, mmKey } = h;
    if (tab === "questions") { activeSubs.q = "ALL"; document.getElementById("qSearch").value = ""; }
    if (tab === "knowledge") { activeSubs.k = "ALL"; document.getElementById("kSearch").value = ""; }
    if (tab === "mnemonics") { activeSubs.m = "ALL"; state.mExpanded[id] = true; }
    if (tab === "errata") { activeSubs.er = "ALL"; }
    if (tab === "mindmap") {
      if (mmKey) { currentMMKey = mmKey; state.mmCollapsed = {}; }
      else { activeSubs.exp = "ALL"; }
    }
    switchTab(tab);
    if (tab === "mindmap" && mmKey) switchMindMap(mmKey);
    setTimeout(() => {
      const card = document.getElementById(mmKey ? ("mm-" + id) : ("card-" + id));
      if (card) {
        const gbox = card.closest(".group-box");
        if (gbox) gbox.classList.remove("collapsed");
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.style.outline = "2.5px solid var(--accent)";
        setTimeout(() => { card.style.outline = ""; }, 2200);
      }
    }, 90);
  };

  // ==================== Focus / Exam Timer Modal ====================
  let focusTargetSec = 40 * 60, focusRemainSec = 40 * 60, focusElapsedSec = 0, focusRunning = false, focusTick = null;

  function renderFocusClock() {
    const m = String(Math.floor(focusRemainSec / 60)).padStart(2, "0");
    const s = String(focusRemainSec % 60).padStart(2, "0");
    document.getElementById("focusClock").textContent = `${m}:${s}`;
    document.getElementById("focusElapsedHint").textContent = `本次已累计专注 ${(focusElapsedSec / 60).toFixed(1)} 分钟（${(focusElapsedSec / 3600).toFixed(2)} 小时）`;
    document.getElementById("focusStartBtn").textContent = focusRunning ? "⏸️ 暂停计时" : "▶️ 开始计时";
  }

  window.openFocusTimer = function (presetMin) {
    document.getElementById("timerModal").classList.remove("hidden");
    if (presetMin) setFocusPreset(presetMin);
    else renderFocusClock();
  };
  window.closeFocusTimer = function () { document.getElementById("timerModal").classList.add("hidden"); };
  window.setFocusPreset = function (min) {
    clearInterval(focusTick); focusRunning = false;
    focusTargetSec = min * 60; focusRemainSec = focusTargetSec;
    renderFocusClock();
  };
  window.toggleFocusRun = function () {
    if (focusRunning) {
      clearInterval(focusTick); focusRunning = false; renderFocusClock();
    } else {
      focusRunning = true;
      focusTick = setInterval(() => {
        focusElapsedSec++;
        if (focusRemainSec > 0) focusRemainSec--;
        renderFocusClock();
        if (focusRemainSec === 0) {
          clearInterval(focusTick); focusRunning = false; renderFocusClock();
          toast("⏰ 专注/模考时间到！点「累加入今日打卡」记入工时！");
        }
      }, 1000);
      renderFocusClock();
    }
  };
  window.resetFocusTimer = function () {
    clearInterval(focusTick); focusRunning = false; focusRemainSec = focusTargetSec; renderFocusClock();
  };
  window.commitFocusToLog = function () {
    const addH = Math.round((focusElapsedSec / 3600) * 10) / 10;
    if (addH <= 0) { toast("才刚点开还没开始计时呢，至少专注几分钟再累加呀~"); return; }
    const inp = document.getElementById("logHours");
    const cur = parseFloat(inp.value) || 0;
    inp.value = (cur + addH).toFixed(1);
    focusElapsedSec = 0;
    renderFocusClock();
    closeFocusTimer();
    switchTab("dashboard");
    toast(`✅ 已把 +${addH} 小时填进今日打卡输入框，顺手填完进度点保存即可！`);
  };

  // ==================== Snapshot Export / Sync / Import ====================
  window.exportSnapshot = function () {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `28kaoyan_progress_${todayISO(0)}.json`;
    a.click();
    toast("📥 已导出学习进度快照 JSON！");
  };

  window.copySyncMarkdown = function () {
    const fixed = DB.errata.filter(e => state.errataDone[e.id]).length;
    const passed = DB.questions.filter(q => getQInfo(q).status === "review7").length;
    const mastered = DB.questions.filter(q => getQInfo(q).status === "mastered").length;
    const starQ = Object.keys(state.stars.q || {}).filter(k => state.stars.q[k]).length;
    const recent = state.attempts.slice(-10).map(a => `- ${a.date.slice(0,10)} | \`${a.qid}\` → ${a.result}`).join("\n") || "- 暂无闭卷提交";
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7)
      .map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]${l.note ? `｜备注:${l.note}` : ""}`).join("\n") || "- 暂无每日打卡";
    const md = `【28考研工作台同步汇报 · ${todayISO(0)}】\n- 累计独立闭卷提交：${state.attempts.length} 次（7天复测 ${passed} 题｜正式销号 ${mastered} 题｜标星 ${starQ} 题）\n- 红笔改书进度：${fixed} / ${DB.errata.length}\n- 近 7 天学习打卡：\n${recentLogs}\n- 最近 10 次刷题提交：\n${recent}\n请帮我同步更新到 Zaichek/kaoyan-11408-hub 的 STATE.md 并推送！`;
    const pre = document.getElementById("syncPreview");
    if (pre) { pre.textContent = md; pre.classList.remove("hidden"); }
    copyToClipboard(md, "📋 已复制同步汇报，直接粘贴给 AI 即可！");
  };

  document.getElementById("importFile").addEventListener("change", (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        state = Object.assign(defaultState(), obj.state || obj);
        saveState();
        initHeader(); renderDashboard(); renderMindMap(); renderExperiences(); renderKnowledge(); renderQuestions(); renderErrata(); renderMnemonics();
        toast("✅ 已成功导入学习进度快照！");
      } catch (e) { toast("JSON 格式无效，导入失败"); }
    };
    reader.readAsText(f);
  });

  window.resetProgress = function () {
    if (!confirm("确定清空本机保存的闭卷打勾、标星、导图自定义与打卡记录吗？")) return;
    state = Object.assign(defaultState(), { dark: state.dark, roadmapMode: state.roadmapMode });
    saveState();
    renderDashboard(); renderMindMap(); renderExperiences(); renderKnowledge(); renderQuestions(); renderErrata(); renderMnemonics();
    toast("已重置本地练习记录");
  };

  // Boot
  initHeader();
  initErrorTags();
  renderDashboard();
  renderMindMap();
  renderExperiences();
  renderKnowledge();
  renderQuestions();
  renderErrata();
  renderMnemonics();
})();
