/* TaskManager Extension — Storage & Data Layer
 * Uses chrome.storage.local when running as an extension, with localStorage fallback
 * for standalone browser previews and testing.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "taskmanager_state_v1";
  const WEB_APP_URL = "https://day-by-day-study-tracker.lovable.app/";

  const SUBJECT_COLORS = [
    "#007A99", // ocean teal (primary)
    "#0D9488", // mint teal
    "#2B6CB0", // slate blue
    "#0284C7", // sky blue
    "#D97706", // warm amber
    "#BE123C", // berry rose
    "#475569"  // cool slate
  ];

  function todayKey(offsetDays = 0) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function makeId(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createDefaultState() {
    const today = todayKey();
    const nowIso = new Date().toISOString();

    return {
      version: 1,
      settings: {
        theme: "light", // "light" | "dark"
        reminderEnabled: false,
        reminderTime: "09:00",
        showCompleted: true
      },
      subjects: [
        { id: "sub_general", name: "General", color: "#007A99" },
        { id: "sub_math", name: "Math", color: "#2B6CB0" },
        { id: "sub_science", name: "Science", color: "#0D9488" },
        { id: "sub_coding", name: "Coding", color: "#0284C7" },
        { id: "sub_reading", name: "Literature", color: "#D97706" }
      ],
      tasks: [
        {
          id: makeId("tsk"),
          title: "Review today's study goals",
          date: today,
          subjectId: "sub_general",
          priority: "medium",
          done: false,
          estimateMin: 15,
          createdAt: nowIso,
          completedAt: null
        },
        {
          id: makeId("tsk"),
          title: "Save an article or doc to the Reading list",
          date: today,
          subjectId: "sub_coding",
          priority: "low",
          done: false,
          estimateMin: 10,
          createdAt: nowIso,
          completedAt: null
        }
      ],
      notes: [
        {
          id: makeId("note"),
          subjectId: "sub_general",
          title: "Welcome to TaskManager",
          content: "Study a little every day.\n\n• Plan your daily study tasks and tick them off.\n• Keep organized notes for every subject.\n• Use 'Save current tab' in the Reading tab to bookmark docs and links.\n• Check History to see your daily streak and completed work.\n\nTip: Click the expand icon in the header anytime to open the full-page studio view.",
          updatedAt: nowIso
        }
      ],
      reading: [
        {
          id: makeId("read"),
          title: "Study plan — Web App",
          url: WEB_APP_URL,
          domain: "day-by-day-study-tracker.lovable.app",
          subjectId: "sub_general",
          note: "Your companion web version",
          read: false,
          savedAt: nowIso,
          readAt: null
        }
      ],
      history: [
        {
          id: makeId("hist"),
          type: "note",
          action: "created",
          title: "Welcome to TaskManager",
          subjectId: "sub_general",
          date: today,
          timestamp: nowIso
        },
        {
          id: makeId("hist"),
          type: "reading",
          action: "saved",
          title: "Study plan — Web App",
          subjectId: "sub_general",
          date: today,
          timestamp: nowIso
        }
      ]
    };
  }

  function hasChromeStorage() {
    return (
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local &&
      typeof chrome.storage.local.get === "function"
    );
  }

  function normalizeState(raw) {
    const fallback = createDefaultState();
    if (!raw || typeof raw !== "object") return fallback;

    return {
      version: 1,
      settings: {
        theme: raw.settings && raw.settings.theme === "dark" ? "dark" : "light",
        reminderEnabled: Boolean(raw.settings && raw.settings.reminderEnabled),
        reminderTime:
          raw.settings && /^\d{2}:\d{2}$/.test(raw.settings.reminderTime)
            ? raw.settings.reminderTime
            : "09:00",
        showCompleted:
          raw.settings && typeof raw.settings.showCompleted === "boolean"
            ? raw.settings.showCompleted
            : true
      },
      subjects:
        Array.isArray(raw.subjects) && raw.subjects.length > 0
          ? raw.subjects
          : fallback.subjects,
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      notes: Array.isArray(raw.notes) ? raw.notes : [],
      reading: Array.isArray(raw.reading) ? raw.reading : [],
      history: Array.isArray(raw.history) ? raw.history : []
    };
  }

  async function loadState() {
    if (hasChromeStorage()) {
      return new Promise((resolve) => {
        chrome.storage.local.get([STORAGE_KEY], (result) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(createDefaultState());
            return;
          }
          if (!result || !result[STORAGE_KEY]) {
            const initial = createDefaultState();
            chrome.storage.local.set({ [STORAGE_KEY]: initial }, () => {
              resolve(initial);
            });
          } else {
            resolve(normalizeState(result[STORAGE_KEY]));
          }
        });
      });
    }

    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const initial = createDefaultState();
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      return normalizeState(JSON.parse(saved));
    } catch (_) {
      return createDefaultState();
    }
  }

  async function saveState(state) {
    const clean = normalizeState(state);
    if (hasChromeStorage()) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ [STORAGE_KEY]: clean }, () => {
          resolve(clean);
        });
      });
    }
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {
      // Ignore quota or privacy mode errors in fallback preview
    }
    return clean;
  }

  function onExternalChange(callback) {
    if (hasChromeStorage() && chrome.storage.onChanged) {
      const listener = (changes, area) => {
        if (area === "local" && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
          callback(normalizeState(changes[STORAGE_KEY].newValue));
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
    return () => {};
  }

  function calculateStreak(state) {
    const activeDates = new Set();
    state.tasks.forEach((t) => {
      if (t.done) {
        activeDates.add(t.completedAt ? t.completedAt.slice(0, 10) : t.date);
      }
    });
    state.reading.forEach((r) => {
      if (r.read && r.readAt) {
        activeDates.add(r.readAt.slice(0, 10));
      }
    });

    let streak = 0;
    const today = todayKey(0);
    const startOffset = activeDates.has(today) ? 0 : -1;

    for (let i = startOffset; i >= -365; i--) {
      if (activeDates.has(todayKey(i))) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }

  function sanitizeUrl(url) {
    if (!url || typeof url !== "string") return "";
    let trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
        trimmed = "https://" + trimmed;
      } else {
        return "";
      }
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      return parsed.href;
    } catch (_) {
      return "";
    }
  }

  function extractDomain(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch (_) {
      return "";
    }
  }

  global.TaskManagerStore = {
    STORAGE_KEY,
    WEB_APP_URL,
    SUBJECT_COLORS,
    todayKey,
    makeId,
    createDefaultState,
    normalizeState,
    loadState,
    saveState,
    onExternalChange,
    calculateStreak,
    sanitizeUrl,
    extractDomain
  };
})(typeof self !== "undefined" ? self : window);
