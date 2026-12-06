/**
 * ============================================================================
 * 半導體職涯探索平台 — 主程式邏輯（app.js）
 * ============================================================================
 * 職責：
 * 1. 從 CAREERS_DATA 渲染「職業探索首頁」與「職業深度探索頁」
 * 2. 處理關鍵字搜尋、產業鏈分類篩選與薪資維度切換
 * 3. 管理「引導思考」與「我的思考筆記」本地儲存（localStorage）
 * 4. 提供一鍵複製、下載 .txt 筆記與安全清空確認
 * ============================================================================
 */

(function () {
  "use strict";

  const STORAGE_KEY = "semi_career_mvp_notes_v1";

  // 應用程式狀態
  const state = {
    view: "explore", // "explore" | "detail"
    activeCareerId: "process-engineer",
    searchQuery: "",
    chainFilter: "all", // "all" | "upstream" | "midstream" | "downstream"
    salaryTab: "experienceAnnual",
    notes: loadNotesFromStorage()
  };

  // 安全讀取 localStorage（避免無痕或受限環境報錯）
  function loadNotesFromStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return parsed;
        }
      }
    } catch (err) {
      // 忽略本地儲存限制，改用記憶體保存
    }
    return {
      answers: {},
      selectedConditions: [],
      customCondition: "",
      tradeoffNote: "",
      stance: ""
    };
  }

  function saveNotesToStorage() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes));
    } catch (err) {
      // 受限瀏覽環境仍可於本次瀏覽期間保存於 state
    }
  }

  // 安全 HTML 跳脫，避免使用者輸入內容破壞版面
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCareerById(id) {
    return (window.CAREERS_DATA || []).find(function (c) {
      return c.id === id;
    });
  }

  function getAnsweredCount(career) {
    if (!career || !career.reflections) return 0;
    return career.reflections.filter(function (q) {
      const val = state.notes.answers && state.notes.answers[q.id];
      return val && val.trim().length > 0;
    }).length;
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove("hidden");
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(function () {
      toast.classList.add("hidden");
    }, 2400);
  }

  // 更新導覽列與側邊進度徽章
  function updateNoteCounters() {
    const career = getCareerById("process-engineer");
    const answered = getAnsweredCount(career);
    const total = career && career.reflections ? career.reflections.length : 4;

    const badge = document.getElementById("nav-note-count");
    if (badge) {
      badge.textContent = String(answered);
    }

    const progressText = document.getElementById("toc-progress-text");
    const progressFill = document.getElementById("toc-progress-fill");
    if (progressText && progressFill) {
      progressText.textContent = answered + " / " + total + " 題";
      const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
      progressFill.style.width = pct + "%";
    }
  }

  // ---------------- 首頁：職業探索列表 ----------------
  function renderExploreGrid() {
    const grid = document.getElementById("career-grid");
    const countEl = document.getElementById("result-count");
    if (!grid) return;

    const query = state.searchQuery.trim().toLowerCase();
    const list = (window.CAREERS_DATA || []).filter(function (item) {
      const matchStage =
        state.chainFilter === "all" || item.chainStage === state.chainFilter;
      if (!matchStage) return false;
      if (!query) return true;

      const haystack = [
        item.name,
        item.englishName,
        item.chainLabel,
        item.tagline,
        (item.quickFacts || []).join(" "),
        (item.searchKeywords || []).join(" ")
      ]
        .join(" ")
        .toLowerCase();
      return haystack.indexOf(query) !== -1;
    });

    if (countEl) {
      countEl.textContent = "顯示 " + list.length + " 個職業方向";
    }

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
        "<p>找不到符合「" +
        escapeHtml(state.searchQuery) +
        "」的職業，試試看搜尋「無塵室」、「輪班」、「IC」或切換產業鏈分類。</p>" +
        '<button type="button" class="btn btn-secondary" id="reset-filter-btn">重設搜尋與篩選</button>' +
        "</div>";

      const resetBtn = document.getElementById("reset-filter-btn");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          state.searchQuery = "";
          state.chainFilter = "all";
          const input = document.getElementById("search-input");
          if (input) input.value = "";
          updateClearSearchVisibility();
          syncFilterButtons();
          renderExploreGrid();
        });
      }
      return;
    }

    grid.innerHTML = list
      .map(function (item) {
        const isOpen = item.status === "available";
        const answered = isOpen ? getAnsweredCount(item) : 0;
        const totalQ = isOpen && item.reflections ? item.reflections.length : 0;

        return (
          '<article class="career-card ' +
          (isOpen ? "available" : "coming-soon") +
          '">' +
          "<div>" +
          '<div class="card-badges">' +
          '<span class="chain-badge">' +
          escapeHtml(item.chainLabel) +
          "</span>" +
          '<span class="status-badge ' +
          (isOpen ? "open" : "soon") +
          '">' +
          (isOpen ? "● MVP 完整開放" : "即將開放") +
          "</span>" +
          "</div>" +
          "<h3>" +
          escapeHtml(item.name) +
          "</h3>" +
          '<p class="career-en">' +
          escapeHtml(item.englishName) +
          "</p>" +
          '<p class="career-tagline">' +
          escapeHtml(item.tagline) +
          "</p>" +
          '<div class="fact-chips">' +
          (item.quickFacts || [])
            .map(function (f) {
              return '<span class="fact-chip">' + escapeHtml(f) + "</span>";
            })
            .join("") +
          "</div>" +
          "</div>" +
          '<div class="card-footer">' +
          '<span class="card-progress-text">' +
          (isOpen
            ? "思考記錄：" + answered + " / " + totalQ + " 題"
            : "第二版開放完整內容") +
          "</span>" +
          '<button type="button" class="btn ' +
          (isOpen ? "btn-primary" : "btn-secondary") +
          '" data-career-action="' +
          escapeHtml(item.id) +
          '">' +
          (isOpen ? "開始深入探索 →" : "查看職業預覽") +
          "</button>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function syncFilterButtons() {
    document.querySelectorAll(".filter-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.stage === state.chainFilter);
    });
  }

  function updateClearSearchVisibility() {
    const clearBtn = document.getElementById("clear-search-btn");
    if (!clearBtn) return;
    clearBtn.classList.toggle("hidden", state.searchQuery.trim().length === 0);
  }

  // ---------------- 職業深度探索頁 ----------------
  function renderSourceBar(note) {
    if (!note) return "";
    return (
      '<div class="source-bar">' +
      "<span><strong>資料來源：</strong>" +
      escapeHtml(note.source) +
      "</span>" +
      "<span><strong>統計年份：</strong>" +
      escapeHtml(note.year) +
      "</span>" +
      "<span><strong>適用條件：</strong>" +
      escapeHtml(note.condition) +
      "</span>" +
      "</div>"
    );
  }

  function renderReflectionCard(q) {
    const savedValue = (state.notes.answers && state.notes.answers[q.id]) || "";
    const hasValue = savedValue.trim().length > 0;

    return (
      '<section class="reflection-card" id="reflect-' +
      escapeHtml(q.id) +
      '">' +
      '<div class="reflection-header">' +
      '<span class="reflection-tag">' +
      escapeHtml(q.tag) +
      "</span>" +
      '<span class="save-status" id="status-' +
      escapeHtml(q.id) +
      '">' +
      (hasValue ? "✓ 已自動儲存於本機瀏覽器" : "尚未填寫（無標準答案）") +
      "</span>" +
      "</div>" +
      '<h3 class="reflection-question">' +
      escapeHtml(q.question) +
      "</h3>" +
      '<p class="reflection-hint">' +
      escapeHtml(q.hint) +
      "</p>" +
      '<textarea class="reflection-textarea" data-reflection-id="' +
      escapeHtml(q.id) +
      '" placeholder="' +
      escapeHtml(q.placeholder) +
      '">' +
      escapeHtml(savedValue) +
      "</textarea>" +
      '<div class="reflection-footer">' +
      "<span>你的回答只會留在這台裝置的瀏覽器中，不會評分也不會判定適合與否。</span>" +
      '<button type="button" class="jump-link-btn" data-open-drawer="true">在思考筆記中檢視總整理</button>' +
      "</div>" +
      "</section>"
    );
  }

  function renderSalaryDataset(career) {
    const container = document.getElementById("salary-chart-wrap");
    if (!container) return;

    const comp = career.sections.compensation;
    const dataset = comp.datasets[state.salaryTab] || comp.datasets.experienceAnnual;

    const rowsHtml = dataset.rows
      .map(function (row) {
        const p25Pct = Math.min(100, Math.round((row.p25 / dataset.maxScale) * 100));
        const p75Pct = Math.min(100, Math.round((row.p75 / dataset.maxScale) * 100));
        const avgPct = Math.min(100, Math.round((row.avg / dataset.maxScale) * 100));
        const rangeWidth = Math.max(4, p75Pct - p25Pct);

        return (
          '<div class="salary-row">' +
          '<div class="salary-row-top">' +
          '<span class="salary-row-label">' +
          escapeHtml(row.label) +
          "</span>" +
          '<span class="salary-row-meta">平均 <strong>' +
          row.avg +
          " " +
          escapeHtml(dataset.unit) +
          "</strong>（P25～P75：" +
          row.p25 +
          "～" +
          row.p75 +
          " 萬｜" +
          escapeHtml(row.sample) +
          "）</span>" +
          "</div>" +
          '<div class="salary-bar-bg" title="淺色為 P25～P75 區間，深色為平均值">' +
          '<div class="salary-bar-range" style="left:' +
          p25Pct +
          "%;width:" +
          rangeWidth +
          '%;"></div>' +
          '<div class="salary-bar-avg" style="left:0;width:' +
          avgPct +
          '%;"></div>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    container.innerHTML =
      '<div class="salary-chart">' +
      rowsHtml +
      "</div>" +
      renderSourceBar(dataset.sourceNote);
  }

  function renderCareerDetail(careerId) {
    const career = getCareerById(careerId);
    if (!career || career.status !== "available") return;

    state.activeCareerId = career.id;

    // 標題區
    document.getElementById("detail-chain").textContent = career.chainLabel;
    document.getElementById("detail-title").textContent = career.name;
    document.getElementById("detail-tagline").textContent = career.tagline;
    document.getElementById("detail-facts").innerHTML = (career.quickFacts || [])
      .map(function (f) {
        return '<span class="detail-fact-pill">' + escapeHtml(f) + "</span>";
      })
      .join("");

    const s = career.sections;
    const findReflectionAfter = function (sectionKey) {
      return (career.reflections || [])
        .filter(function (q) {
          return q.afterSection === sectionKey;
        })
        .map(renderReflectionCard)
        .join("");
    };

    const contentEl = document.getElementById("detail-content");
    contentEl.innerHTML =
      // 1. 工作內容
      '<article class="info-section" id="sec-dailyWork">' +
      '<span class="section-kicker">01 / 工作內容</span>' +
      "<h2>" + escapeHtml(s.dailyWork.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.dailyWork.summary) + "</p>" +
      '<div class="task-grid">' +
      s.dailyWork.tasks
        .map(function (t) {
          return (
            '<div class="task-item"><h3>' +
            escapeHtml(t.heading) +
            "</h3><p>" +
            escapeHtml(t.detail) +
            "</p></div>"
          );
        })
        .join("") +
      "</div>" +
      renderSourceBar(s.dailyWork.sourceNote) +
      "</article>" +
      findReflectionAfter("dailyWork") +

      // 2. 薪資與福利
      '<article class="info-section" id="sec-compensation">' +
      '<span class="section-kicker">02 / 薪資與福利</span>' +
      "<h2>" + escapeHtml(s.compensation.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.compensation.summary) + "</p>" +
      '<ul class="bullet-list">' +
      s.compensation.highlights
        .map(function (h) {
          return "<li>" + escapeHtml(h) + "</li>";
        })
        .join("") +
      "</ul>" +
      '<div class="salary-tabs" id="salary-tabs">' +
      Object.keys(s.compensation.datasets)
        .map(function (key) {
          const ds = s.compensation.datasets[key];
          return (
            '<button type="button" class="salary-tab ' +
            (state.salaryTab === key ? "active" : "") +
            '" data-salary-tab="' +
            escapeHtml(key) +
            '">' +
            escapeHtml(ds.label) +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div id="salary-chart-wrap"></div>' +
      renderSourceBar(s.compensation.extraReference) +
      "</article>" +
      findReflectionAfter("compensation") +

      // 3. 工作環境
      '<article class="info-section" id="sec-environment">' +
      '<span class="section-kicker">03 / 工作環境</span>' +
      "<h2>" + escapeHtml(s.environment.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.environment.summary) + "</p>" +
      '<div class="task-grid">' +
      s.environment.points
        .map(function (p) {
          return (
            '<div class="task-item"><h3>' +
            escapeHtml(p.label) +
            "</h3><p>" +
            escapeHtml(p.detail) +
            "</p></div>"
          );
        })
        .join("") +
      "</div>" +
      renderSourceBar(s.environment.sourceNote) +
      "</article>" +

      // 4. 工時與生活型態
      '<article class="info-section" id="sec-workLife">' +
      '<span class="section-kicker">04 / 工時與生活型態</span>' +
      "<h2>" + escapeHtml(s.workLife.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.workLife.summary) + "</p>" +
      '<div class="roadmap-list">' +
      s.workLife.points
        .map(function (p) {
          return (
            '<div class="task-item"><h3>' +
            escapeHtml(p.label) +
            "</h3><p>" +
            escapeHtml(p.detail) +
            "</p></div>"
          );
        })
        .join("") +
      "</div>" +
      renderSourceBar(s.workLife.sourceNote) +
      "</article>" +
      findReflectionAfter("workLife") +

      // 5. 所需能力
      '<article class="info-section" id="sec-skills">' +
      '<span class="section-kicker">05 / 所需能力</span>' +
      "<h2>" + escapeHtml(s.skills.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.skills.summary) + "</p>" +
      '<div class="two-col-grid">' +
      '<div class="sub-card"><h3>專業與工具能力</h3><ul class="bullet-list">' +
      s.skills.hardSkills
        .map(function (sk) {
          return "<li>" + escapeHtml(sk) + "</li>";
        })
        .join("") +
      "</ul></div>" +
      '<div class="sub-card"><h3>職場與軟實力</h3><ul class="bullet-list">' +
      s.skills.softSkills
        .map(function (sk) {
          return "<li>" + escapeHtml(sk) + "</li>";
        })
        .join("") +
      "</ul></div>" +
      "</div>" +
      renderSourceBar(s.skills.sourceNote) +
      "</article>" +

      // 6. 相關科系與學習路徑
      '<article class="info-section" id="sec-education">' +
      '<span class="section-kicker">06 / 相關科系與學習路徑</span>' +
      "<h2>" + escapeHtml(s.education.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.education.summary) + "</p>" +
      '<ul class="bullet-list">' +
      s.education.keyStats
        .map(function (st) {
          return "<li>" + escapeHtml(st) + "</li>";
        })
        .join("") +
      "</ul>" +
      '<div class="roadmap-list">' +
      s.education.roadmap
        .map(function (r) {
          return (
            '<div class="roadmap-item">' +
            '<span class="roadmap-stage">' + escapeHtml(r.stage) + "</span>" +
            "<div>" + escapeHtml(r.actions) + "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>" +
      renderSourceBar(s.education.sourceNote) +
      "</article>" +

      // 7. 職業發展與未來性
      '<article class="info-section" id="sec-outlook">' +
      '<span class="section-kicker">07 / 職業發展與未來性</span>' +
      "<h2>" + escapeHtml(s.outlook.title) + "</h2>" +
      '<p class="section-lead">' + escapeHtml(s.outlook.summary) + "</p>" +
      '<ul class="bullet-list">' +
      s.outlook.trends
        .map(function (tr) {
          return "<li>" + escapeHtml(tr) + "</li>";
        })
        .join("") +
      "</ul>" +
      '<div class="related-grid">' +
      s.outlook.paths
        .map(function (pt) {
          return (
            '<div class="task-item"><h3>' +
            escapeHtml(pt.direction) +
            "</h3><p>" +
            escapeHtml(pt.detail) +
            "</p></div>"
          );
        })
        .join("") +
      "</div>" +
      renderSourceBar(s.outlook.sourceNote) +
      "</article>" +
      findReflectionAfter("outlook") +

      // 延伸探索區
      '<article class="info-section" id="sec-related">' +
      '<span class="section-kicker">延伸探索・自由比較</span>' +
      "<h2>從這份工作延伸，看看其他半導體職業</h2>" +
      '<p class="section-lead">了解一份工作的現實面後，如果發現某個條件吸引你，或某個代價讓你卻步，都可以順著想法探索相鄰的職業角色。</p>' +
      '<div class="related-grid">' +
      (career.relatedCareers || [])
        .map(function (rel) {
          const target = getCareerById(rel.careerId);
          if (!target) return "";
          return (
            '<div class="related-card">' +
            "<div>" +
            '<p class="related-reason">' + escapeHtml(rel.bridgeReason) + "</p>" +
            "<h3>" + escapeHtml(target.name) + "</h3>" +
            "<p>" + escapeHtml(target.tagline) + "</p>" +
            "</div>" +
            '<button type="button" class="btn btn-secondary" data-career-action="' +
            escapeHtml(target.id) +
            '">查看職業預覽</button>' +
            "</div>"
          );
        })
        .join("") +
      "</div>" +
      "</article>";

    renderSalaryDataset(career);
    updateNoteCounters();
  }

  // 切換視圖（explore / detail）
  function switchView(nextView, careerId) {
    state.view = nextView;
    const exploreEl = document.getElementById("explore-view");
    const detailEl = document.getElementById("detail-view");

    if (nextView === "detail") {
      renderCareerDetail(careerId || state.activeCareerId);
      exploreEl.classList.add("hidden");
      detailEl.classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      detailEl.classList.add("hidden");
      exploreEl.classList.remove("hidden");
      renderExploreGrid();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // ---------------- 我的思考筆記（側邊抽屜） ----------------
  function renderDrawerContent() {
    const career = getCareerById("process-engineer");
    const listEl = document.getElementById("drawer-answers-list");
    const tagsEl = document.getElementById("condition-tags-wrap");
    const customInput = document.getElementById("custom-condition-input");
    const tradeoffInput = document.getElementById("tradeoff-note-input");

    if (listEl && career) {
      listEl.innerHTML = career.reflections
        .map(function (q) {
          const ans = (state.notes.answers && state.notes.answers[q.id]) || "";
          const filled = ans.trim().length > 0;
          return (
            '<div class="note-summary-item">' +
            '<p class="note-summary-q">' + escapeHtml(q.tag) + "：" + escapeHtml(q.question) + "</p>" +
            (filled
              ? '<p class="note-summary-a">' + escapeHtml(ans) + "</p>"
              : '<p class="note-summary-empty"><span>尚未寫下想法</span><button type="button" class="jump-link-btn" data-jump-question="' +
                escapeHtml(q.id) +
                '">前往填寫</button></p>') +
            "</div>"
          );
        })
        .join("");
    }

    if (tagsEl) {
      const selected = state.notes.selectedConditions || [];
      tagsEl.innerHTML = (window.CONDITION_TAGS || [])
        .map(function (tag) {
          const isSelected = selected.indexOf(tag) !== -1;
          return (
            '<button type="button" class="condition-chip ' +
            (isSelected ? "selected" : "") +
            '" data-condition-tag="' +
            escapeHtml(tag) +
            '">' +
            (isSelected ? "✓ " : "+ ") +
            escapeHtml(tag) +
            "</button>"
          );
        })
        .join("");
    }

    if (customInput) customInput.value = state.notes.customCondition || "";
    if (tradeoffInput) tradeoffInput.value = state.notes.tradeoffNote || "";

    document.querySelectorAll(".stance-btn").forEach(function (btn) {
      btn.classList.toggle("selected", btn.dataset.stance === state.notes.stance);
    });
  }

  function openDrawer() {
    renderDrawerContent();
    document.getElementById("notes-drawer").classList.remove("hidden");
  }

  function closeDrawer() {
    document.getElementById("notes-drawer").classList.add("hidden");
  }

  function buildPlainTextReport() {
    const career = getCareerById("process-engineer");
    const lines = [];
    lines.push("========================================");
    lines.push("半導體職涯探索平台 — 個人思考筆記");
    lines.push("探索職業：" + (career ? career.name : "半導體製程工程師"));
    lines.push("整理日期：" + new Date().toLocaleDateString("zh-TW"));
    lines.push("========================================\n");

    lines.push("【一、閱讀過程中的引導思考】");
    if (career && career.reflections) {
      career.reflections.forEach(function (q, idx) {
        const ans = (state.notes.answers && state.notes.answers[q.id]) || "（尚未填寫）";
        lines.push((idx + 1) + ". " + q.question);
        lines.push("   我的想法：" + ans.trim() + "\n");
      });
    }

    lines.push("【二、個人條件與取捨整理】");
    const conds = (state.notes.selectedConditions || []).slice();
    if (state.notes.customCondition && state.notes.customCondition.trim()) {
      conds.push(state.notes.customCondition.trim());
    }
    lines.push("- 我最重視的條件：" + (conds.length ? conds.join("、") : "（尚未勾選或填寫）"));
    lines.push(
      "- 我願意／較難接受的代價：" +
        (state.notes.tradeoffNote && state.notes.tradeoffNote.trim()
          ? state.notes.tradeoffNote.trim()
          : "（尚未填寫）")
    );
    lines.push("- 目前的初步態度：" + (state.notes.stance || "（尚未選擇）"));
    lines.push("\n※ 本筆記僅供個人職涯探索與討論參考，不含標準答案或適性評分。");

    return lines.join("\n");
  }

  function copyNotesToClipboard() {
    const text = buildPlainTextReport();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showToast("已複製思考筆記，可直接貼到學習歷程或筆記軟體！");
        })
        .catch(function () {
          fallbackCopy(text);
        });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("已複製思考筆記！");
    } catch (err) {
      showToast("無法自動複製，請改用「下載文字檔」。");
    }
    document.body.removeChild(ta);
  }

  function downloadNotesAsTxt() {
    const text = buildPlainTextReport();
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "半導體職涯思考筆記_製程工程師.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("已下載思考筆記文字檔（.txt）！");
  }

  // ---------------- 頁內彈窗（職業預覽 / 清空確認） ----------------
  function openInfoModal(title, body, showConfirmClear) {
    const modal = document.getElementById("app-modal");
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").textContent = body;
    document
      .getElementById("modal-confirm-clear")
      .classList.toggle("hidden", !showConfirmClear);
    modal.classList.remove("hidden");
  }

  function closeInfoModal() {
    document.getElementById("app-modal").classList.add("hidden");
  }

  // ---------------- 事件綁定初始化 ----------------
  function bindEvents() {
    // 頂部導覽
    document.getElementById("brand-home-btn").addEventListener("click", function () {
      switchView("explore");
    });
    document.getElementById("nav-explore-btn").addEventListener("click", function () {
      switchView("explore");
    });
    document.getElementById("nav-notes-btn").addEventListener("click", openDrawer);
    document.getElementById("toc-open-notes-btn").addEventListener("click", openDrawer);
    document.getElementById("back-to-explore-btn").addEventListener("click", function () {
      switchView("explore");
    });

    // 搜尋與清除搜尋
    const searchInput = document.getElementById("search-input");
    searchInput.addEventListener("input", function (e) {
      state.searchQuery = e.target.value;
      updateClearSearchVisibility();
      renderExploreGrid();
    });

    document.getElementById("clear-search-btn").addEventListener("click", function () {
      state.searchQuery = "";
      searchInput.value = "";
      updateClearSearchVisibility();
      renderExploreGrid();
      searchInput.focus();
    });

    // 產業鏈分類篩選
    document.querySelectorAll(".filter-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.chainFilter = btn.dataset.stage;
        syncFilterButtons();
        renderExploreGrid();
      });
    });

    // 職業卡片點擊（事件委派，涵蓋首頁與延伸探索區）
    document.addEventListener("click", function (e) {
      const actionBtn = e.target.closest("[data-career-action]");
      if (actionBtn) {
        const id = actionBtn.dataset.careerAction;
        const career = getCareerById(id);
        if (!career) return;
        if (career.status === "available") {
          switchView("detail", career.id);
        } else {
          openInfoModal(
            career.name + "（即將開放）",
            career.previewNote || "此職業將於下一階段更新完整探索內容。",
            false
          );
        }
        return;
      }

      // 薪資圖表維度切換
      const salaryBtn = e.target.closest("[data-salary-tab]");
      if (salaryBtn) {
        state.salaryTab = salaryBtn.dataset.salaryTab;
        document.querySelectorAll("[data-salary-tab]").forEach(function (b) {
          b.classList.toggle("active", b.dataset.salaryTab === state.salaryTab);
        });
        const career = getCareerById(state.activeCareerId);
        if (career) renderSalaryDataset(career);
        return;
      }

      // 開啟思考筆記抽屜
      if (e.target.closest("[data-open-drawer]")) {
        openDrawer();
        return;
      }

      // 從筆記抽屜跳轉到特定思考題
      const jumpBtn = e.target.closest("[data-jump-question]");
      if (jumpBtn) {
        const qid = jumpBtn.dataset.jumpQuestion;
        closeDrawer();
        if (state.view !== "detail") {
          switchView("detail", "process-engineer");
        }
        window.setTimeout(function () {
          const target = document.getElementById("reflect-" + qid);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
        return;
      }

      // 條件標籤切換
      const chip = e.target.closest("[data-condition-tag]");
      if (chip) {
        const tag = chip.dataset.conditionTag;
        const arr = state.notes.selectedConditions || [];
        const idx = arr.indexOf(tag);
        if (idx === -1) {
          arr.push(tag);
        } else {
          arr.splice(idx, 1);
        }
        state.notes.selectedConditions = arr;
        saveNotesToStorage();
        renderDrawerContent();
      }
    });

    // 側邊目錄平滑捲動
    document.querySelectorAll(".toc-link").forEach(function (link) {
      link.addEventListener("click", function () {
        const targetId = link.dataset.target;
        const el = document.getElementById(targetId);
        if (el) {
          document.querySelectorAll(".toc-link").forEach(function (l) {
            l.classList.remove("active");
          });
          link.classList.add("active");
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // 引導思考輸入框即時自動儲存
    document.addEventListener("input", function (e) {
      const ta = e.target.closest("[data-reflection-id]");
      if (!ta) return;
      const qid = ta.dataset.reflectionId;
      if (!state.notes.answers) state.notes.answers = {};
      state.notes.answers[qid] = ta.value;
      saveNotesToStorage();
      updateNoteCounters();

      const statusEl = document.getElementById("status-" + qid);
      if (statusEl) {
        statusEl.textContent =
          ta.value.trim().length > 0
            ? "✓ 已自動儲存於本機瀏覽器"
            : "尚未填寫（無標準答案）";
      }
    });

    // 抽屜總結欄位即時儲存
    document
      .getElementById("custom-condition-input")
      .addEventListener("input", function (e) {
        state.notes.customCondition = e.target.value;
        saveNotesToStorage();
      });

    document
      .getElementById("tradeoff-note-input")
      .addEventListener("input", function (e) {
        state.notes.tradeoffNote = e.target.value;
        saveNotesToStorage();
      });

    document.querySelectorAll(".stance-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.notes.stance =
          state.notes.stance === btn.dataset.stance ? "" : btn.dataset.stance;
        saveNotesToStorage();
        renderDrawerContent();
      });
    });

    // 抽屜操作按鈕
    document.getElementById("close-drawer-btn").addEventListener("click", closeDrawer);
    document.getElementById("notes-drawer").addEventListener("click", function (e) {
      if (e.target.id === "notes-drawer") closeDrawer();
    });
    document.getElementById("copy-notes-btn").addEventListener("click", copyNotesToClipboard);
    document.getElementById("download-notes-btn").addEventListener("click", downloadNotesAsTxt);
    document.getElementById("clear-notes-btn").addEventListener("click", function () {
      openInfoModal(
        "確認清空思考筆記？",
        "清空後將會移除你目前在這台瀏覽器中填寫的所有思考回答與條件整理，且無法復原。",
        true
      );
    });

    // 彈窗按鈕
    document.getElementById("modal-close-btn").addEventListener("click", closeInfoModal);
    document.getElementById("app-modal").addEventListener("click", function (e) {
      if (e.target.id === "app-modal") closeInfoModal();
    });
    document.getElementById("modal-confirm-clear").addEventListener("click", function () {
      state.notes = {
        answers: {},
        selectedConditions: [],
        customCondition: "",
        tradeoffNote: "",
        stance: ""
      };
      saveNotesToStorage();
      closeInfoModal();
      updateNoteCounters();
      renderDrawerContent();
      if (state.view === "detail") {
        renderCareerDetail(state.activeCareerId);
      } else {
        renderExploreGrid();
      }
      showToast("已清空所有思考筆記");
    });

    // ESC 鍵關閉彈窗或抽屜
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeInfoModal();
        closeDrawer();
      }
    });
  }

  // 啟動應用程式
  function init() {
    bindEvents();
    renderExploreGrid();
    updateNoteCounters();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
