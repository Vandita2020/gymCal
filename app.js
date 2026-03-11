// ============================================================
//  GYMSYNC — app.js
//  Real-time shared training calendar
//
//  SETUP: Replace the firebaseConfig below with your own.
//  See README.md for step-by-step instructions.
// ============================================================

// ── FIREBASE CONFIG ──────────────────────────────────────────
// Paste your Firebase project config here.
// Get it from: Firebase Console → Project Settings → Your apps
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBS6rs2RrHQDG9O7SzLP-5YLlniOAB_whU",
  authDomain: "gymcal-a1ce1.firebaseapp.com",
  projectId: "gymcal-a1ce1",
  storageBucket: "gymcal-a1ce1.firebasestorage.app",
  messagingSenderId: "632782626944",
  appId: "1:632782626944:web:68cef3a5f16191faffc665"
};

// ── DETECT IF FIREBASE IS CONFIGURED ─────────────────────────
const FIREBASE_READY = FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY";

// ── STATE ────────────────────────────────────────────────────
let currentYear  = new Date().getFullYear();
let currentMonth = new Date().getMonth(); // 0-indexed
let allEntries   = {};   // { "2025-03-10": { ...entry } }
let activeDay    = null; // "YYYY-MM-DD"
let activeTab    = "workout";
let exercises    = [];
let meals        = [];
let db           = null;
let unsubscribe  = null;

// ── FIREBASE INIT ────────────────────────────────────────────
async function initFirebase() {
  if (!FIREBASE_READY) {
    document.getElementById("setup-banner").classList.remove("hidden");
    loadFromLocalStorage();
    return;
  }
  try {
    const { initializeApp }      = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
    const { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp }
                                  = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    const app = initializeApp(FIREBASE_CONFIG);
    db = getFirestore(app);

    // Real-time listener — updates calendar whenever ANY client changes data
    const colRef = collection(db, "entries");
    unsubscribe = onSnapshot(colRef, (snapshot) => {
      allEntries = {};
      snapshot.forEach(d => { allEntries[d.id] = d.data(); });
      renderCalendar();
      updateStats();
    }, (err) => {
      console.error("Firestore error:", err);
      loadFromLocalStorage();
    });

    window._fsTools = { getFirestore, collection, doc, setDoc, deleteDoc, serverTimestamp, db };
  } catch (e) {
    console.warn("Firebase init failed, using localStorage:", e);
    document.getElementById("setup-banner").classList.remove("hidden");
    loadFromLocalStorage();
  }
}

// ── LOCAL STORAGE FALLBACK ───────────────────────────────────
function loadFromLocalStorage() {
  const raw = localStorage.getItem("gymsync_entries");
  if (raw) { try { allEntries = JSON.parse(raw); } catch {} }
  renderCalendar();
  updateStats();
}

function saveToLocalStorage() {
  localStorage.setItem("gymsync_entries", JSON.stringify(allEntries));
}

// ── DATE HELPERS ─────────────────────────────────────────────
function pad(n) { return String(n).padStart(2, "0"); }
function toKey(y, m, d) { return `${y}-${pad(m+1)}-${pad(d)}`; }
function todayKey() {
  const t = new Date();
  return toKey(t.getFullYear(), t.getMonth(), t.getDate());
}
function formatDateLabel(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m-1, d).toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });
}

// ── CALENDAR RENDER ──────────────────────────────────────────
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function renderCalendar() {
  document.getElementById("current-month-label").textContent =
    `${MONTH_NAMES[currentMonth]} ${currentYear}`;

  const grid  = document.getElementById("calendar-grid");
  grid.innerHTML = "";

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth+1, 0).getDate();
  const today = todayKey();

  // Pad start
  for (let i = 0; i < firstDay; i++) {
    const prev  = new Date(currentYear, currentMonth, -firstDay + i + 1);
    const pKey  = toKey(prev.getFullYear(), prev.getMonth(), prev.getDate());
    grid.appendChild(buildDayCell(prev.getDate(), pKey, true));
  }

  // This month
  for (let d = 1; d <= daysInMonth; d++) {
    const key  = toKey(currentYear, currentMonth, d);
    const cell = buildDayCell(d, key, false, key === today);
    grid.appendChild(cell);
  }

  // Pad end
  const total = firstDay + daysInMonth;
  const remainder = total % 7 === 0 ? 0 : 7 - (total % 7);
  for (let i = 1; i <= remainder; i++) {
    const next = new Date(currentYear, currentMonth+1, i);
    const nKey = toKey(next.getFullYear(), next.getMonth(), next.getDate());
    grid.appendChild(buildDayCell(i, nKey, true));
  }
}

function buildDayCell(dayNum, key, otherMonth, isToday = false) {
  const entry   = allEntries[key];
  const cell    = document.createElement("div");
  cell.className = "cal-day";
  if (otherMonth) cell.classList.add("other-month");
  if (isToday)    cell.classList.add("is-today");
  if (entry) {
    if (entry.type === "workout") cell.classList.add("has-workout");
    if (entry.type === "rest")    cell.classList.add("is-rest");
    if (entry.type === "cardio")  cell.classList.add("is-cardio");
  }

  // Day number
  const num = document.createElement("div");
  num.className = "day-num";
  num.innerHTML = `<span>${dayNum}</span>`;
  cell.appendChild(num);

  if (entry) {
    // Dots
    const dots = document.createElement("div");
    dots.className = "day-dots";
    if (entry.type && entry.type !== "rest") {
      const d = document.createElement("span");
      d.className = `dot ${entry.type === "cardio" ? "" : "dot-workout"}`;
      d.style.background = entry.type === "cardio" ? "var(--orange)" : "var(--accent)";
      dots.appendChild(d);
    }
    if (entry.nutrition?.meals?.length) {
      const d = document.createElement("span");
      d.className = "dot dot-nutrition";
      dots.appendChild(d);
    }
    cell.appendChild(dots);

    // Title
    if (entry.title) {
      const t = document.createElement("div");
      t.className = "day-title-preview";
      t.textContent = entry.title;
      cell.appendChild(t);
    }

    // Exercise chips
    if (entry.exercises?.length) {
      const wrap = document.createElement("div");
      entry.exercises.slice(0, 3).forEach(ex => {
        const chip = document.createElement("span");
        chip.className = "exercise-chip";
        chip.textContent = ex.name || "—";
        wrap.appendChild(chip);
      });
      if (entry.exercises.length > 3) {
        const more = document.createElement("span");
        more.className = "exercise-chip";
        more.textContent = `+${entry.exercises.length - 3}`;
        wrap.appendChild(more);
      }
      cell.appendChild(wrap);
    }

    // Nutrition mini
    if (entry.nutrition?.calories) {
      const n = document.createElement("div");
      n.className = "nutrition-mini";
      n.textContent = `🥗 ${entry.nutrition.calories} kcal`;
      cell.appendChild(n);
    }
  }

  if (!otherMonth) {
    cell.addEventListener("click", () => openModal(key));
  }

  return cell;
}

// ── STATS ────────────────────────────────────────────────────
function updateStats() {
  const prefix = `${currentYear}-${pad(currentMonth+1)}`;
  let workouts = 0, nutritionLogs = 0;

  Object.entries(allEntries).forEach(([k, v]) => {
    if (!k.startsWith(prefix)) return;
    if (v.type === "workout" || v.type === "cardio") workouts++;
    if (v.nutrition?.meals?.length) nutritionLogs++;
  });

  document.getElementById("stat-workouts").textContent  = workouts;
  document.getElementById("stat-nutrition").textContent = nutritionLogs;
  document.getElementById("stat-streak").textContent    = calcStreak();
}

function calcStreak() {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d   = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toKey(d.getFullYear(), d.getMonth(), d.getDate());
    const e   = allEntries[key];
    if (e && (e.type === "workout" || e.type === "cardio")) { streak++; }
    else if (i > 0) break;
  }
  return streak;
}

// ── MODAL ────────────────────────────────────────────────────
function openModal(key) {
  activeDay = key;
  const entry = allEntries[key] || {};

  document.getElementById("modal-date-label").textContent = formatDateLabel(key).toUpperCase();
  document.getElementById("modal-title").textContent =
    new Date(key + "T00:00:00").toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();

  // Day type buttons
  document.querySelectorAll(".type-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.type === (entry.type || "workout"));
  });

  // Workout fields
  document.getElementById("workout-title").value  = entry.title  || "";
  document.getElementById("workout-notes").value  = entry.notes  || "";

  // Exercises
  exercises = (entry.exercises || []).map(e => ({ ...e }));
  if (!exercises.length) exercises.push({ name: "", sets: "", reps: "", weight: "" });
  renderExercises();

  // Nutrition
  const n = entry.nutrition || {};
  document.getElementById("calories").value        = n.calories || "";
  document.getElementById("protein").value         = n.protein  || "";
  document.getElementById("carbs").value           = n.carbs    || "";
  document.getElementById("fats").value            = n.fats     || "";
  document.getElementById("nutrition-notes").value = n.notes    || "";
  meals = (n.meals || []).map(m => ({ ...m }));
  if (!meals.length) meals.push({ name: "", description: "", photo: null });
  renderMeals();

  // Switch to workout tab
  switchTab("workout");

  document.getElementById("modal-overlay").classList.remove("hidden");
  document.getElementById("save-status").classList.add("hidden");
}

function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
  activeDay = null;
}

// ── TABS ─────────────────────────────────────────────────────
function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.getElementById("tab-workout").classList.toggle("hidden", tab !== "workout");
  document.getElementById("tab-nutrition").classList.toggle("hidden", tab !== "nutrition");
}

// ── EXERCISES ────────────────────────────────────────────────
function renderExercises() {
  const list = document.getElementById("exercises-list");
  list.innerHTML = "";

  // Header labels
  if (exercises.length) {
    const hdr = document.createElement("div");
    hdr.className = "exercise-header";
    hdr.innerHTML = `
      <span class="col-label" style="text-align:left;color:var(--text-dim);font-size:10px;font-family:var(--font-mono);letter-spacing:1px;">EXERCISE</span>
      <span class="col-label">SETS</span>
      <span class="col-label">REPS</span>
      <span class="col-label">KG</span>
      <span></span>`;
    list.appendChild(hdr);
  }

  exercises.forEach((ex, i) => {
    const row = document.createElement("div");
    row.className = "exercise-row";
    row.innerHTML = `
      <input type="text"   value="${ex.name   || ""}" placeholder="Exercise name" data-i="${i}" data-f="name" />
      <input type="number" value="${ex.sets   || ""}" placeholder="—"             data-i="${i}" data-f="sets" />
      <input type="number" value="${ex.reps   || ""}" placeholder="—"             data-i="${i}" data-f="reps" />
      <input type="number" value="${ex.weight || ""}" placeholder="—"             data-i="${i}" data-f="weight" />
      <button class="remove-btn" data-ri="${i}">✕</button>`;
    list.appendChild(row);
  });

  list.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", e => {
      exercises[+e.target.dataset.i][e.target.dataset.f] = e.target.value;
    });
  });
  list.querySelectorAll(".remove-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      exercises.splice(+e.target.dataset.ri, 1);
      renderExercises();
    });
  });
}

// ── MEALS ────────────────────────────────────────────────────
function renderMeals() {
  const list = document.getElementById("meals-list");
  list.innerHTML = "";

  meals.forEach((meal, i) => {
    const row = document.createElement("div");
    row.className = "meal-row";

    const photoHTML = meal.photo
      ? `<img class="meal-photo-preview" src="${meal.photo}" alt="meal" />`
      : "";

    row.innerHTML = `
      <div class="meal-row-top">
        <input type="text" value="${meal.name || ""}" placeholder="Meal name (e.g. Breakfast, Lunch…)" data-mi="${i}" data-f="name" />
        ${photoHTML}
        <button class="remove-btn" data-mi="${i}">✕</button>
      </div>
      <textarea rows="2" placeholder="What did you eat? Portions, ingredients…" data-mi="${i}" data-f="description">${meal.description || ""}</textarea>
      <label style="margin-top:8px;display:block;">
        <div class="photo-upload-btn" onclick="document.getElementById('photo-upload-${i}').click()">📷 Add Photo</div>
        <input type="file" id="photo-upload-${i}" accept="image/*" style="display:none" data-mi="${i}" />
      </label>`;

    list.appendChild(row);

    // Text inputs
    row.querySelectorAll("input[data-f], textarea[data-f]").forEach(el => {
      el.addEventListener("input", e => {
        meals[+e.target.dataset.mi][e.target.dataset.f] = e.target.value;
      });
    });

    // Remove
    row.querySelector(".remove-btn").addEventListener("click", e => {
      meals.splice(+e.target.dataset.mi, 1);
      renderMeals();
    });

    // Photo upload — convert to base64 (stored locally or in Firestore)
    const fileInput = document.getElementById(`photo-upload-${i}`);
    fileInput.addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        meals[+e.target.dataset.mi].photo = ev.target.result;
        renderMeals();
      };
      reader.readAsDataURL(file);
    });
  });
}

// ── SAVE ENTRY ───────────────────────────────────────────────
async function saveEntry() {
  if (!activeDay) return;
  const btn = document.getElementById("modal-save");
  btn.textContent = "Saving…";
  btn.disabled = true;

  const type = document.querySelector(".type-btn.active")?.dataset.type || "workout";

  const entry = {
    type,
    title:     document.getElementById("workout-title").value.trim(),
    notes:     document.getElementById("workout-notes").value.trim(),
    exercises: exercises.filter(e => e.name),
    nutrition: {
      calories: document.getElementById("calories").value || "",
      protein:  document.getElementById("protein").value  || "",
      carbs:    document.getElementById("carbs").value    || "",
      fats:     document.getElementById("fats").value     || "",
      notes:    document.getElementById("nutrition-notes").value.trim(),
      meals:    meals.filter(m => m.name || m.description),
    },
    updatedAt: new Date().toISOString(),
  };

  // Remove empty nutrition to keep Firestore lean
  if (!entry.nutrition.calories && !entry.nutrition.meals.length && !entry.nutrition.notes) {
    delete entry.nutrition.calories;
    delete entry.nutrition.protein;
    delete entry.nutrition.carbs;
    delete entry.nutrition.fats;
  }

  let saved = false;
  if (FIREBASE_READY && window._fsTools) {
    try {
      const { doc, setDoc, db } = window._fsTools;
      await setDoc(doc(db, "entries", activeDay), entry);
      saved = true;
    } catch (err) {
      console.error("Firestore save error:", err);
    }
  }

  if (!saved) {
    allEntries[activeDay] = entry;
    saveToLocalStorage();
    renderCalendar();
    updateStats();
  }

  showStatus("✓ Saved and synced!", "success");
  btn.textContent = "Save & Sync ⚡";
  btn.disabled = false;

  setTimeout(closeModal, 900);
}

// ── DELETE ENTRY ─────────────────────────────────────────────
async function deleteEntry() {
  if (!activeDay) return;
  if (!confirm("Delete this entry?")) return;

  if (FIREBASE_READY && window._fsTools) {
    try {
      const { doc, deleteDoc, db } = window._fsTools;
      await deleteDoc(doc(db, "entries", activeDay));
    } catch {}
  }

  delete allEntries[activeDay];
  saveToLocalStorage();
  renderCalendar();
  updateStats();
  closeModal();
}

// ── STATUS MESSAGE ───────────────────────────────────────────
function showStatus(msg, type) {
  const el = document.getElementById("save-status");
  el.textContent = msg;
  el.className = `save-status ${type}`;
}

// ── NAV ──────────────────────────────────────────────────────
document.getElementById("prev-month").addEventListener("click", () => {
  currentMonth--;
  if (currentMonth < 0) { currentMonth = 11; currentYear--; }
  renderCalendar();
  updateStats();
});

document.getElementById("next-month").addEventListener("click", () => {
  currentMonth++;
  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
  renderCalendar();
  updateStats();
});

document.getElementById("today-btn").addEventListener("click", () => {
  const t = new Date();
  currentYear  = t.getFullYear();
  currentMonth = t.getMonth();
  renderCalendar();
  updateStats();
});

// ── MODAL EVENTS ─────────────────────────────────────────────
document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("modal-cancel").addEventListener("click", closeModal);
document.getElementById("modal-overlay").addEventListener("click", e => {
  if (e.target === document.getElementById("modal-overlay")) closeModal();
});

document.getElementById("modal-save").addEventListener("click", saveEntry);
document.getElementById("delete-entry").addEventListener("click", deleteEntry);

document.getElementById("add-exercise").addEventListener("click", () => {
  exercises.push({ name: "", sets: "", reps: "", weight: "" });
  renderExercises();
});

document.getElementById("add-meal").addEventListener("click", () => {
  meals.push({ name: "", description: "", photo: null });
  renderMeals();
});

document.querySelectorAll(".tab-btn").forEach(b =>
  b.addEventListener("click", () => switchTab(b.dataset.tab))
);

document.querySelectorAll(".type-btn").forEach(b =>
  b.addEventListener("click", () => {
    document.querySelectorAll(".type-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
  })
);

// Keyboard shortcut — Esc to close
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});

// ── BOOT ─────────────────────────────────────────────────────
initFirebase();
