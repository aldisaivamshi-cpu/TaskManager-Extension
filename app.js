/* TaskManager Extension — Main UI Controller
 * Shared across popup.html and dashboard.html (zero inline handlers for MV3 CSP).
 */
(function () {
  "use strict";

  const STORE = window.TaskManagerStore;

  const ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    tomorrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    tasksEmpty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    reading: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'
  };

  let state = STORE.createDefaultState();
  let activeTab = "tasks";
  let selectedDate = STORE.todayKey(0);
  let taskFilter = "all";
  let editingTaskId = null;

  let activeSubjectId = "all";
  let activeNoteId = null;
  let noteSearch = "";
  let noteSaveTimer = null;

  let readingFilter = "unread";
  let readingSearch = "";

  let historyFilter = "all";

  let toastTimer = null;
  let undoCallback = null;

  // Focus Timer state
  let focusPresetMins = 25;
  let focusSecondsLeft = 25 * 60;
  let focusInterval = null;
  let focusRunning = false;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shiftDate(dateKey, deltaDays) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + deltaDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function formatDateHeading(dateKey) {
    const today = STORE.todayKey(0);
    const yesterday = STORE.todayKey(-1);
    const tomorrow = STORE.todayKey(1);
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const short = dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    if (dateKey === today) return `Today · ${short}`;
    if (dateKey === yesterday) return `Yesterday · ${short}`;
    if (dateKey === tomorrow) return `Tomorrow · ${short}`;
    return short;
  }

  function formatShortDay(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(undefined, { weekday: "narrow" });
  }

  function formatTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    } catch (_) {
      return "";
    }
  }

  function getSubject(id) {
    return state.subjects.find((s) => s.id === id) || state.subjects[0] || { id: "sub_general", name: "General", color: "#007A99" };
  }

  function pushHistory(type, action, title, subjectId, dateKey) {
    state.history.unshift({
      id: STORE.makeId("hist"),
      type,
      action,
      title,
      subjectId: subjectId || (state.subjects[0] && state.subjects[0].id) || "sub_general",
      date: dateKey || STORE.todayKey(0),
      timestamp: new Date().toISOString()
    });
    if (state.history.length > 250) {
      state.history = state.history.slice(0, 250);
    }
  }

  async function persist() {
    state = await STORE.saveState(state);
    updateTabCounts();
  }

  function showToast(message, actionLabel, onAction) {
    const el = $("toast");
    const msgEl = $("toast-message");
    const actionBtn = $("toast-action");

    msgEl.textContent = message;
    undoCallback = onAction || null;

    if (actionLabel && onAction) {
      actionBtn.textContent = actionLabel;
      actionBtn.style.display = "inline-block";
    } else {
      actionBtn.style.display = "none";
    }

    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
      undoCallback = null;
    }, actionLabel ? 4200 : 2500);
  }

  function applyTheme() {
    const isDark = state.settings.theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    $("theme-icon-moon").style.display = isDark ? "none" : "block";
    $("theme-icon-sun").style.display = isDark ? "block" : "none";
    const dmToggle = $("setting-dark-mode");
    if (dmToggle) dmToggle.checked = isDark;
  }

  function populateSubjectSelects() {
    const optionsHtml = state.subjects
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join("");

    ["task-subject-select", "note-subject-select", "reading-subject-select"].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = optionsHtml;
      if (prev && state.subjects.some((s) => s.id === prev)) {
        sel.value = prev;
      }
    });
  }

  function updateTabCounts() {
    const today = STORE.todayKey(0);
    const activeToday = state.tasks.filter((t) => t.date === today && !t.done).length;
    const unreadCount = state.reading.filter((r) => !r.read).length;

    const ct = $("count-tasks");
    const cr = $("count-reading");
    if (ct) ct.textContent = String(activeToday);
    if (cr) cr.textContent = String(unreadCount);
  }

  function switchTab(tab) {
    if (activeTab === "notes" && tab !== "notes") {
      flushNoteSave();
    }
    activeTab = tab;
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isMatch = btn.dataset.tab === tab;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `view-${tab}`);
    });
    if (tab === "tasks") renderTasks();
    if (tab === "notes") renderNotes();
    if (tab === "reading") renderReading();
    if (tab === "history") renderHistory();
  }

  /* ================== TASKS ================== */
  function renderTasks() {
    const today = STORE.todayKey(0);
    $("date-label-text").textContent = formatDateHeading(selectedDate);
    $("date-picker").value = selectedDate;
    $("btn-jump-today").style.display = selectedDate === today ? "none" : "inline-flex";

    const streak = STORE.calculateStreak(state);
    $("streak-pill").textContent = `${streak} day streak`;

    const dayTasks = state.tasks.filter((t) => t.date === selectedDate);
    const doneCount = dayTasks.filter((t) => t.done).length;
    const totalCount = dayTasks.length;
    const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

    $("progress-label").innerHTML = `<strong>${doneCount} of ${totalCount}</strong> completed`;
    $("progress-pct").textContent = `${pct}%`;
    $("progress-fill").style.width = `${pct}%`;
    $("btn-clear-done").style.display = doneCount > 0 ? "inline-flex" : "none";

    let filtered = dayTasks;
    if (taskFilter === "active") filtered = dayTasks.filter((t) => !t.done);
    if (taskFilter === "done") filtered = dayTasks.filter((t) => t.done);

    // Keep incomplete tasks on top, sorted by priority
    const prioRank = { high: 0, medium: 1, low: 2 };
    filtered = [...filtered].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pr = (prioRank[a.priority] ?? 1) - (prioRank[b.priority] ?? 1);
      if (pr !== 0) return pr;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });

    const listEl = $("task-list");
    if (filtered.length === 0) {
      const msg =
        totalCount === 0
          ? "No tasks planned for this day yet."
          : taskFilter === "done"
          ? "Nothing completed yet — tick a task off to see it here."
          : "All caught up for this day.";
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.tasksEmpty}</div>
          <h3>${totalCount === 0 ? "Plan your study day" : "All clear"}</h3>
          <p>${escapeHtml(msg)}</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((t) => {
        const sub = getSubject(t.subjectId);
        const isEditing = editingTaskId === t.id;
        const estBadge =
          t.estimateMin && Number(t.estimateMin) > 0
            ? `<span class="meta-tag">${ICONS.clock}<span>${Number(t.estimateMin)}m</span></span>`
            : "";

        return `
          <div class="task-item ${t.done ? "done" : ""}" data-task-id="${escapeHtml(t.id)}">
            <button type="button" class="check-btn ${t.done ? "checked" : ""}" data-action="toggle" aria-label="${t.done ? "Mark incomplete" : "Mark complete"}">
              ${ICONS.check}
            </button>
            <div class="task-body">
              ${
                isEditing
                  ? `<input type="text" class="inline-edit-input" data-edit-input value="${escapeHtml(t.title)}" maxlength="160" />`
                  : `<div class="task-title" data-action="edit" title="Click to edit">${escapeHtml(t.title)}</div>`
              }
              <div class="task-subrow">
                <span class="subject-chip"><span class="dot" style="background:${escapeHtml(sub.color)}"></span>${escapeHtml(sub.name)}</span>
                <span class="priority-pill priority-${escapeHtml(t.priority || "medium")}">${escapeHtml(t.priority || "medium")}</span>
                ${estBadge}
              </div>
            </div>
            <div class="task-actions">
              ${
                !t.done
                  ? `<button type="button" class="icon-btn" data-action="move-tomorrow" title="Move to next day" aria-label="Move task to next day">${ICONS.tomorrow}</button>`
                  : ""
              }
              <button type="button" class="icon-btn" data-action="edit" title="Edit task" aria-label="Edit task">${ICONS.edit}</button>
              <button type="button" class="icon-btn danger" data-action="delete" title="Delete task" aria-label="Delete task">${ICONS.trash}</button>
            </div>
          </div>
        `;
      })
      .join("");

    if (editingTaskId) {
      const input = listEl.querySelector("[data-edit-input]");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        input.addEventListener("keydown", async (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            await commitTaskEdit(editingTaskId, input.value);
          } else if (e.key === "Escape") {
            editingTaskId = null;
            renderTasks();
          }
        });
        input.addEventListener("blur", async () => {
          if (editingTaskId) await commitTaskEdit(editingTaskId, input.value);
        });
      }
    }
  }

  async function commitTaskEdit(taskId, newTitle) {
    const clean = newTitle.trim();
    const task = state.tasks.find((t) => t.id === taskId);
    editingTaskId = null;
    if (task && clean && clean !== task.title) {
      task.title = clean;
      await persist();
      showToast("Task updated");
    }
    renderTasks();
  }

  async function addTask(e) {
    e.preventDefault();
    const titleInput = $("task-title-input");
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      return;
    }

    const subjectId = $("task-subject-select").value || (state.subjects[0] && state.subjects[0].id);
    const priority = $("task-priority-select").value || "medium";
    const estimateRaw = parseInt($("task-estimate-input").value, 10);
    const estimateMin = Number.isFinite(estimateRaw) && estimateRaw > 0 ? Math.min(480, estimateRaw) : 0;

    state.tasks.unshift({
      id: STORE.makeId("tsk"),
      title,
      date: selectedDate,
      subjectId,
      priority,
      done: false,
      estimateMin,
      createdAt: new Date().toISOString(),
      completedAt: null
    });
    pushHistory("task", "added", title, subjectId, selectedDate);
    titleInput.value = "";
    $("task-estimate-input").value = "";
    await persist();
    renderTasks();
    titleInput.focus();
  }

  async function handleTaskListClick(e) {
    const actionEl = e.target.closest("[data-action]");
    const itemEl = e.target.closest("[data-task-id]");
    if (!actionEl || !itemEl) return;

    const id = itemEl.dataset.taskId;
    const action = actionEl.dataset.action;
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const task = state.tasks[idx];

    if (action === "toggle") {
      task.done = !task.done;
      task.completedAt = task.done ? new Date().toISOString() : null;
      if (task.done) {
        pushHistory("task", "completed", task.title, task.subjectId, task.date);
      }
      await persist();
      renderTasks();
    } else if (action === "edit") {
      editingTaskId = id;
      renderTasks();
    } else if (action === "move-tomorrow") {
      const nextDay = shiftDate(task.date, 1);
      task.date = nextDay;
      await persist();
      renderTasks();
      showToast(`Moved to ${formatDateHeading(nextDay)}`);
    } else if (action === "delete") {
      const [removed] = state.tasks.splice(idx, 1);
      await persist();
      renderTasks();
      showToast("Task deleted", "Undo", async () => {
        state.tasks.splice(Math.min(idx, state.tasks.length), 0, removed);
        await persist();
        renderTasks();
      });
    }
  }

  /* ================== NOTES ================== */
  function getFilteredNotes() {
    const q = noteSearch.trim().toLowerCase();
    return state.notes
      .filter((n) => (activeSubjectId === "all" ? true : n.subjectId === activeSubjectId))
      .filter((n) =>
        !q
          ? true
          : (n.title || "").toLowerCase().includes(q) || (n.content || "").toLowerCase().includes(q)
      )
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  }

  function renderNotes() {
    const pillsEl = $("subject-pills");
    pillsEl.innerHTML =
      `<button type="button" class="subject-pill ${activeSubjectId === "all" ? "active" : ""}" data-subject="all"><span class="subject-pill-inner">All subjects</span><span style="opacity:.65;font-size:11px;">${state.notes.length}</span></button>` +
      state.subjects
        .map((s) => {
          const count = state.notes.filter((n) => n.subjectId === s.id).length;
          return `<button type="button" class="subject-pill ${activeSubjectId === s.id ? "active" : ""}" data-subject="${escapeHtml(s.id)}">
            <span class="subject-pill-inner"><span class="dot" style="background:${escapeHtml(s.color)}"></span>${escapeHtml(s.name)}</span>
            <span style="opacity:.65;font-size:11px;">${count}</span>
          </button>`;
        })
        .join("") +
      `<button type="button" class="subject-pill" id="btn-show-new-subject">+ Subject</button>`;

    const addSubBtn = $("btn-show-new-subject");
    if (addSubBtn) {
      addSubBtn.addEventListener("click", () => {
        $("new-subject-form").classList.add("open");
        $("new-subject-name").focus();
      });
    }

    const filtered = getFilteredNotes();
    if (activeNoteId && !filtered.some((n) => n.id === activeNoteId)) {
      activeNoteId = filtered[0] ? filtered[0].id : null;
    } else if (!activeNoteId && filtered.length > 0) {
      activeNoteId = filtered[0].id;
    }

    const listEl = $("note-list-items");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="font-size:12px;color:var(--muted);text-align:center;padding:8px 0;">No notes found. Click <strong>+ Note</strong> to create one.</div>`;
    } else {
      listEl.innerHTML = filtered
        .map((n) => {
          const preview = (n.content || "").replace(/\s+/g, " ").trim().slice(0, 56) || "Empty note";
          return `
            <button type="button" class="note-item-btn ${n.id === activeNoteId ? "active" : ""}" data-note-id="${escapeHtml(n.id)}">
              <div class="note-item-title">${escapeHtml(n.title || "Untitled note")}</div>
              <div class="note-item-preview">${escapeHtml(preview)}</div>
            </button>
          `;
        })
        .join("");
    }

    const editor = $("note-editor-card");
    const activeNote = state.notes.find((n) => n.id === activeNoteId);
    if (!activeNote) {
      editor.style.opacity = "0.6";
      $("note-title-input").value = "";
      $("note-content-input").value = "";
      $("note-title-input").disabled = true;
      $("note-content-input").disabled = true;
      $("note-subject-select").disabled = true;
      $("btn-delete-note").disabled = true;
      $("note-saved-status").textContent = "Create a note to start";
    } else {
      editor.style.opacity = "1";
      $("note-title-input").disabled = false;
      $("note-content-input").disabled = false;
      $("note-subject-select").disabled = false;
      $("btn-delete-note").disabled = false;
      if (document.activeElement !== $("note-title-input")) {
        $("note-title-input").value = activeNote.title || "";
      }
      if (document.activeElement !== $("note-content-input")) {
        $("note-content-input").value = activeNote.content || "";
      }
      $("note-subject-select").value = activeNote.subjectId || state.subjects[0].id;
      $("note-saved-status").textContent = "Saved";
    }
  }

  function syncNoteItemPreview(note) {
    const safeId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(note.id) : note.id;
    const activeBtn = $("note-list-items").querySelector(`[data-note-id="${safeId}"]`);
    if (activeBtn) {
      const titleEl = activeBtn.querySelector(".note-item-title");
      const previewEl = activeBtn.querySelector(".note-item-preview");
      if (titleEl) titleEl.textContent = note.title || "Untitled note";
      if (previewEl) {
        previewEl.textContent =
          (note.content || "").replace(/\s+/g, " ").trim().slice(0, 56) || "Empty note";
      }
    }
  }

  async function flushNoteSave() {
    clearTimeout(noteSaveTimer);
    noteSaveTimer = null;
    const note = state.notes.find((n) => n.id === activeNoteId);
    if (!note) return;
    const nextTitle = $("note-title-input").value;
    const nextContent = $("note-content-input").value;
    const nextSubject = $("note-subject-select").value || note.subjectId;
    if (
      note.title === nextTitle &&
      note.content === nextContent &&
      note.subjectId === nextSubject
    ) {
      return;
    }
    note.title = nextTitle;
    note.content = nextContent;
    note.subjectId = nextSubject;
    note.updatedAt = new Date().toISOString();
    syncNoteItemPreview(note);
    await persist();
    $("note-saved-status").textContent = "Saved";
  }

  function scheduleNoteSave() {
    const note = state.notes.find((n) => n.id === activeNoteId);
    if (!note) return;
    // Update visible sidebar preview immediately while typing
    syncNoteItemPreview({
      id: note.id,
      title: $("note-title-input").value,
      content: $("note-content-input").value
    });
    $("note-saved-status").textContent = "Saving...";
    clearTimeout(noteSaveTimer);
    noteSaveTimer = setTimeout(async () => {
      await flushNoteSave();
    }, 250);
  }

  async function createNewNote() {
    const subjectId = activeSubjectId !== "all" ? activeSubjectId : (state.subjects[0] && state.subjects[0].id) || "sub_general";
    const note = {
      id: STORE.makeId("note"),
      subjectId,
      title: "Untitled note",
      content: "",
      updatedAt: new Date().toISOString()
    };
    state.notes.unshift(note);
    activeNoteId = note.id;
    pushHistory("note", "created", "Untitled note", subjectId, STORE.todayKey(0));
    await persist();
    renderNotes();
    $("note-title-input").focus();
    $("note-title-input").select();
  }

  async function addSubject(e) {
    e.preventDefault();
    const input = $("new-subject-name");
    const name = input.value.trim();
    if (!name) return;
    if (state.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      showToast("Subject already exists");
      return;
    }
    const color = STORE.SUBJECT_COLORS[state.subjects.length % STORE.SUBJECT_COLORS.length];
    const sub = { id: STORE.makeId("sub"), name, color };
    state.subjects.push(sub);
    activeSubjectId = sub.id;
    input.value = "";
    $("new-subject-form").classList.remove("open");
    await persist();
    populateSubjectSelects();
    renderNotes();
    showToast(`Added subject "${name}"`);
  }

  /* ================== READING LIST ================== */
  function renderReading() {
    const q = readingSearch.trim().toLowerCase();
    const items = state.reading
      .filter((r) => {
        if (readingFilter === "unread") return !r.read;
        if (readingFilter === "read") return r.read;
        return true;
      })
      .filter((r) =>
        !q
          ? true
          : (r.title || "").toLowerCase().includes(q) ||
            (r.domain || "").toLowerCase().includes(q) ||
            (r.note || "").toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.read !== b.read) return a.read ? 1 : -1;
        return (b.savedAt || "").localeCompare(a.savedAt || "");
      });

    const listEl = $("reading-list");
    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.reading}</div>
          <h3>${readingFilter === "read" ? "No finished reads yet" : "Your reading list is clear"}</h3>
          <p>${readingFilter === "read" ? "Mark saved links as read to track them here." : "Click 'Save current tab' above to bookmark any article or document."}</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = items
      .map((r) => {
        const sub = getSubject(r.subjectId);
        const safeHref = STORE.sanitizeUrl(r.url) || "#";
        const initial = (r.domain || r.title || "L").charAt(0).toUpperCase();
        return `
          <div class="reading-item ${r.read ? "is-read" : ""}" data-reading-id="${escapeHtml(r.id)}">
            <div class="domain-badge">${escapeHtml(initial)}</div>
            <div class="reading-body">
              <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="reading-link">${escapeHtml(r.title || r.domain || r.url)}</a>
              <div class="reading-domain">${escapeHtml(r.domain || r.url)}</div>
              ${r.note ? `<div class="reading-note">${escapeHtml(r.note)}</div>` : ""}
              <div class="reading-footer">
                <span class="subject-chip"><span class="dot" style="background:${escapeHtml(sub.color)}"></span>${escapeHtml(sub.name)}</span>
                <div class="reading-actions">
                  <button type="button" class="btn btn-xs ${r.read ? "btn-ghost" : "btn-outline"}" data-action="toggle-read">${r.read ? "Mark unread" : "Mark read"}</button>
                  <button type="button" class="icon-btn danger" style="width:24px;height:24px;" data-action="delete" title="Delete link" aria-label="Delete link">${ICONS.trash}</button>
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function saveReadingItem({ url, title, subjectId, note }) {
    const cleanUrl = STORE.sanitizeUrl(url);
    if (!cleanUrl) {
      showToast("Please enter a valid http(s) URL");
      return false;
    }
    if (state.reading.some((r) => r.url === cleanUrl)) {
      showToast("That link is already saved");
      return false;
    }
    const domain = STORE.extractDomain(cleanUrl);
    const cleanTitle = (title || "").trim() || domain || cleanUrl;
    const subId = subjectId || (state.subjects[0] && state.subjects[0].id) || "sub_general";

    state.reading.unshift({
      id: STORE.makeId("read"),
      title: cleanTitle,
      url: cleanUrl,
      domain,
      subjectId: subId,
      note: (note || "").trim(),
      read: false,
      savedAt: new Date().toISOString(),
      readAt: null
    });
    pushHistory("reading", "saved", cleanTitle, subId, STORE.todayKey(0));
    await persist();
    renderReading();
    showToast("Saved to Reading list");
    return true;
  }

  async function saveCurrentBrowserTab() {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        const tab = tabs && tabs[0];
        if (!tab || !tab.url || /^chrome|^edge|^about|^moz-extension/i.test(tab.url)) {
          showToast("Can't save browser system pages");
          return;
        }
        await saveReadingItem({
          url: tab.url,
          title: tab.title,
          subjectId: $("reading-subject-select").value,
          note: ""
        });
      });
    } else {
      // Friendly preview fallback when opened outside extension runtime
      $("reading-form").classList.add("open");
      $("reading-url-input").value = window.location.href;
      $("reading-title-input").value = document.title;
      $("reading-url-input").focus();
      showToast("Tab capture works when loaded as an extension");
    }
  }

  /* ================== HISTORY ================== */
  function renderHistory() {
    const tasksDone = state.tasks.filter((t) => t.done).length;
    const itemsRead = state.reading.filter((r) => r.read).length;
    const streak = STORE.calculateStreak(state);

    $("stat-tasks-done").textContent = String(tasksDone);
    $("stat-items-read").textContent = String(itemsRead);
    $("stat-streak").textContent = String(streak);

    // 7-day completion bar chart
    const days = [];
    for (let i = -6; i <= 0; i++) {
      const key = STORE.todayKey(i);
      const count = state.tasks.filter((t) => t.done && (t.completedAt ? t.completedAt.slice(0, 10) : t.date) === key).length;
      days.push({ key, label: formatShortDay(key), count, isToday: i === 0 });
    }
    const totalWeek = days.reduce((sum, d) => sum + d.count, 0);
    const maxCount = Math.max(1, ...days.map((d) => d.count));

    $("chart-total-label").textContent = `${totalWeek} completed`;
    $("weekly-chart").innerHTML = days
      .map((d) => {
        const pct = d.count === 0 ? 0 : Math.max(10, Math.round((d.count / maxCount) * 100));
        return `
          <div class="bar-col ${d.isToday ? "is-today" : ""}" title="${escapeHtml(formatDateHeading(d.key))}: ${d.count} tasks done">
            <span class="bar-count">${d.count || ""}</span>
            <div class="bar-track"><div class="bar-fill" style="height:${pct}%"></div></div>
            <span class="bar-day">${escapeHtml(d.label)}</span>
          </div>
        `;
      })
      .join("");

    // Grouped activity timeline
    const filtered = state.history.filter((h) => (historyFilter === "all" ? true : h.type === historyFilter));
    const container = $("history-timeline");
    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${ICONS.history}</div>
          <h3>No activity yet</h3>
          <p>Complete tasks, write notes, or save reading links to build your study history.</p>
        </div>
      `;
      return;
    }

    const groups = new Map();
    filtered.slice(0, 60).forEach((entry) => {
      const dKey = entry.date || (entry.timestamp ? entry.timestamp.slice(0, 10) : STORE.todayKey(0));
      if (!groups.has(dKey)) groups.set(dKey, []);
      groups.get(dKey).push(entry);
    });

    const verbs = {
      added: "Added task",
      completed: "Completed task",
      created: "Created note",
      saved: "Saved link",
      read: "Finished reading"
    };

    container.innerHTML = Array.from(groups.entries())
      .map(([dKey, entries]) => {
        const rows = entries
          .map((ev) => {
            const sub = getSubject(ev.subjectId);
            const iconSvg = ev.type === "note" ? ICONS.note : ev.type === "reading" ? ICONS.reading : ICONS.check;
            return `
              <div class="timeline-item">
                <div class="timeline-icon type-${escapeHtml(ev.type)}">${iconSvg}</div>
                <div class="timeline-body">
                  <div class="timeline-text"><strong>${escapeHtml(verbs[ev.action] || ev.action)}:</strong> ${escapeHtml(ev.title)}</div>
                  <div class="timeline-meta">
                    <span>${escapeHtml(sub.name)}</span>
                    <span>·</span>
                    <span>${escapeHtml(formatTime(ev.timestamp))}</span>
                  </div>
                </div>
              </div>
            `;
          })
          .join("");
        return `
          <div class="timeline-group">
            <h4 class="timeline-date">${escapeHtml(formatDateHeading(dKey))}</h4>
            <div class="timeline-list">${rows}</div>
          </div>
        `;
      })
      .join("");
  }

  /* ================== FOCUS TIMER ================== */
  function updateFocusDisplay() {
    const m = Math.floor(focusSecondsLeft / 60);
    const s = focusSecondsLeft % 60;
    $("focus-display").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    $("focus-start").textContent = focusRunning ? "Pause" : "Start";
  }

  function stopFocusTimer() {
    focusRunning = false;
    clearInterval(focusInterval);
    focusInterval = null;
    updateFocusDisplay();
  }

  function toggleFocusTimer() {
    if (focusRunning) {
      stopFocusTimer();
      return;
    }
    if (focusSecondsLeft <= 0) {
      focusSecondsLeft = focusPresetMins * 60;
    }
    focusRunning = true;
    updateFocusDisplay();
    focusInterval = setInterval(() => {
      focusSecondsLeft--;
      if (focusSecondsLeft <= 0) {
        focusSecondsLeft = 0;
        stopFocusTimer();
        showToast("Focus session complete! Take a short break.");
        if (typeof chrome !== "undefined" && chrome.notifications && chrome.notifications.create) {
          chrome.notifications.create({
            type: "basic",
            iconUrl: "icons/icon128.png",
            title: "Focus session complete",
            message: "Nice work! Take a short break before your next study block."
          });
        }
      } else {
        updateFocusDisplay();
      }
    }, 1000);
  }

  /* ================== SETTINGS / EXPORT / IMPORT ================== */
  function openSettings() {
    $("setting-dark-mode").checked = state.settings.theme === "dark";
    $("setting-reminder-enabled").checked = Boolean(state.settings.reminderEnabled);
    $("setting-reminder-time").value = state.settings.reminderTime || "09:00";
    $("settings-modal").classList.add("open");
  }

  function closeSettings() {
    $("settings-modal").classList.remove("open");
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taskmanager-backup-${STORE.todayKey(0)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Backup exported");
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        state = STORE.normalizeState(parsed);
        await persist();
        applyTheme();
        populateSubjectSelects();
        switchTab(activeTab);
        showToast("Backup imported successfully");
        closeSettings();
      } catch (_) {
        showToast("Invalid backup JSON file");
      }
    };
    reader.readAsText(file);
  }

  /* ================== WIRE EVENTS ================== */
  function bindEvents() {
    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Header actions
    $("btn-focus-toggle").addEventListener("click", () => {
      $("focus-bar").classList.toggle("open");
    });

    const dashBtn = $("btn-open-dashboard");
    if (dashBtn) {
      dashBtn.addEventListener("click", () => {
        if (typeof chrome !== "undefined" && chrome.tabs && chrome.runtime && chrome.runtime.getURL) {
          chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
        } else {
          window.open("dashboard.html", "_blank");
        }
      });
    }

    $("btn-theme").addEventListener("click", async () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      applyTheme();
      await persist();
    });

    $("btn-settings").addEventListener("click", openSettings);
    $("btn-close-settings").addEventListener("click", closeSettings);
    $("settings-modal").addEventListener("click", (e) => {
      if (e.target === $("settings-modal")) closeSettings();
    });

    // Toast action
    $("toast-action").addEventListener("click", async () => {
      if (undoCallback) {
        const fn = undoCallback;
        undoCallback = null;
        $("toast").classList.remove("show");
        await fn();
      }
    });

    // Focus timer controls
    document.querySelectorAll(".focus-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopFocusTimer();
        focusPresetMins = Number(btn.dataset.mins) || 25;
        focusSecondsLeft = focusPresetMins * 60;
        document.querySelectorAll(".focus-preset-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        updateFocusDisplay();
      });
    });
    $("focus-start").addEventListener("click", toggleFocusTimer);
    $("focus-reset").addEventListener("click", () => {
      stopFocusTimer();
      focusSecondsLeft = focusPresetMins * 60;
      updateFocusDisplay();
    });

    // Tasks
    $("btn-prev-day").addEventListener("click", () => {
      selectedDate = shiftDate(selectedDate, -1);
      renderTasks();
    });
    $("btn-next-day").addEventListener("click", () => {
      selectedDate = shiftDate(selectedDate, 1);
      renderTasks();
    });
    $("btn-jump-today").addEventListener("click", () => {
      selectedDate = STORE.todayKey(0);
      renderTasks();
    });
    $("date-picker").addEventListener("change", (e) => {
      if (e.target.value) {
        selectedDate = e.target.value;
        renderTasks();
      }
    });

    $("task-form").addEventListener("submit", addTask);
    $("task-list").addEventListener("click", handleTaskListClick);

    $("task-filter-pills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      taskFilter = btn.dataset.filter;
      $("task-filter-pills").querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderTasks();
    });

    $("btn-clear-done").addEventListener("click", async () => {
      const removed = state.tasks.filter((t) => t.date === selectedDate && t.done);
      if (removed.length === 0) return;
      state.tasks = state.tasks.filter((t) => !(t.date === selectedDate && t.done));
      await persist();
      renderTasks();
      showToast(`Cleared ${removed.length} completed`, "Undo", async () => {
        state.tasks = [...removed, ...state.tasks];
        await persist();
        renderTasks();
      });
    });

    // Notes
    $("subject-pills").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-subject]");
      if (!btn) return;
      await flushNoteSave();
      activeSubjectId = btn.dataset.subject;
      renderNotes();
    });
    $("new-subject-form").addEventListener("submit", addSubject);
    $("btn-cancel-subject").addEventListener("click", () => {
      $("new-subject-form").classList.remove("open");
      $("new-subject-name").value = "";
    });
    $("note-search-input").addEventListener("input", (e) => {
      noteSearch = e.target.value;
      renderNotes();
    });
    $("btn-new-note").addEventListener("click", async () => {
      await flushNoteSave();
      await createNewNote();
    });
    $("note-list-items").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-note-id]");
      if (!btn) return;
      await flushNoteSave();
      activeNoteId = btn.dataset.noteId;
      renderNotes();
    });
    $("note-title-input").addEventListener("input", scheduleNoteSave);
    $("note-content-input").addEventListener("input", scheduleNoteSave);
    $("note-title-input").addEventListener("blur", flushNoteSave);
    $("note-content-input").addEventListener("blur", flushNoteSave);
    $("note-subject-select").addEventListener("change", async () => {
      const note = state.notes.find((n) => n.id === activeNoteId);
      if (!note) return;
      await flushNoteSave();
      renderNotes();
    });
    $("btn-delete-note").addEventListener("click", async () => {
      if (!activeNoteId) return;
      const idx = state.notes.findIndex((n) => n.id === activeNoteId);
      if (idx === -1) return;
      const [removed] = state.notes.splice(idx, 1);
      activeNoteId = null;
      await persist();
      renderNotes();
      showToast("Note deleted", "Undo", async () => {
        state.notes.splice(Math.min(idx, state.notes.length), 0, removed);
        activeNoteId = removed.id;
        await persist();
        renderNotes();
      });
    });

    // Reading
    $("btn-save-tab").addEventListener("click", saveCurrentBrowserTab);
    $("btn-toggle-reading-form").addEventListener("click", () => {
      const form = $("reading-form");
      form.classList.toggle("open");
      if (form.classList.contains("open")) $("reading-url-input").focus();
    });
    $("btn-cancel-reading").addEventListener("click", () => {
      $("reading-form").classList.remove("open");
      $("reading-form").reset();
    });
    $("reading-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const ok = await saveReadingItem({
        url: $("reading-url-input").value,
        title: $("reading-title-input").value,
        subjectId: $("reading-subject-select").value,
        note: $("reading-note-input").value
      });
      if (ok) {
        $("reading-form").reset();
        $("reading-form").classList.remove("open");
      }
    });
    $("reading-filter-pills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      readingFilter = btn.dataset.filter;
      $("reading-filter-pills").querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderReading();
    });
    $("reading-search-input").addEventListener("input", (e) => {
      readingSearch = e.target.value;
      renderReading();
    });
    $("reading-list").addEventListener("click", async (e) => {
      const actionEl = e.target.closest("[data-action]");
      const itemEl = e.target.closest("[data-reading-id]");
      if (!actionEl || !itemEl) return;
      const id = itemEl.dataset.readingId;
      const idx = state.reading.findIndex((r) => r.id === id);
      if (idx === -1) return;
      const item = state.reading[idx];

      if (actionEl.dataset.action === "toggle-read") {
        item.read = !item.read;
        item.readAt = item.read ? new Date().toISOString() : null;
        if (item.read) {
          pushHistory("reading", "read", item.title, item.subjectId, STORE.todayKey(0));
        }
        await persist();
        renderReading();
      } else if (actionEl.dataset.action === "delete") {
        const [removed] = state.reading.splice(idx, 1);
        await persist();
        renderReading();
        showToast("Link removed", "Undo", async () => {
          state.reading.splice(Math.min(idx, state.reading.length), 0, removed);
          await persist();
          renderReading();
        });
      }
    });

    // History
    $("history-filter-pills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      historyFilter = btn.dataset.filter;
      $("history-filter-pills").querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
      renderHistory();
    });

    // Settings
    $("setting-dark-mode").addEventListener("change", async (e) => {
      state.settings.theme = e.target.checked ? "dark" : "light";
      applyTheme();
      await persist();
    });
    $("setting-reminder-enabled").addEventListener("change", async (e) => {
      state.settings.reminderEnabled = e.target.checked;
      await persist();
      showToast(e.target.checked ? `Daily reminder set for ${state.settings.reminderTime}` : "Daily reminder turned off");
    });
    $("setting-reminder-time").addEventListener("change", async (e) => {
      if (/^\d{2}:\d{2}$/.test(e.target.value)) {
        state.settings.reminderTime = e.target.value;
        await persist();
        if (state.settings.reminderEnabled) {
          showToast(`Reminder updated to ${e.target.value}`);
        }
      }
    });
    $("btn-export-data").addEventListener("click", exportBackup);
    $("btn-import-data").addEventListener("click", () => $("import-file-input").click());
    $("import-file-input").addEventListener("change", (e) => {
      importBackup(e.target.files && e.target.files[0]);
      e.target.value = "";
    });
    $("btn-reset-data").addEventListener("click", async () => {
      if (!window.confirm("Reset all TaskManager data and restore starter items?")) return;
      state = STORE.createDefaultState();
      await persist();
      applyTheme();
      populateSubjectSelects();
      activeNoteId = null;
      activeSubjectId = "all";
      switchTab("tasks");
      closeSettings();
      showToast("Data reset");
    });

    // Escape closes modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSettings();
    });
  }

  async function init() {
    state = await STORE.loadState();
    applyTheme();
    populateSubjectSelects();
    updateTabCounts();
    updateFocusDisplay();
    bindEvents();
    renderTasks();

    // Sync live across popup & full-page dashboard tabs
    STORE.onExternalChange((nextState) => {
      state = nextState;
      applyTheme();
      populateSubjectSelects();
      updateTabCounts();
      if (activeTab === "tasks") renderTasks();
      if (activeTab === "notes" && document.activeElement !== $("note-content-input") && document.activeElement !== $("note-title-input")) {
        renderNotes();
      }
      if (activeTab === "reading") renderReading();
      if (activeTab === "history") renderHistory();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
