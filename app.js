(function () {
  const DB = window.KAOYAN_DB;
  const STORE_KEY = "kaoyan_11408_hub_state_v1";

  const SUB_LABELS = {
    OS: "操作系统 OS", CO: "计组 CO", DS: "数据结构 DS",
    CN: "计网 CN", Math1: "数学一", Eng1: "英语一", AI_Workflow: "🤖 人机协同"
  };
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

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { qState: {}, kState: {}, errataDone: {}, attempts: [], dailyLogs: [], dark: false, roadmapMode: "priority" };
  }

  let state = loadState();
  if (!Array.isArray(state.dailyLogs)) state.dailyLogs = [];
  if (!state.mmOverrides) state.mmOverrides = {};
  if (!state.mmCustomChildren) state.mmCustomChildren = {};
  if (!state.mmCollapsed) state.mmCollapsed = {};
  function saveState() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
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
    try {
      document.execCommand("copy");
      toast(okMsg);
    } catch (e) {
      toast("复制失败，请手动长按下方预览框复制~");
    }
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
    window._toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
  }

  // Theme & Countdown
  function initHeader() {
    if (state.dark) document.body.classList.add("dark");
    document.getElementById("themeToggle").textContent = state.dark ? "☀️ 日间" : "🌙 夜间";
    const diffDays = Math.max(0, Math.ceil((new Date(DB.meta.examDate) - new Date()) / 86400000));
    document.getElementById("countdownPill").textContent = `距 28 考研初试约 ${diffDays} 天 · 周目标 ${DB.meta.weeklyHoursTarget}h+`;
    document.getElementById("todayLogText").textContent = DB.meta.todayLog;

    document.getElementById("themeToggle").onclick = () => {
      state.dark = !state.dark;
      document.body.classList.toggle("dark", state.dark);
      document.getElementById("themeToggle").textContent = state.dark ? "☀️ 日间" : "🌙 夜间";
      saveState();
    };
    document.getElementById("quickSyncBtn").onclick = () => switchTab("mnemonics");
  }

  window.switchTab = function (tabName) {
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + tabName));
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

  // Smart Date-Aware Alerts + Daily Plan + 30s Daily Check-in
  function renderSmartAlerts(dueCnt, remainErrata) {
    const now = new Date();
    const dow = now.getDay(); // 0=Sun, 5=Fri, 6=Sat
    const dom = now.getDate();
    const today = todayISO(0);
    const alerts = [];

    if (dow === 5) {
      alerts.push({
        cls: "alert-urgent",
        text: "🚨 明天（周六）就是闭卷周测日！今晚 21:00 前点右侧按钮，一键带本周记录让 Antigravity / Gemini 给你出卷！",
        btn: "📝 一键领周测卷",
        fn: "copyWeeklyExamPrompt()"
      });
    } else if (dow === 6) {
      alerts.push({
        cls: "alert-urgent",
        text: "⚔️ 今天是周六正式闭卷周测日（限时 90 分钟，不看书不问 AI）！考完记得拍草稿发给 AI 逐行精批入库！",
        btn: "⚔️ 进入闭卷场",
        fn: "startPresetDrill('p0')"
      });
    } else if (dow === 0) {
      alerts.push({
        cls: "alert-info",
        text: "🔋 今天是周日「7 天复测回马枪 + 合法恢复半天」日！上午刷 20 分钟复测，下午安心充电防崩盘～",
        btn: "⏰ 刷复测队列",
        fn: "startPresetDrill('due')"
      });
    } else {
      const daysToSat = (6 - dow + 7) % 7;
      alerts.push({
        cls: "alert-info",
        text: `📅 距本周六闭卷周测还有 ${daysToSat} 天（周五晚 21:00 记得找 AI 领卷）· 记得睡前花 30 秒在下方打卡今日学了啥！`,
        btn: "📅 导手机日历提醒",
        fn: "downloadCalendarICS()"
      });
    }

    if (dom >= 28) {
      alerts.push({
        cls: "alert-warn",
        text: "🏆 月末全真月考提醒！准备用 1 套未见真题/模拟卷对标 27 级难度做阶段摸底体检！",
        btn: "📋 复制月考指令",
        fn: "copyMonthlyExamPrompt()"
      });
    }

    if (dueCnt > 0) {
      alerts.push({
        cls: "alert-warn",
        text: `⏰ 今日有 ${dueCnt} 道 7 天到期复测题等待验收（看懂=0分，必须独立过才销号！）`,
        btn: "立刻回马枪",
        fn: "startPresetDrill('due')"
      });
    }

    if (remainErrata > 0 && today <= "2027-01-03") {
      alerts.push({
        cls: "alert-warn",
        text: `✍️ 王道 OS 还有 ${remainErrata} 条红笔勘误待改书打勾（含 P347 印反 / P112 漏 V / P348 柱面 / P217 可丢弃）！`,
        btn: "去对照改书",
        fn: "switchTab('errata')"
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
          <h4>${d.title}</h4>
          <ul>${d.tasks.map(t => `<li>${t}</li>`).join("")}</ul>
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
      el.innerHTML = `<div class="muted">还没有本地打卡记录～每晚花 30 秒填一下上面 4 格点保存，周五领周测卷时会自动带进指令里！</div>`;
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

  window.copyWeeklyExamPrompt = function () {
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
    const logLines = recentLogs.length
      ? recentLogs.map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"无"}]｜408[${l.cs408||"无"}]｜英一[${l.eng||"无"}]${l.note ? `｜卡壳:${l.note}` : ""}`).join("\n")
      : "- （本周尚未填写打卡，请我口头补充最新进度）";
    const prompt = `【每周闭卷周测 · 150分/135+高难领卷请求（${todayISO(0)}）】\n我本周实际推进如下：\n${logLines}\n请严格按【数一150分满分 / 408 27-28级135+】要求出卷（绝不准只拿基础旧真题糊弄！），限时 90 分钟全闭卷：\n- 数一配方：30% 我本周/历史错题换皮反杀 + 40% 张宇8套/李艳芳3套/Last_Gift/大数赛/87-08难题改造 + 30% 概念反例与跨章压轴证明；\n- 408配方：25% 王道错题变式反杀 + 45% 清华826/27真题风格/王道8套压轴 + 30% CSAPP/OSTEP 陌生系统情境推演；\n默认【隐藏全部答案与解析】，等我闭卷拍草稿发你再逐行批改并同步回 GitHub！`;
    copyToClipboard(prompt, "📋 已复制「150分级周测领卷指令」，直接发给 Antigravity/Gemini 即可！");
    const pre = document.getElementById("syncPreview");
    if (pre) { pre.textContent = prompt; pre.classList.remove("hidden"); }
  };

  let selectedExamMode = "chapter";
  const EXAM_MODE_SPECS = {
    chapter: {
      name: "📘 章节封箱测（概念测 + 难点测 + 重点测合一 · 限时 40min）",
      desc: "聚焦当前刚封箱的章节：40% 概念反例与前提陷阱（专杀收敛反例/循环论证/定义边界） + 60% 本章最恶心的压轴计算与证明（严禁水题，按 150 分/135+ 难度出）！"
    },
    weekly: {
      name: "⚔️ 每周闭卷周测（错题测 + 针对测 + 查漏补缺测合一 · 限时 90min）",
      desc: "30% 本周实锤错题与 6 大失分惯性换皮反杀 + 40% 本周推进章节高难改造（张宇8套/李艳芳3套/Last_Gift/清华826） + 30% 跨小节综合查漏补缺！"
    },
    deep150: {
      name: "🔥 专题深挖·拔高满分测（深挖测 + 拔高满分测合一 · 限时 90–120min）",
      desc: "彻底拉满 150 分 / 135+ 终极压轴强度！全卷无送分题：数一混入全国大数赛(CMC)/Last_Gift/谢惠民考研化改编/多板块串联构造；408 混入清华826/CSAPP/OSTEP/27级底层硬核建模大题！"
    },
    monthly: {
      name: "🏆 月度全真模拟考（替代半月测+月考 · 限时 180min 考场全真）",
      desc: "严格模拟正式考研 3 小时题量与难度分布，对标 2027 真题高难度做全真体检，考完生成《月度能力体检单》暴露真实薄弱项与时间分配漏洞！"
    },
    predict28: {
      name: "🔮 28 命题趋势预测测（冲刺期适用 · 限时 120–180min）",
      desc: "基于 2027 真题新风向（微内核/COW/NPU/页表自映射/滑动窗口/Hessian=0边界/高阶罗尔）+ 28 大纲动向，专门构造未见过的陌生题干训练考场现场建模能力！"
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
    const topic = (document.getElementById("examTopicInput").value || "").trim() || "按我近 7 天打卡与 STATE.md 最新进度自动匹配";
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
    const logLines = recentLogs.length
      ? recentLogs.map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]`).join("\n")
      : "- （暂无本地打卡，请直接参照 STATE.md 基线）";
    const prompt = `【出卷指令 · ${spec.name}（${todayISO(0)}）】\n- 考核科目：${subText}\n- 覆盖范围/章节：${topic}\n- 难度与配方铁律（严禁拿简单旧真题水卷！）：${spec.desc}\n- 我近 7 天实绩参考：\n${logLines}\n请直接输出【无答案闭卷试卷】（附每题分值与建议用时），隐藏全部答案和解析，等我闭卷做完拍草稿发你再按 150 分/135+ 严苛标准逐行扣步骤分批改并入库！`;
    const pre = document.getElementById("examPromptPreview");
    if (pre) { pre.textContent = prompt; pre.classList.remove("hidden"); }
    copyToClipboard(prompt, `📋 已复制「${spec.name.split("（")[0]}」出卷指令！`);
  };

  window.copyMonthlyExamPrompt = function () {
    const prompt = `【月考 · 阶段全真模考请求（${todayISO(0)}）】\n请根据我当前 Zaichek/kaoyan-11408-hub 的 STATE.md 进度，为我组一套对标 2027 真题难度的数一 + 408 阶段月考卷（隐藏答案），考完后给我生成《月度能力体检单》并同步 GitHub！`;
    copyToClipboard(prompt, "📋 已复制「月考指令」，发给 Antigravity 即可！");
  };

  window.downloadCalendarICS = function () {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Kaoyan11408Hub//Reminders//CN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE",
      "TZID:Asia/Shanghai",
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      "TZOFFSETFROM:+0800",
      "TZOFFSETTO:+0800",
      "TZNAME:CST",
      "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      "UID:kaoyan-11408-fri-eve@zaichek",
      "DTSTART;TZID=Asia/Shanghai:20270101T210000",
      "DTEND;TZID=Asia/Shanghai:20270101T211500",
      "RRULE:FREQ=WEEKLY;BYDAY=FR",
      "SUMMARY:⚠️明天周测！找Antigravity领周测卷",
      "DESCRIPTION:打开 https://zaichek.github.io/kaoyan-11408-hub/ 点「一键让AI出周测卷」，发给Antigravity生成周六90分钟闭卷卷！",
      "BEGIN:VALARM",
      "TRIGGER:-PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:明天周测，记得领卷！",
      "END:VALARM",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:kaoyan-11408-sat-exam@zaichek",
      "DTSTART;TZID=Asia/Shanghai:20270102T090000",
      "DTEND;TZID=Asia/Shanghai:20270102T103000",
      "RRULE:FREQ=WEEKLY;BYDAY=SA",
      "SUMMARY:⚔️11408闭卷周测开考(限时90分钟)",
      "DESCRIPTION:不看书不问AI独立完成！考完拍草稿发Antigravity逐行精批并同步入库。",
      "BEGIN:VALARM",
      "TRIGGER:-PT10M",
      "ACTION:DISPLAY",
      "DESCRIPTION:10分钟后闭卷周测开考！",
      "END:VALARM",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:kaoyan-11408-nightly@zaichek",
      "DTSTART;TZID=Asia/Shanghai:20261230T220000",
      "DTEND;TZID=Asia/Shanghai:20261230T221500",
      "RRULE:FREQ=DAILY",
      "SUMMARY:📝30秒打卡今日学习 & 刷10分钟7天复测",
      "DESCRIPTION:打开 https://zaichek.github.io/kaoyan-11408-hub/ 记录今天数一/408/英语学了啥，顺手清掉到期7天复测题！",
      "BEGIN:VALARM",
      "TRIGGER:-PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:30秒学习打卡时间到！",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kaoyan_11408_reminders.ics";
    a.click();
    toast("📅 已下载日历提醒文件！手机点开即可一键导入系统日程闹钟！");
  };

  // Dashboard
  function renderDashboard() {
    const today = todayISO(0);
    let errCnt = 0, untCnt = 0, dueCnt = 0, masteredCnt = 0;
    DB.questions.forEach(q => {
      const info = getQInfo(q);
      if (info.status === "error") errCnt++;
      if (info.status === "untested") untCnt++;
      if (info.status === "mastered") masteredCnt++;
      if (info.nextReview && info.nextReview <= today && info.status !== "mastered") dueCnt++;
    });
    const fixedErrata = DB.errata.filter(e => state.errataDone[e.id]).length;
    const remainErrata = DB.errata.length - fixedErrata;
    document.getElementById("errataBadge").textContent = remainErrata;
    renderSmartAlerts(dueCnt, remainErrata);
    renderDailyPlan();
    renderDailyLogs();

    document.getElementById("kpiGrid").innerHTML = `
      <div class="kpi"><div class="kpi-label">待杀错题 / 空白破冰</div><div class="kpi-val" style="color:var(--p0)">${errCnt} / ${untCnt}</div><div class="kpi-sub">总建档 ${DB.questions.length} 题（0 泛题库掺水）</div></div>
      <div class="kpi"><div class="kpi-label">真实独立闭卷提交</div><div class="kpi-val" style="color:var(--accent)">${state.attempts.length}</div><div class="kpi-sub">已 7 天闭卷销号 ${masteredCnt} 题</div></div>
      <div class="kpi"><div class="kpi-label">今日到期 7 天复测</div><div class="kpi-val" style="color:var(--p1)">${dueCnt}</div><div class="kpi-sub">看懂一律记 0 分，到期必回马枪</div></div>
      <div class="kpi"><div class="kpi-label">红笔改书排雷进度</div><div class="kpi-val" style="color:var(--ok)">${fixedErrata} / ${DB.errata.length}</div><div class="kpi-sub">含 P347 印反、P112/P348/P217 硬伤</div></div>
      <div class="kpi"><div class="kpi-label">全科知识节点 / 27-28补盲</div><div class="kpi-val">${DB.knowledge.length} / ${DB.knowledge.filter(k=>k.beyondWangdao).length}</div><div class="kpi-sub">P0 核弹节点共 ${DB.knowledge.filter(k=>k.priority==="P0").length} 个</div></div>
    `;

    // P0 Queue
    const p0Items = [
      { title: "红笔改完王道 OS 4 处最急硬伤（P347印反 / P112漏V / P348柱面 / P217可丢弃）", sub: `剩余 ${remainErrata} 条待打勾`, btn: "立刻核对", fn: "switchTab('errata')" },
      { title: "OS 第4-5章 79 道实锤错题 + 漏改 Q29 闭卷回马枪", sub: "聚焦格式化三步曲 / I/O分层 / 混合索引 / 位图除8", btn: "开刷 OS", fn: "startPresetDrill('os_err')" },
      { title: "数一 6 大失分惯性 + 12.29 云端 4 张新红牌（循环论证/反例前提）", sub: "同步补交诊断卷 Q19–22 与 5 道旧错题重算", btn: "开刷数一", fn: "startPresetDrill('math1')" },
      { title: "408 综合大题 0 动笔破冰 + 27年408/826 压轴母题", sub: "页表自映射 / Cache+TLB局部性 / 滑窗代码 / 最小临界区PV", btn: "开宰大题", fn: "startPresetDrill('27_826')" },
      { title: "DS 第 8 章排序封箱 + 启动王道计组系统一轮", sub: "今明两天收官排序，随后跟王道计组每章当天清习题", btn: "看知识图谱", fn: "jumpKnowledge('CO')" }
    ];
    document.getElementById("p0Queue").innerHTML = p0Items.map(it => `
      <div class="queue-item">
        <div><strong>${it.title}</strong><span>${it.sub}</span></div>
        <button class="btn btn-sm btn-primary" onclick="${it.fn}">${it.btn}</button>
      </div>
    `).join("");

    // Subject stats
    const subs = ["OS", "CO", "DS", "CN", "Math1"];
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

  function renderRoadmap() {
    const mode = state.roadmapMode || "priority";
    const rm = DB.roadmaps[mode];
    document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
    document.getElementById("roadmapDesc").textContent = rm.desc;
    document.getElementById("roadmapTimeline").innerHTML = rm.phases.map(p => `
      <div class="phase-box">
        <span class="tag ${mode === "priority" ? "tag-p0" : "tag-sub"}">${p.tag}</span>
        <h3>${p.period}</h3>
        <ul>${p.items.map(i => `<li>${i}</li>`).join("")}</ul>
      </div>
    `).join("");
  }

  document.querySelectorAll("#roadmapSwitch .seg-btn").forEach(b => {
    b.addEventListener("click", () => {
      state.roadmapMode = b.dataset.mode;
      saveState();
      renderRoadmap();
    });
  });

  window.jumpKnowledge = function (sub) {
    document.getElementById("kSubject").value = sub;
    switchTab("knowledge");
  };

  window.jumpQuestionsByK = function (kid, sub) {
    document.getElementById("qSubject").value = sub;
    document.getElementById("qPriority").value = "ALL";
    document.getElementById("qType").value = "ALL";
    document.getElementById("qStatus").value = "ALL";
    document.getElementById("qErrorTag").value = "ALL";
    document.getElementById("qSearch").value = "";
    window._filterKid = kid;
    switchTab("questions");
  };

  // Knowledge Taxonomy
  function renderKnowledge() {
    const sub = document.getElementById("kSubject").value;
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

    document.getElementById("kSummary").textContent = `当前筛选出 ${list.length} / ${DB.knowledge.length} 个完整上下文知识节点（P0: ${list.filter(x=>x.priority==="P0").length} · 含27/28补盲: ${list.filter(x=>x.beyondWangdao).length}）`;
    document.getElementById("knowledgeGrid").innerHTML = list.map(k => {
      const curSt = getKStatus(k);
      const linkedCount = DB.questions.filter(q => q.knowledgeId === k.id).length;
      const notesHtml = Array.isArray(k.coreNotes) && k.coreNotes.length
        ? `<details class="k-details" open><summary>📘 核心原理与易混深拆（${k.coreNotes.length}条 · 点击可折起）</summary><ul class="k-notes">${k.coreNotes.map(n => `<li>${escHTML(n)}</li>`).join("")}</ul></details>`
        : "";
      return `
        <div class="k-card">
          <div class="badges">
            <span class="tag tag-${k.priority.toLowerCase()}">${k.priority}</span>
            <span class="tag tag-sub">${SUB_LABELS[k.subject]} · ${escHTML(k.chapter)}</span>
            ${k.beyondWangdao ? `<span class="tag tag-beyond">27/28补盲</span>` : ""}
          </div>
          <h3>${escHTML(k.title)}</h3>
          ${k.prereqNext ? `<div class="k-flow"><strong>🔗 前后文脉络：</strong>${escHTML(k.prereqNext)}</div>` : ""}
          ${notesHtml}
          <div class="k-gap"><strong>🚀 27/28 级补盲与考法深挖：</strong>${escHTML(k.wangdaoGap)}</div>
          ${k.example ? `<div class="k-example"><strong>🧪 典型考场实战 / 反例：</strong>${escHTML(k.example)}</div>` : ""}
          <div class="k-mnem">⚡ 口诀：${escHTML(k.mnemonic)}</div>
          <div class="k-foot">
            <select onchange="setKStatus('${k.id}', this.value)">
              ${Object.entries(K_STATUS_LABELS).map(([v, l]) => `<option value="${v}" ${curSt===v?"selected":""}>${l}</option>`).join("")}
            </select>
            ${linkedCount > 0 ? `<button class="btn btn-sm btn-outline" onclick="jumpQuestionsByK('${k.id}','${k.subject}')">关联完整原题 (${linkedCount}) →</button>` : `<span class="muted">无绑定单题</span>`}
          </div>
        </div>
      `;
    }).join("");
  }

  window.setKStatus = function (id, val) {
    state.kState[id] = val;
    saveState();
    toast("已更新知识点掌握状态");
  };

  ["kSubject","kPriority","kStatus","kBeyondOnly","kSearch"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderKnowledge);
    document.getElementById(id).addEventListener("change", renderKnowledge);
  });

  // Questions & Errors
  function initErrorTags() {
    const counts = {};
    DB.questions.forEach(q => { counts[q.errorTag] = (counts[q.errorTag] || 0) + 1; });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const sel = document.getElementById("qErrorTag");
    sel.innerHTML = `<option value="ALL">全部错因聚类 (${sorted.length}类)</option>` +
      sorted.map(([t, c]) => `<option value="${t}">${t} (${c})</option>`).join("");
  }

  function getFilteredQuestions() {
    const sub = document.getElementById("qSubject").value;
    const pri = document.getElementById("qPriority").value;
    const qt = document.getElementById("qType").value;
    const st = document.getElementById("qStatus").value;
    const tag = document.getElementById("qErrorTag").value;
    const kw = document.getElementById("qSearch").value.trim().toLowerCase();

    return DB.questions.filter(q => {
      const info = getQInfo(q);
      if (window._filterKid && q.knowledgeId !== window._filterKid) return false;
      if (sub !== "ALL" && q.subject !== sub) return false;
      if (pri !== "ALL" && q.priority !== pri) return false;
      if (qt !== "ALL" && q.qType !== qt) return false;
      if (st !== "ALL" && info.status !== st) return false;
      if (tag !== "ALL" && q.errorTag !== tag) return false;
      if (kw && !(`${q.source} ${q.chapter} ${q.title} ${q.stem||""} ${(q.options||[]).join(" ")} ${q.errorTag} ${q.myMistake} ${q.analysis}`.toLowerCase().includes(kw))) return false;
      return true;
    });
  }

  function renderQuestions() {
    const list = getFilteredQuestions();
    const solvableCnt = list.filter(q => q.solvable !== false).length;
    const kidNote = window._filterKid
      ? ` · 已按知识节点过滤 <button class="btn btn-sm btn-ghost" onclick="window._filterKid=null;renderQuestions()">✕ 清除节点过滤</button>`
      : "";
    document.getElementById("qSummary").innerHTML = `共筛选出 <strong>${list.length}</strong> / ${DB.questions.length} 道真实建档题目（其中 <strong>${solvableCnt}</strong> 道含完整题干/选项，可在手机直接闭卷！）${kidNote}`;

    document.getElementById("questionList").innerHTML = list.map(q => {
      const info = getQInfo(q);
      const revText = info.nextReview ? ` · 下次复测: ${info.nextReview}` : "";
      const stemText = q.stem || q.title;
      const optsHtml = Array.isArray(q.options) && q.options.length
        ? `<div class="q-options-static">${q.options.map(o => `<div class="q-opt-line">${escHTML(o)}</div>`).join("")}</div>`
        : "";
      const solveBadge = q.solvable === false
        ? `<span class="tag tag-p1">📖 需对照实体书配图</span>`
        : `<span class="tag tag-ok">✅ 完整原题可闭卷</span>`;
      return `
        <div class="q-card">
          <div class="q-top">
            <div class="badges">
              <span class="tag tag-${q.priority.toLowerCase()}">${q.priority}</span>
              <span class="tag tag-sub">${SUB_LABELS[q.subject]} · ${escHTML(q.chapter)}</span>
              <span class="tag tag-muted">${escHTML(q.qType)}</span>
              ${solveBadge}
              <span class="tag tag-p1">错因：${escHTML(q.errorTag)}</span>
              <span class="tag ${info.status==="mastered"?"tag-ok":"tag-muted"}">${Q_STATUS_LABELS[info.status]}${revText}</span>
            </div>
            <span class="muted">${escHTML(q.source)}</span>
          </div>
          <div class="q-title">📌 考点标签：${escHTML(q.title)}</div>
          <div class="q-stem">${escHTML(stemText)}</div>
          ${optsHtml}
          <div class="q-mistake"><strong>我的原错/状态：</strong>${escHTML(q.myMistake)}</div>
          <div id="ans-${q.id}" class="q-answer-box hidden">
            <div><strong>✅ 标准答案：</strong>${escHTML(q.answer)}</div>
            <div style="margin-top:6px"><strong>💡 核心解析：</strong>${escHTML(q.analysis)}</div>
          </div>
          <div class="q-actions">
            <button class="btn btn-sm btn-outline" onclick="toggleAns('${q.id}')">👁️ 展开/隐藏解析</button>
            ${q.solvable !== false ? `<button class="btn btn-sm btn-primary" onclick="startSingleDrill('${q.id}')">⚔️ 单独闭卷做这题</button>` : ""}
            <button class="btn btn-sm btn-ok" onclick="rateQuestion('${q.id}','pass',true)">✅ 闭卷独立对 (+7天)</button>
            <button class="btn btn-sm btn-warn" onclick="rateQuestion('${q.id}','understand',true)">🟡 看懂=0分 (+1天)</button>
            <button class="btn btn-sm btn-danger" onclick="rateQuestion('${q.id}','fail',true)">❌ 卡壳重灾</button>
          </div>
        </div>
      `;
    }).join("");
  }

  window.startSingleDrill = function (qid) {
    const q = DB.questions.find(x => x.id === qid);
    if (!q) return;
    switchTab("drill");
    launchDrill([q], `🎯 单题闭卷精练 · ${q.source}`);
  };

  window.toggleAns = function (id) {
    document.getElementById("ans-" + id).classList.toggle("hidden");
  };

  window.rateQuestion = function (qid, result, rerenderList = false) {
    const prev = state.qState[qid] || { passCount: 0 };
    const now = todayISO(0);
    if (result === "pass") {
      const pc = (prev.passCount || 0) + 1;
      state.qState[qid] = {
        status: pc >= 2 ? "mastered" : "review7",
        passCount: pc,
        lastAttempt: now,
        nextReview: pc >= 2 ? null : todayISO(7)
      };
      toast(pc >= 2 ? "🏆 两次独立闭卷通关，正式销号！" : "✅ 独立做对！已排入 7 天后复测队列");
    } else if (result === "understand") {
      state.qState[qid] = {
        status: "pending",
        passCount: 0,
        lastAttempt: now,
        nextReview: todayISO(1)
      };
      toast("🟡 已按铁律记 0 分，明日闭卷回马枪！");
    } else {
      state.qState[qid] = {
        status: "error",
        passCount: 0,
        lastAttempt: now,
        nextReview: todayISO(1)
      };
      toast("🔴 已标为高频重灾，明日优先突击！");
    }
    state.attempts.push({ qid, result, date: new Date().toISOString() });
    saveState();
    if (rerenderList) renderQuestions();
    renderDashboard();
  };

  ["qSubject","qPriority","qType","qStatus","qErrorTag","qSearch"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => { window._filterKid = null; renderQuestions(); });
    document.getElementById(id).addEventListener("change", () => { window._filterKid = null; renderQuestions(); });
  });

  // Closed-Book Drill Engine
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
      name = "🔥 全科 P0 核弹突击（100%完整原题）";
    } else if (preset === "os_err") {
      pool = shuffle(solvablePool.filter(q => q.subject === "OS" && getQInfo(q).status === "error")).slice(0, 15);
      name = "💻 OS 错题回马枪（完整题干+A/B/C/D互动判分）";
    } else if (preset === "math1") {
      pool = solvablePool.filter(q => q.subject === "Math1");
      name = "🧮 数一 6 大惯性 & 云端红牌（全真原题）";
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
      name = "🧱 0 动笔综合大题 & 代码破冰";
    }
    launchDrill(pool, name);
  };

  window.startFilteredDrill = function () {
    const pool = getFilteredQuestions().filter(q => q.solvable !== false);
    switchTab("drill");
    launchDrill(pool, "🎯 当前筛选自定义闭卷组（已自动过滤需配纸质图题）");
  };

  function launchDrill(pool, name) {
    if (!pool.length) {
      toast("该分组当前暂无待刷题目（可能已全通关或尚未排期）！");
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
          <button class="btn btn-primary" onclick="copySyncMarkdown()">📋 复制战报发给 Antigravity</button>
          <button class="btn btn-outline" onclick="switchTab('dashboard')">📊 回总览看新水位</button>
        </div>
      `;
      return;
    }
    const q = drillDeck[drillIdx];
    const hasOpts = Array.isArray(q.options) && q.options.length > 0;
    const stemText = q.stem || q.title;
    document.getElementById("drillProgress").textContent = ` 第 ${drillIdx + 1} / ${drillDeck.length} 题`;
    document.getElementById("drillCardBody").innerHTML = `
      <div class="badges">
        <span class="tag tag-${q.priority.toLowerCase()}">${q.priority}</span>
        <span class="tag tag-sub">${SUB_LABELS[q.subject]} · ${escHTML(q.chapter)}</span>
        <span class="tag tag-muted">${escHTML(q.qType)}</span>
        <span class="tag tag-muted">${escHTML(q.source)}</span>
      </div>
      <div class="q-stem" style="margin-top:10px;font-size:14.5px">${escHTML(stemText)}</div>
      ${hasOpts ? `
        <div class="drill-opts" id="drillOpts">
          ${q.options.map((o, i) => `<button class="opt-btn" data-idx="${i}" onclick="pickDrillOption(${i})">${escHTML(o)}</button>`).join("")}
        </div>
        <div id="optFeedback" class="opt-feedback hidden"></div>
      ` : `
        <p class="muted">先闭卷在草稿纸上完整推导/写代码（绝不边看解析边点头！），写完再点下方揭晓核对！</p>
      `}
      <button id="revealBtn" class="btn btn-primary" onclick="revealDrill()">👁️ ${hasOpts ? "直接跳过选项查看标答与解析" : "揭晓标答与历史踩坑"}</button>
      <div id="drillReveal" class="hidden" style="margin-top:12px">
        <div class="q-mistake"><strong>上次你踩的坑：</strong>${escHTML(q.myMistake)}（错因：${escHTML(q.errorTag)}）</div>
        <div class="q-answer-box">
          <div><strong>✅ 标准答案：</strong>${escHTML(q.answer)}</div>
          <div style="margin-top:6px"><strong>💡 核心解析：</strong>${escHTML(q.analysis)}</div>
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
      fb.textContent = `🎉 选对了（${pickedLetter}）！确认不是蒙的就点下方「✅ 独立一次做对 (+7天复测)」吧~`;
    } else {
      fb.className = "opt-feedback bad";
      fb.textContent = `💥 踩坑啦！你选了 ${pickedLetter}，正确答案是 ${correctLetter || q.answer} —— 看清解析，按铁律记 0 分或标重灾！`;
    }
    revealDrill();
  };

  window.revealDrill = function () {
    document.getElementById("revealBtn").classList.add("hidden");
    document.getElementById("drillReveal").classList.remove("hidden");
  };

  window.nextDrill = function (res) {
    drillStats[res]++;
    rateQuestion(drillDeck[drillIdx].id, res, false);
    drillIdx++;
    renderDrillCard();
  };

  // Errata
  function renderErrata() {
    const done = DB.errata.filter(e => state.errataDone[e.id]).length;
    document.getElementById("errataProgressText").textContent = `已红笔订正 ${done} / ${DB.errata.length}`;
    document.getElementById("errataBadge").textContent = DB.errata.length - done;
    document.getElementById("errataList").innerHTML = DB.errata.map(e => {
      const checked = !!state.errataDone[e.id];
      return `
        <div class="errata-item ${checked ? "fixed" : ""}">
          <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleErrata('${e.id}', this.checked)" />
          <div>
            <div class="badges">
              <span class="tag tag-p0">${escHTML(e.severity)}</span>
              <span class="tag tag-sub">${SUB_LABELS[e.subject]} · ${escHTML(e.page)}</span>
            </div>
            ${e.context ? `<div class="errata-ctx"><strong>📖 原书/笔记完整上下文：</strong>\n${escHTML(e.context)}</div>` : ""}
            <div class="errata-wrong"><strong>❌ 原错/印反：</strong>${escHTML(e.wrong)}</div>
            ${e.whyWrong ? `<div class="errata-why"><strong>💣 底层原理（为什么错 & 怎么坑你）：</strong>${escHTML(e.whyWrong)}</div>` : ""}
            <div class="errata-fix"><strong>✅ 红笔逐字改法：</strong>${escHTML(e.fix)}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  window.toggleErrata = function (id, val) {
    state.errataDone[id] = val;
    saveState();
    renderErrata();
  };

  // Mnemonics & Sync
  function renderMnemonics() {
    const sub = document.getElementById("mSubject").value;
    const list = DB.mnemonics.filter(m => sub === "ALL" || m.subject === sub);
    document.getElementById("mnemonicGrid").innerHTML = list.map(m => `
      <div class="m-card" onclick="copyText('${m.title}：${m.text.replace(/'/g, "")}')">
        <span class="tag tag-sub">${SUB_LABELS[m.subject]}</span>
        <h4>${m.title}</h4>
        <p>${m.text}</p>
      </div>
    `).join("");
  }
  document.getElementById("mSubject").addEventListener("change", renderMnemonics);

  window.copyText = function (txt) {
    copyToClipboard(txt, "已复制口诀到剪贴板！");
  };

  window.exportSnapshot = function () {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kaoyan_11408_progress_${todayISO(0)}.json`;
    a.click();
    toast("已导出学习进度快照 JSON！");
  };

  window.copySyncMarkdown = function () {
    const fixed = DB.errata.filter(e => state.errataDone[e.id]).length;
    const passed = DB.questions.filter(q => getQInfo(q).status === "review7").length;
    const mastered = DB.questions.filter(q => getQInfo(q).status === "mastered").length;
    const recent = state.attempts.slice(-10).map(a => `- ${a.date.slice(0,10)} | \`${a.qid}\` → ${a.result}`).join("\n") || "- 暂无闭卷提交";
    const recentLogs = (state.dailyLogs || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-7)
      .map(l => `- ${l.date} (${l.hours}h)：数一[${l.math||"-"}]｜408[${l.cs408||"-"}]｜英一[${l.eng||"-"}]${l.note ? `｜备注:${l.note}` : ""}`).join("\n") || "- 暂无每日打卡";
    const md = `【11408 工作台同步汇报 · ${todayISO(0)}】\n- 累计独立闭卷提交：${state.attempts.length} 次\n- 7天复测队列：${passed} 题｜正式闭卷销号：${mastered} 题\n- 红笔改书进度：${fixed} / ${DB.errata.length}\n- 近 7 天学习打卡：\n${recentLogs}\n- 最近10次刷题提交：\n${recent}\n请帮我同步更新到 Zaichek/kaoyan-11408-hub 的 STATE.md 并推送！`;
    const pre = document.getElementById("syncPreview");
    pre.textContent = md;
    pre.classList.remove("hidden");
    copyToClipboard(md, "已复制同步汇报，直接粘贴给 Antigravity 即可！");
  };

  document.getElementById("importFile").addEventListener("change", (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        state = obj.state || obj;
        if (!Array.isArray(state.dailyLogs)) state.dailyLogs = [];
        if (!state.mmOverrides) state.mmOverrides = {};
        if (!state.mmCustomChildren) state.mmCustomChildren = {};
        if (!state.mmCollapsed) state.mmCollapsed = {};
        saveState();
        initHeader(); renderDashboard(); renderMindMap(); renderErrata();
        toast("已成功导入学习进度快照！");
      } catch (e) { toast("JSON 格式无效，导入失败"); }
    };
    reader.readAsText(f);
  });

  window.resetProgress = function () {
    if (!confirm("确定清空本机保存的闭卷打勾、导图自定义与进度记录吗？")) return;
    state = { qState: {}, kState: {}, errataDone: {}, attempts: [], dailyLogs: [], mmOverrides: {}, mmCustomChildren: {}, mmCollapsed: {}, dark: state.dark, roadmapMode: state.roadmapMode };
    saveState();
    renderDashboard(); renderMindMap(); renderKnowledge(); renderQuestions(); renderErrata();
    toast("已重置本地练习记录");
  };

  // ==================== Interactive Dynamic Mind Maps & Experience Bank ====================
  let currentMMKey = "math1";
  const MM_STATUS_ORDER = ["todo", "active", "danger", "done"];
  const MM_STATUS_LABELS = {
    todo: "⚪ 待开",
    active: "🟡 推进中",
    danger: "🔴 重灾/P0",
    done: "🟢 已封箱"
  };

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
      <div class="mm-item">
        <div class="mm-node-card st-${ns.status}">
          <div class="mm-node-head">
            <div class="mm-node-left">
              ${hasKids ? `<button class="mm-toggle" onclick="toggleMMNode('${node.id}')" title="展开/收起分支">${isCollapsed ? "▸" : "▾"}</button>` : `<span style="width:22px;text-align:center;color:var(--muted)">•</span>`}
              <button class="mm-status-btn st-${ns.status}" onclick="cycleMMStatus('${node.id}','${ns.status}')" title="点击切换该节点进度状态">${MM_STATUS_LABELS[ns.status]}</button>
              <span class="mm-label">${escHTML(ns.label)}</span>
            </div>
            <div class="mm-node-ops">
              <button class="btn btn-sm btn-ghost" onclick="editMMNote('${node.id}')" title="修改/补充个人备注">✏️备注</button>
              <button class="btn btn-sm btn-ghost" onclick="addMMChild('${node.id}')" title="在此分支下新增子节点">➕子节点</button>
            </div>
          </div>
          ${ns.note ? `<div class="mm-note">${escHTML(ns.note)}</div>` : ""}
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

  window.toggleMMNode = function (id) {
    state.mmCollapsed[id] = !state.mmCollapsed[id];
    saveState();
    renderMindMap();
  };

  window.toggleAllMM = function (expand) {
    const root = DB.mindmaps && DB.mindmaps[currentMMKey];
    if (!root) return;
    function walk(n, d) {
      if (d >= 1) state.mmCollapsed[n.id] = !expand;
      getMergedChildren(n).forEach(c => walk(c, d + 1));
    }
    walk(root, 0);
    saveState();
    renderMindMap();
  };

  window.cycleMMStatus = function (id, cur) {
    const next = MM_STATUS_ORDER[(MM_STATUS_ORDER.indexOf(cur) + 1) % MM_STATUS_ORDER.length];
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { status: next });
    saveState();
    renderMindMap();
    toast(`节点状态已切为 ${MM_STATUS_LABELS[next]}！`);
  };

  function findMMNode(node, id) {
    if (!node) return null;
    if (node.id === id) return node;
    for (const c of getMergedChildren(node)) {
      const f = findMMNode(c, id);
      if (f) return f;
    }
    return null;
  }

  window.editMMNote = function (id) {
    const root = DB.mindmaps && DB.mindmaps[currentMMKey];
    const node = findMMNode(root, id);
    const cur = node ? getNodeState(node).note : "";
    const val = prompt("编辑/补充该节点备注（会保存在本机，也可一键同步给 AI 永久入库）：", cur);
    if (val === null) return;
    state.mmOverrides[id] = Object.assign({}, state.mmOverrides[id] || {}, { note: val.trim() });
    saveState();
    renderMindMap();
    toast("✅ 已更新节点备注！");
  };

  window.addMMChild = function (parentId) {
    const title = prompt("输入要新增的子节点标题（例如：Stolz定理专题 / 第8章归并排序坑）：");
    if (!title || !title.trim()) return;
    const note = prompt("顺手写一句核心要点/提醒（可留空）：") || "";
    const newId = `mm-custom-${Date.now()}`;
    if (!Array.isArray(state.mmCustomChildren[parentId])) state.mmCustomChildren[parentId] = [];
    state.mmCustomChildren[parentId].push({ id: newId, label: title.trim(), status: "active", note: note.trim(), children: [] });
    state.mmCollapsed[parentId] = false;
    saveState();
    renderMindMap();
    toast("✨ 已新增自定义导图子节点！");
  };

  window.exportMindMapMD = function () {
    const root = DB.mindmaps && DB.mindmaps[currentMMKey];
    if (!root) return;
    const lines = [];
    function emit(n, depth) {
      const ns = getNodeState(n);
      const prefix = depth < 6 ? "#".repeat(depth + 1) + " " : "  ".repeat(depth - 5) + "- ";
      lines.push(`${prefix}[${MM_STATUS_LABELS[ns.status]}] ${ns.label}`);
      if (ns.note) lines.push(`> ${ns.note.replace(/\n/g, "\n> ")}`);
      lines.push("");
      getMergedChildren(n).forEach(c => emit(c, depth + 1));
    }
    emit(root, 0);
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kaoyan_${currentMMKey}_mindmap_${todayISO(0)}.md`;
    a.click();
    toast("📥 已导出标准 Markdown 导图大纲（可直接导入 XMind / Markmap / Obsidian）！");
  };

  window.copyMindMapSync = function () {
    const ovEntries = Object.entries(state.mmOverrides || {}).map(([id, v]) => `- 节点 \`${id}\`：状态=${v.status||"不变"}｜备注=${v.note||"不变"}`);
    const customEntries = Object.entries(state.mmCustomChildren || {}).flatMap(([pid, arr]) =>
      (arr || []).map(c => `- 在 \`${pid}\` 下新增子节点「${c.label}」(${c.status})：${c.note||"无"}`)
    );
    const body = (ovEntries.concat(customEntries)).join("\n") || "- （尚未在本机手动修改导图，请按我口头新要求调整）";
    const msg = `【动态思维导图同步请求 · ${todayISO(0)}】\n请帮我把以下思维导图调整永久同步到 Zaichek/kaoyan-11408-hub 的数学一/408 导图并重新发布：\n${body}`;
    copyToClipboard(msg, "📋 已复制导图调整指令，发给 Antigravity 即可永久更新！");
  };

  window.renderExperiences = function () {
    const listEl = document.getElementById("experienceList");
    if (!listEl || !DB.experiences) return;
    const sub = document.getElementById("expSubject").value;
    const src = document.getElementById("expSource").value;
    const kw = (document.getElementById("expSearch").value || "").trim().toLowerCase();
    const list = DB.experiences.filter(e => {
      if (sub !== "ALL" && e.subject !== sub) return false;
      if (src !== "ALL" && e.source !== src) return false;
      if (kw && !(`${e.title} ${e.trigger} ${e.rule} ${e.pitfall} ${e.origin}`.toLowerCase().includes(kw))) return false;
      return true;
    });
    document.getElementById("expSummary").textContent = `当前筛选出 ${list.length} / ${DB.experiences.length} 条实战经验（🌟 本人悟出 ${list.filter(x=>x.source==="self").length} · 🩸 血泪踩坑 ${list.filter(x=>x.source==="pitfall").length} · 🤖 AI考场SOP ${list.filter(x=>x.source==="ai").length}）`;
    listEl.innerHTML = list.map(e => `
      <div class="exp-card src-${e.source}">
        <div class="badges">
          <span class="tag ${e.source==="self"?"tag-p1":e.source==="pitfall"?"tag-p0":"tag-sub"}">${escHTML(e.sourceLabel)}</span>
          <span class="tag tag-muted">${SUB_LABELS[e.subject] || e.subject}</span>
        </div>
        <h3>${escHTML(e.title)}</h3>
        <div class="exp-trigger"><strong>🎯 何时触发：</strong>${escHTML(e.trigger)}</div>
        <div class="exp-rule"><strong>⚡ 考场动作 / 实战铁律：</strong>\n${escHTML(e.rule)}</div>
        <div class="exp-pitfall"><strong>💣 曾踩的坑 / 警示：</strong>${escHTML(e.pitfall)}</div>
        <div class="exp-origin">📌 来源：${escHTML(e.origin)}</div>
      </div>
    `).join("");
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
