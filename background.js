/* TaskManager Extension — Background Service Worker (Manifest V3)
 * Handles:
 *  - Toolbar badge counter (remaining tasks due today)
 *  - Right-click context menus (save page/link to Reading List, add selection as Task)
 *  - Optional daily study reminder notifications via chrome.alarms
 */
importScripts("storage.js");

const STORE = self.TaskManagerStore;
const ALARM_DAILY = "taskmanager_daily_reminder";

function updateBadge(state) {
  const today = STORE.todayKey(0);
  const remaining = (state.tasks || []).filter((t) => t.date === today && !t.done).length;
  chrome.action.setBadgeText({ text: remaining > 0 ? String(remaining) : "" });
  chrome.action.setBadgeBackgroundColor({ color: "#007A99" });
  if (chrome.action.setBadgeTextColor) {
    chrome.action.setBadgeTextColor({ color: "#F7FCFD" });
  }
}

async function scheduleReminder(state) {
  await chrome.alarms.clear(ALARM_DAILY);
  if (!state.settings || !state.settings.reminderEnabled) return;

  const [hh, mm] = (state.settings.reminderTime || "09:00").split(":").map(Number);
  const next = new Date();
  next.setHours(hh || 9, mm || 0, 0, 0);
  if (next.getTime() <= Date.now()) {
    next.setDate(next.getDate() + 1);
  }

  chrome.alarms.create(ALARM_DAILY, {
    when: next.getTime(),
    periodInMinutes: 24 * 60
  });
}

function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "tm_save_page",
      title: "Save page to TaskManager Reading List",
      contexts: ["page"]
    });
    chrome.contextMenus.create({
      id: "tm_save_link",
      title: "Save link to TaskManager Reading List",
      contexts: ["link"]
    });
    chrome.contextMenus.create({
      id: "tm_add_task",
      title: "Add '%s' as TaskManager task",
      contexts: ["selection"]
    });
  });
}

function notify(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title,
    message
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  setupContextMenus();
  const state = await STORE.loadState();
  updateBadge(state);
  await scheduleReminder(state);
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await STORE.loadState();
  updateBadge(state);
  await scheduleReminder(state);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[STORE.STORAGE_KEY] && changes[STORE.STORAGE_KEY].newValue) {
    const state = STORE.normalizeState(changes[STORE.STORAGE_KEY].newValue);
    updateBadge(state);
    scheduleReminder(state);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const state = await STORE.loadState();
  const nowIso = new Date().toISOString();
  const today = STORE.todayKey(0);
  const defaultSubject = (state.subjects[0] && state.subjects[0].id) || "sub_general";

  if (info.menuItemId === "tm_save_page" || info.menuItemId === "tm_save_link") {
    const rawUrl = info.menuItemId === "tm_save_link" ? info.linkUrl : (info.pageUrl || (tab && tab.url));
    const url = STORE.sanitizeUrl(rawUrl);
    if (!url) return;

    const already = state.reading.some((r) => r.url === url);
    if (already) {
      notify("TaskManager", "This link is already in your Reading List.");
      return;
    }

    const domain = STORE.extractDomain(url);
    const title =
      (info.menuItemId === "tm_save_page" && tab && tab.title ? tab.title.trim() : "") ||
      (info.selectionText ? info.selectionText.trim() : "") ||
      domain ||
      url;

    state.reading.unshift({
      id: STORE.makeId("read"),
      title,
      url,
      domain,
      subjectId: defaultSubject,
      note: "",
      read: false,
      savedAt: nowIso,
      readAt: null
    });
    state.history.unshift({
      id: STORE.makeId("hist"),
      type: "reading",
      action: "saved",
      title,
      subjectId: defaultSubject,
      date: today,
      timestamp: nowIso
    });
    await STORE.saveState(state);
    notify("Saved to Reading List", title);
  } else if (info.menuItemId === "tm_add_task") {
    const text = (info.selectionText || "").trim().slice(0, 140);
    if (!text) return;

    state.tasks.unshift({
      id: STORE.makeId("tsk"),
      title: text,
      date: today,
      subjectId: defaultSubject,
      priority: "medium",
      done: false,
      estimateMin: 0,
      createdAt: nowIso,
      completedAt: null
    });
    state.history.unshift({
      id: STORE.makeId("hist"),
      type: "task",
      action: "added",
      title: text,
      subjectId: defaultSubject,
      date: today,
      timestamp: nowIso
    });
    await STORE.saveState(state);
    notify("Task added for today", text);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_DAILY) {
    const state = await STORE.loadState();
    const today = STORE.todayKey(0);
    const pending = state.tasks.filter((t) => t.date === today && !t.done).length;
    const message =
      pending > 0
        ? `You have ${pending} study ${pending === 1 ? "task" : "tasks"} planned for today.`
        : "Time to plan a little study for today.";
    notify("TaskManager — Daily Study Plan", message);
  } else if (alarm.name === "taskmanager_focus_done") {
    notify("Focus session complete", "Nice work! Take a short break before your next task.");
  }
});

chrome.notifications.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
});
