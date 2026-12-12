// =====================================================
// HABITFLOW - COMPLETE HABIT TRACKER
// Features: Habits, Daily Tracking, Streaks, Calendar,
// Weekly Chart, Insights, Reflection, LocalStorage
// Optional Firebase Authentication and Cloud Sync
// =====================================================


// 1. FIREBASE CONFIGURATION
// Add your Firebase project details here to enable cloud sync.
// Leave empty to use LocalStorage only.

const firebaseConfig = {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
};

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDB = null;
let firebaseFunctions = null;
let currentUser = null;


// 2. BASIC SETTINGS

const STORAGE_KEY = "habitflow_data_v1";

const $ = id => document.getElementById(id);

const today = () => {
    const d = new Date();

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
};

const dateFromKey = key => {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
};

const dateKey = date => {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
};

const escapeHTML = value => {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
};


// 3. DEFAULT HABITS

const defaultHabits = [
    {
        id: "1",
        name: "Practise C Programming",
        category: "Learning",
        target: "20 minutes",
        icon: "💻",
        completions: []
    },
    {
        id: "2",
        name: "Solve One Coding Problem",
        category: "Learning",
        target: "1 problem",
        icon: "🎯",
        completions: []
    },
    {
        id: "3",
        name: "Revise College Lessons",
        category: "Learning",
        target: "30 minutes",
        icon: "📚",
        completions: []
    },
    {
        id: "4",
        name: "Learn Five English Words",
        category: "Learning",
        target: "5 words",
        icon: "🗣️",
        completions: []
    },
    {
        id: "5",
        name: "Complete One Important Task",
        category: "Productivity",
        target: "1 task",
        icon: "⭐",
        completions: []
    },
    {
        id: "6",
        name: "Daily Reflection",
        category: "Wellbeing",
        target: "1 reflection",
        icon: "🌱",
        completions: []
    }
];


// 4. LOAD AND SAVE DATA

function loadData() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

        if (saved && Array.isArray(saved.habits)) {
            return {
                habits: saved.habits,
                reflections: saved.reflections || {}
            };
        }
    } catch (error) {
        console.error("Unable to load saved data:", error);
    }

    return {
        habits: defaultHabits.map(habit => ({ ...habit })),
        reflections: {}
    };
}

let data = loadData();

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    if (currentUser && firebaseDB && firebaseFunctions) {
        syncToCloud();
    }
}


// 5. MOTIVATIONAL QUOTES

const quotes = [
    "Small steps every day create big results.",
    "Consistency is the key to success.",
    "Believe in yourself and keep moving forward.",
    "Progress is better than perfection.",
    "Your future starts with today's actions.",
    "Never stop learning and growing.",
    "Dream big. Start small. Act now.",
    "Every day is a new opportunity to improve.",
    "Stay focused. Your efforts will pay off.",
    "Success begins with a single step."
];

function showQuote() {
    const element = $("dailyQuote");

    if (!element) return;

    const index = Math.floor(Math.random() * quotes.length);

    element.textContent = quotes[index];
}


// 6. TOAST NOTIFICATION

function showToast(message) {
    const toast = $("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}


// 7. HABIT STATISTICS

function isCompleted(habit, date = today()) {
    return habit.completions.includes(date);
}

function completedToday() {
    return data.habits.filter(habit => isCompleted(habit));
}

function getCompletionRate() {
    if (data.habits.length === 0) return 0;

    return Math.round(
        completedToday().length / data.habits.length * 100
    );
}

function getTotalChecks() {
    return data.habits.reduce(
        (total, habit) => total + habit.completions.length,
        0
    );
}

function getBestStreak() {
    let best = 0;

    data.habits.forEach(habit => {
        const dates = [...new Set(habit.completions)].sort();

        let streak = 0;
        let previous = null;

        dates.forEach(key => {
            const current = dateFromKey(key);

            if (previous) {
                const difference = Math.round(
                    (current - previous) / 86400000
                );

                streak = difference === 1 ? streak + 1 : 1;
            } else {
                streak = 1;
            }

            best = Math.max(best, streak);
            previous = current;
        });
    });

    return best;
}

function getCurrentStreak() {
    const dates = [...new Set(
        data.habits.flatMap(habit => habit.completions)
    )].sort().reverse();

    if (!dates.length) return 0;

    const dateSet = new Set(dates);
    let checkDate = dateFromKey(today());

    if (!dateSet.has(today())) {
        checkDate.setDate(checkDate.getDate() - 1);
    }

    let streak = 0;

    while (dateSet.has(dateKey(checkDate))) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
    }

    return streak;
}


// 8. DAILY FEEDBACK

function updateFeedback() {
    const percent = getCompletionRate();
    const completed = completedToday().length;
    const total = data.habits.length;

    const icon = $("feedbackIcon");
    const title = $("feedbackTitle");
    const message = $("feedbackMessage");
    const score = $("feedbackScore");

    if (score) score.textContent = `${percent}%`;

    if (percent === 100 && total > 0) {
        if (icon) icon.textContent = "🏆";
        if (title) title.textContent = "Amazing work!";
        if (message) {
            message.textContent =
                "You completed every habit today. Keep building your consistency!";
        }
    } else if (percent >= 60) {
        if (icon) icon.textContent = "🌟";
        if (title) title.textContent = "You're doing great!";
        if (message) {
            message.textContent =
                "Most of your habits are complete. Keep going!";
        }
    } else if (percent > 0) {
        if (icon) icon.textContent = "💪";
        if (title) title.textContent = "Good start!";
        if (message) {
            message.textContent =
                "Every completed habit is progress. Continue one step at a time.";
        }
    } else {
        if (icon) icon.textContent = "🌱";
        if (title) title.textContent = "A fresh start!";
        if (message) {
            message.textContent =
                "Choose one small habit and begin your day.";
        }
    }
}


// 9. RENDER TODAY'S HABITS

function createHabitCard(habit) {
    const done = isCompleted(habit);

    return `
        <div class="habit-card ${done ? "completed" : ""}">
            <div class="habit-icon">${escapeHTML(habit.icon)}</div>

            <div class="habit-info">
                <h3>${escapeHTML(habit.name)}</h3>
                <p>
                    ${escapeHTML(habit.category)}
                    ·
                    ${escapeHTML(habit.target)}
                </p>
            </div>

            <button
                class="check-button ${done ? "checked" : ""}"
                data-id="${escapeHTML(habit.id)}"
                aria-label="${done ? "Undo completion" : "Complete habit"}"
            >
                ${done ? "✓" : "○"}
            </button>
        </div>
    `;
}

function renderToday() {
    const container = $("todayHabitList");

    if (!container) return;

    if (data.habits.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div>🌱</div>
                <h3>No habits yet</h3>
                <p>Add your first habit to get started.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = data.habits.map(createHabitCard).join("");
}


// 10. RENDER ALL HABITS

let currentFilter = "all";

function renderAllHabits() {
    const container = $("allHabitList");

    if (!container) return;

    let habits = [...data.habits];

    if (currentFilter === "active") {
        habits = habits.filter(habit => !isCompleted(habit));
    }

    if (currentFilter === "completed") {
        habits = habits.filter(habit => isCompleted(habit));
    }

    if (habits.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div>✨</div>
                <h3>Nothing here</h3>
                <p>Your habits will appear here.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = habits.map(habit => {
        const done = isCompleted(habit);

        return `
            <div class="habit-card ${done ? "completed" : ""}">
                <div class="habit-icon">${escapeHTML(habit.icon)}</div>

                <div class="habit-info">
                    <h3>${escapeHTML(habit.name)}</h3>
                    <p>
                        ${escapeHTML(habit.category)}
                        ·
                        ${escapeHTML(habit.target)}
                    </p>
                </div>

                <div class="habit-actions">
                    <button class="check-button ${done ? "checked" : ""}"
                        data-id="${escapeHTML(habit.id)}">
                        ${done ? "✓" : "○"}
                    </button>

                    <button class="edit-habit"
                        data-id="${escapeHTML(habit.id)}"
                        aria-label="Edit habit">
                        ✏️
                    </button>

                    <button class="delete-habit"
                        data-id="${escapeHTML(habit.id)}"
                        aria-label="Delete habit">
                        🗑️
                    </button>
                </div>
            </div>
        `;
    }).join("");
}


// 11. TOGGLE HABIT

function toggleHabit(id) {
    const habit = data.habits.find(item => item.id === id);

    if (!habit) return;

    const key = today();
    const index = habit.completions.indexOf(key);

    if (index >= 0) {
        habit.completions.splice(index, 1);
        showToast("Habit unchecked");
    } else {
        habit.completions.push(key);
        showToast("Great work! Habit completed.");
    }

    saveData();
    renderApp();
}


// 12. ADD AND EDIT HABITS

function openHabitModal(habit = null) {
    const modal = $("habitModal");
    const form = $("habitForm");

    if (!modal || !form) return;

    form.reset();

    if (habit) {
        if ($("habitModalTitle")) {
            $("habitModalTitle").textContent = "Edit Habit";
        }

        if ($("habitId")) $("habitId").value = habit.id;
        if ($("habitName")) $("habitName").value = habit.name;
        if ($("habitCategory")) {
            $("habitCategory").value = habit.category;
        }
        if ($("habitTarget")) $("habitTarget").value = habit.target;
        if ($("habitIcon")) $("habitIcon").value = habit.icon;
    } else {
        if ($("habitModalTitle")) {
            $("habitModalTitle").textContent = "Add New Habit";
        }

        if ($("habitId")) $("habitId").value = "";
        if ($("habitIcon")) $("habitIcon").value = "🌱";
    }

    modal.classList.add("open");
}

function closeHabitModal() {
    $("habitModal")?.classList.remove("open");
}

function saveHabit(event) {
    event.preventDefault();

    const id = $("habitId")?.value;

    const name = $("habitName")?.value.trim();
    const category = $("habitCategory")?.value || "Personal";
    const target = $("habitTarget")?.value.trim() || "Daily";
    const icon = $("habitIcon")?.value.trim() || "🌱";

    if (!name) {
        showToast("Please enter a habit name");
        return;
    }

    if (id) {
        const habit = data.habits.find(item => item.id === id);

        if (habit) {
            habit.name = name;
            habit.category = category;
            habit.target = target;
            habit.icon = icon;
        }

        showToast("Habit updated successfully");
    } else {
        data.habits.push({
            id: Date.now().toString(),
            name,
            category,
            target,
            icon,
            completions: []
        });

        showToast("New habit added!");
    }

    saveData();
    closeHabitModal();
    renderApp();
}


// 13. DELETE HABIT

function deleteHabit(id) {
    const habit = data.habits.find(item => item.id === id);

    if (!habit) return;

    const confirmed = confirm(
        `Are you sure you want to delete "${habit.name}"?`
    );

    if (!confirmed) return;

    data.habits = data.habits.filter(item => item.id !== id);

    saveData();
    renderApp();

    showToast("Habit deleted");
}


// 14. WEEKLY CHART

function renderWeeklyChart() {
    const chart = $("weekChart");

    if (!chart) return;

    const days = [];

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        const key = dateKey(date);

        const completed = data.habits.filter(
            habit => habit.completions.includes(key)
        ).length;

        const percent = data.habits.length
            ? Math.round(completed / data.habits.length * 100)
            : 0;

        days.push({
            label: date.toLocaleDateString("en", {
                weekday: "short"
            }),
            completed,
            percent
        });
    }

    chart.innerHTML = days.map(day => `
        <div class="chart-column">
            <div class="chart-value">${day.percent}%</div>

            <div class="chart-bar-wrapper">
                <div class="chart-bar"
                    style="height:${Math.max(day.percent, 3)}%">
                </div>
            </div>

            <div class="chart-label">${day.label}</div>
        </div>
    `).join("");
}


// 15. CALENDAR

let calendarDate = new Date();

function renderCalendar() {
    const grid = $("calendarGrid");

    if (!grid) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    if ($("monthLabel")) {
        $("monthLabel").textContent =
            calendarDate.toLocaleDateString("en", {
                month: "long",
                year: "numeric"
            });
    }

    let html = "";

    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .forEach(day => {
            html += `<div class="calendar-weekday">${day}</div>`;
        });

    for (let i = 0; i < firstDay; i++) {
        html += `<div class="calendar-day empty"></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const key = dateKey(date);

        const completed = data.habits.filter(
            habit => habit.completions.includes(key)
        ).length;

        const total = data.habits.length;

        const isToday = key === today();
        const isDone = total > 0 && completed === total;
        const isSome = completed > 0 && !isDone;

        let classes = "calendar-day";

        if (isToday) classes += " today";
        if (isDone) classes += " done";
        if (isSome) classes += " some";

        html += `
            <div class="${classes}" title="${completed} of ${total} habits completed">
                <span>${day}</span>
                ${completed > 0
                    ? `<small>${completed}/${total}</small>`
                    : ""}
            </div>
        `;
    }

    grid.innerHTML = html;
}


// 16. REFLECTION

function loadReflection() {
    const input = $("reflectionInput");

    if (!input) return;

    input.value = data.reflections[today()] || "";
}

function saveReflection() {
    const input = $("reflectionInput");

    if (!input) return;

    data.reflections[today()] = input.value.trim();

    saveData();

    const status = $("reflectionStatus");

    if (status) {
        status.textContent = "Reflection saved successfully!";
    }

    showToast("Reflection saved!");
}


// 17. INSIGHTS

function renderInsights() {
    const totalChecks = $("totalChecks");
    const overallRate = $("overallRate");
    const activeHabits = $("activeHabits");
    const trackedDays = $("trackedDays");
    const breakdown = $("habitBreakdown");

    if (totalChecks) {
        totalChecks.textContent = getTotalChecks();
    }

    if (overallRate) {
        const possibleChecks = data.habits.reduce(
            (sum, habit) => sum + new Set(habit.completions).size,
            0
        );

        const totalDays = Math.max(
            1,
            ...data.habits.map(habit =>
                new Set(habit.completions).size
            )
        );

        const rate = data.habits.length
            ? Math.round(possibleChecks / (data.habits.length * totalDays) * 100)
            : 0;

        overallRate.textContent = `${rate}%`;
    }

    if (activeHabits) {
        activeHabits.textContent = data.habits.length;
    }

    if (trackedDays) {
        const dates = new Set(
            data.habits.flatMap(habit => habit.completions)
        );

        trackedDays.textContent = dates.size;
    }

    if (breakdown) {
        if (!data.habits.length) {
            breakdown.innerHTML = `
                <p class="empty-state">Add habits to see your progress.</p>
            `;
        } else {
            breakdown.innerHTML = data.habits.map(habit => {
                const count = new Set(habit.completions).size;

                const percentage = Math.min(
                    100,
                    Math.round(count / Math.max(1, getTrackedDays()) * 100)
                );

                return `
                    <div class="breakdown-item">
                        <div class="breakdown-heading">
                            <span>${escapeHTML(habit.icon)} ${escapeHTML(habit.name)}</span>
                            <span>${count} days</span>
                        </div>

                        <div class="progress-track">
                            <div class="progress-fill"
                                style="width:${percentage}%">
                            </div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }
}

function getTrackedDays() {
    const dates = new Set(
        data.habits.flatMap(habit => habit.completions)
    );

    return Math.max(1, dates.size);
}


// 18. UPDATE DASHBOARD STATISTICS

function updateStats() {
    const percent = getCompletionRate();

    if ($("todayPercent")) {
        $("todayPercent").textContent = `${percent}%`;
    }

    if ($("todayProgressBar")) {
        $("todayProgressBar").style.width = `${percent}%`;
    }

    if ($("completedCount")) {
        $("completedCount").textContent =
            `${completedToday().length}/${data.habits.length}`;
    }

    if ($("currentStreak")) {
        $("currentStreak").textContent = getCurrentStreak();
    }

    if ($("bestStreak")) {
        $("bestStreak").textContent = getBestStreak();
    }

    if ($("todayLabel")) {
        $("todayLabel").textContent =
            new Date().toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric"
            });
    }

    if ($("datePill")) {
        $("datePill").textContent =
            new Date().toLocaleDateString("en", {
                month: "short",
                day: "numeric"
            });
    }
}


// 19. NAVIGATION

const pageTitles = {
    today: "Today's Overview",
    habits: "My Habits",
    calendar: "Habit Calendar",
    insights: "Your Insights"
};

function showView(view) {
    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.view === view
        );
    });

    document.querySelectorAll("[id^='view-']").forEach(section => {
        section.classList.toggle(
            "active",
            section.id === `view-${view}`
        );
    });

    if ($("pageTitle")) {
        $("pageTitle").textContent =
            pageTitles[view] || "HabitFlow";
    }

    if (view === "calendar") renderCalendar();
    if (view === "insights") renderInsights();
}


// 20. MAIN RENDER FUNCTION

function renderApp() {
    updateStats();
    updateFeedback();
    renderToday();
    renderAllHabits();
    renderWeeklyChart();
    renderCalendar();
    renderInsights();
    loadReflection();
}


// 21. EVENT LISTENERS

document.addEventListener("click", event => {
    const checkButton = event.target.closest(".check-button");

    if (checkButton) {
        toggleHabit(checkButton.dataset.id);
        return;
    }

    const editButton = event.target.closest(".edit-habit");

    if (editButton) {
        const habit = data.habits.find(
            item => item.id === editButton.dataset.id
        );

        if (habit) openHabitModal(habit);
        return;
    }

    const deleteButton = event.target.closest(".delete-habit");

    if (deleteButton) {
        deleteHabit(deleteButton.dataset.id);
        return;
    }

    const navLink = event.target.closest(".nav-link");

    if (navLink) {
        showView(navLink.dataset.view);
        return;
    }

    const goButton = event.target.closest("[data-go]");

    if (goButton) {
        showView(goButton.dataset.go);
        return;
    }

    const filterButton = event.target.closest(".filter-chip");

    if (filterButton) {
        currentFilter = filterButton.dataset.filter;

        document.querySelectorAll(".filter-chip").forEach(button => {
            button.classList.toggle(
                "active",
                button === filterButton
            );
        });

        renderAllHabits();
        return;
    }

    if (event.target.closest(".close-modal")) {
        closeHabitModal();
        return;
    }

    if (event.target.closest(".close-auth")) {
        $("authModal")?.classList.remove("open");
    }
});


// ADD HABIT BUTTONS

$("addHabitTop")?.addEventListener("click", () => {
    openHabitModal();
});

$("addHabitPage")?.addEventListener("click", () => {
    openHabitModal();
});


// HABIT FORM

$("habitForm")?.addEventListener("submit", saveHabit);


// CALENDAR BUTTONS

$("prevMonth")?.addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();
});

$("nextMonth")?.addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    renderCalendar();
});


// REFLECTION BUTTON

$("saveReflection")?.addEventListener("click", saveReflection);


// CLOSE MODAL WHEN CLICKING OUTSIDE

$("habitModal")?.addEventListener("click", event => {
    if (event.target === $("habitModal")) {
        closeHabitModal();
    }
});


// 22. OPTIONAL FIREBASE CLOUD SYNC

async function setupFirebase() {
    const configured = Object.values(firebaseConfig).every(
        value => value.trim() !== ""
    );

    if (!configured) {
        return;
    }

    try {
        const appModule = await import(
            "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"
        );

        const authModule = await import(
            "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"
        );

        const firestoreModule = await import(
            "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js"
        );

        firebaseApp = appModule.initializeApp(firebaseConfig);

        firebaseAuth = authModule.getAuth(firebaseApp);
        firebaseDB = firestoreModule.getFirestore(firebaseApp);

        firebaseFunctions = {
            createUser: authModule.createUserWithEmailAndPassword,
            signIn: authModule.signInWithEmailAndPassword,
            signOut: authModule.signOut,
            updateProfile: authModule.updateProfile,
            onAuthStateChanged: authModule.onAuthStateChanged,
            doc: firestoreModule.doc,
            getDoc: firestoreModule.getDoc,
            setDoc: firestoreModule.setDoc
        };

        firebaseFunctions.onAuthStateChanged(
            firebaseAuth,
            async user => {
                currentUser = user;

                if (user) {
                    await loadFromCloud();
                    updateProfileUI(user);
                } else {
                    updateProfileUI(null);
                }

                renderApp();
            }
        );

        console.log("Firebase connected");

    } catch (error) {
        console.error("Firebase setup failed:", error);
        showToast("Cloud sync could not connect");
    }
}


async function syncToCloud() {
    if (!currentUser || !firebaseDB || !firebaseFunctions) {
        return;
    }

    try {
        const reference = firebaseFunctions.doc(
            firebaseDB,
            "users",
            currentUser.uid
        );

        await firebaseFunctions.setDoc(reference, {
            habits: data.habits,
            reflections: data.reflections,
            updatedAt: new Date().toISOString()
        });

    } catch (error) {
        console.error("Cloud save failed:", error);
        showToast("Cloud sync failed. Your local data is safe.");
    }
}


async function loadFromCloud() {
    if (!currentUser || !firebaseDB || !firebaseFunctions) {
        return;
    }

    try {
        const reference = firebaseFunctions.doc(
            firebaseDB,
            "users",
            currentUser.uid
        );

        const snapshot = await firebaseFunctions.getDoc(reference);

        if (snapshot.exists()) {
            const cloudData = snapshot.data();

            if (Array.isArray(cloudData.habits)) {
                data.habits = cloudData.habits;
            }

            if (cloudData.reflections) {
                data.reflections = cloudData.reflections;
            }

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(data)
            );
        } else {
            await syncToCloud();
        }

    } catch (error) {
        console.error("Cloud loading failed:", error);
        showToast("Unable to load cloud data");
    }
}


// 23. PROFILE DISPLAY

function updateProfileUI(user) {
    const name = user?.displayName || "Guest";
    const email = user?.email || "Local mode";

    if ($("profileName")) {
        $("profileName").textContent = name;
    }

    if ($("profileMode")) {
        $("profileMode").textContent = email;
    }

    if ($("avatarInitial")) {
        $("avatarInitial").textContent =
            name.charAt(0).toUpperCase();
    }

    if ($("logoutButton")) {
        $("logoutButton").style.display = user ? "block" : "none";
    }
}


// 24. LOGIN AND SIGN UP

$("openAuth")?.addEventListener("click", () => {
    if (!firebaseAuth) {
        showToast("Set up Firebase to enable account login");
        return;
    }

    $("authModal")?.classList.add("open");
});

$("authForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    if (!firebaseAuth || !firebaseFunctions) {
        if ($("authMessage")) {
            $("authMessage").textContent =
                "Please configure Firebase first.";
        }
        return;
    }

    const name = $("authName")?.value.trim();
    const email = $("authEmail")?.value.trim();
    const password = $("authPassword")?.value;

    if (!email || !password) return;

    const button = $("signInButton");

    if (button) {
        button.disabled = true;
        button.textContent = "Please wait...";
    }

    try {
        let result;

        if (name) {
            result = await firebaseFunctions.createUser(
                firebaseAuth,
                email,
                password
            );

            await firebaseFunctions.updateProfile(result.user, {
                displayName: name
            });

            currentUser = result.user;
        } else {
            result = await firebaseFunctions.signIn(
                firebaseAuth,
                email,
                password
            );

            currentUser = result.user;
        }

        await loadFromCloud();

        $("authModal")?.classList.remove("open");

        updateProfileUI(currentUser);
        renderApp();

        showToast("Successfully signed in!");

    } catch (error) {
        console.error(error);

        if ($("authMessage")) {
            $("authMessage").textContent =
                error.message || "Login failed";
        }
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Continue";
        }
    }
});


// 25. LOGOUT

$("logoutButton")?.addEventListener("click", async () => {
    if (!firebaseAuth || !firebaseFunctions) return;

    try {
        await firebaseFunctions.signOut(firebaseAuth);

        currentUser = null;

        updateProfileUI(null);

        showToast("Signed out successfully");

    } catch (error) {
        console.error(error);
        showToast("Unable to sign out");
    }
});


// 26. START APPLICATION

function startApp() {
    showQuote();
    renderApp();
    updateProfileUI(null);

    setupFirebase();
}

document.addEventListener("DOMContentLoaded", startApp);

// Also start if this script loads after the page is ready.
if (document.readyState !== "loading") {
    startApp();
}