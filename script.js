

/* ==================================
   MINDORA - MY STUDY UNIVERSE
   Main JavaScript
   Made with curiosity ♡
================================== */


/* 1. SAVE AND LOAD DATA */

function loadData(key, fallback) {
    try {
        let saved = localStorage.getItem(key);

        if (saved === null) {
            return fallback;
        }

        return JSON.parse(saved);

    } catch (error) {
        return fallback;
    }
}


let sessions = loadData("mindoraSessions", []);
let missions = loadData("mindoraMissions", []);
let moods = loadData("mindoraMoods", {});
let unlockedBadges = loadData("mindoraBadges", []);
let weeklyGoal = loadData("mindoraWeeklyGoal", 600);
let darkMode = localStorage.getItem("mindoraTheme") === "dark";


/* 2. SMALL HELPERS */

function get(id) {
    return document.getElementById(id);
}


function listen(id, eventName, action) {
    let item = get(id);

    if (item) {
        item.addEventListener(eventName, action);
    }
}


function pad(number) {
    return number < 10 ? "0" + number : String(number);
}


function dateKey(date) {
    return date.getFullYear() + "-" +
        pad(date.getMonth() + 1) + "-" +
        pad(date.getDate());
}


function getToday() {
    return dateKey(new Date());
}


function formatTime(seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));

    let hours = Math.floor(seconds / 3600);
    let minutes = Math.floor((seconds % 3600) / 60);

    if (hours && minutes) {
        return hours + "h " + minutes + "m";
    }

    if (hours) {
        return hours + "h";
    }

    if (minutes) {
        return minutes + " min";
    }

    return seconds + " sec";
}


function totalTime(list) {
    let total = 0;

    for (let i = 0; i < list.length; i++) {
        total += Number(list[i].duration) || 0;
    }

    return total;
}


function safeText(value) {
    return String(value).replace(/[&<>"']/g, function(ch) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[ch];
    });
}


function dateLabel(key) {
    let parts = key.split("-");

    let date = new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2])
    );

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
    });
}


function saveData() {
    localStorage.setItem("mindoraSessions", JSON.stringify(sessions));
    localStorage.setItem("mindoraMissions", JSON.stringify(missions));
    localStorage.setItem("mindoraMoods", JSON.stringify(moods));
    localStorage.setItem("mindoraBadges", JSON.stringify(unlockedBadges));
    localStorage.setItem("mindoraWeeklyGoal", JSON.stringify(weeklyGoal));
}


function showToast(message) {
    let toast = get("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(function() {
        toast.classList.remove("show");
    }, 2500);
}


/* 3. PAGE NAVIGATION */

let pageTitles = {
    dashboard: "Welcome back! ✨",
    focus: "Focus Studio",
    missions: "Today's Missions ✧",
    progress: "My Progress",
    achievements: "Achievement Gallery",
    settings: "Mindora Settings"
};


function openPage(name) {
    let pages = document.querySelectorAll(".page");

    for (let i = 0; i < pages.length; i++) {
        pages[i].classList.add("hidden");
    }

    let chosen = get(name);

    if (!chosen) return;

    chosen.classList.remove("hidden");

    let buttons = document.querySelectorAll(".nav-btn");

    for (let i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle(
            "active",
            buttons[i].getAttribute("data-page") === name
        );
    }

    get("pageTitle").textContent = pageTitles[name] || "Mindora";

    if (name === "dashboard") showDashboard();
    if (name === "missions") showMissions();
    if (name === "progress") showProgress();
    if (name === "achievements") showAchievements();

    window.scrollTo(0, 0);
}


let navButtons = document.querySelectorAll(".nav-btn");

for (let i = 0; i < navButtons.length; i++) {
    navButtons[i].addEventListener("click", function() {
        openPage(this.getAttribute("data-page"));
    });
}


let goButtons = document.querySelectorAll("[data-go]");

for (let i = 0; i < goButtons.length; i++) {
    goButtons[i].addEventListener("click", function() {
        openPage(this.getAttribute("data-go"));
    });
}


/* 4. FOCUS STUDIO TIMER */

let timerInterval = null;
let remainingSeconds = 25 * 60;
let plannedSeconds = 25 * 60;
let timerRunning = false;
let sessionStarted = false;
let selectedSubject = "";
let selectedTask = "";
let timerEndAt = null;


function saveTimerState() {
    if (!sessionStarted) {
        localStorage.removeItem("mindoraTimer");
        return;
    }

    localStorage.setItem("mindoraTimer", JSON.stringify({
        subject: selectedSubject,
        task: selectedTask,
        plannedSeconds: plannedSeconds,
        remainingSeconds: remainingSeconds,
        running: timerRunning,
        endAt: timerRunning ? timerEndAt : null
    }));
}


/* Show hours too when the timer is longer than one hour */

function updateTimerDisplay() {
    if (!get("timerDisplay")) return;

    let hours = Math.floor(remainingSeconds / 3600);
    let minutes = Math.floor((remainingSeconds % 3600) / 60);
    let seconds = remainingSeconds % 60;

    if (hours > 0) {
        get("timerDisplay").textContent =
            pad(hours) + ":" +
            pad(minutes) + ":" +
            pad(seconds);
    } else {
        get("timerDisplay").textContent =
            pad(minutes) + ":" +
            pad(seconds);
    }
}


function timerMessage(message) {
    if (get("timerMessage")) {
        get("timerMessage").textContent = message;
    }
}


function lockTimer(locked) {
    let ids = [
        "focusSubject",
        "customSubject",
        "focusTask",
        "focusDuration"
    ];

    for (let i = 0; i < ids.length; i++) {
        if (get(ids[i])) {
            get(ids[i]).disabled = locked;
        }
    }
}


function getSelectedSubject() {
    let subject = get("focusSubject").value;

    if (subject === "Other") {
        subject = get("customSubject").value.trim();
    }

    return subject;
}


function updateTimerStatus(status) {
    if (get("timerStatus")) {
        get("timerStatus").textContent = status;
    }
}


function resetTimer() {
    clearInterval(timerInterval);

    timerInterval = null;
    timerRunning = false;
    sessionStarted = false;
    timerEndAt = null;

    let duration = Number(get("focusDuration").value) || 25;

    remainingSeconds = duration * 60;
    plannedSeconds = remainingSeconds;

    selectedSubject = "";
    selectedTask = "";

    lockTimer(false);

    updateTimerStatus("READY WHEN YOU ARE");

    get("focusDescription").textContent =
        "Ready to make a little progress?";

    timerMessage("");
    updateTimerDisplay();

    saveTimerState();
}


function saveStudySession(completed) {
    if (!sessionStarted) return;

    let elapsed = completed ?
        plannedSeconds :
        plannedSeconds - remainingSeconds;

    if (elapsed < 1) {
        showToast("Study for a little while before saving!");
        return;
    }

    sessions.push({
        id: String(Date.now()),
        subject: selectedSubject,
        task: selectedTask,
        duration: elapsed,
        date: getToday()
    });

    saveData();

    checkAchievements();
    refreshWebsite();
}


function completeTimer() {
    if (!sessionStarted) return;

    clearInterval(timerInterval);

    timerInterval = null;
    remainingSeconds = 0;
    timerRunning = false;
    timerEndAt = null;

    updateTimerDisplay();
    updateTimerStatus("SESSION COMPLETE");

    saveStudySession(true);

    showToast("Session complete! You did it! ✨");

    resetTimer();
}


function updateTimer() {
    if (!timerRunning || !timerEndAt) return;

    remainingSeconds = Math.max(
        0,
        Math.ceil((timerEndAt - Date.now()) / 1000)
    );

    updateTimerDisplay();

    if (remainingSeconds <= 0) {
        completeTimer();
        return;
    }

    saveTimerState();
}


function startTimer() {
    if (timerRunning) return;

    if (!sessionStarted) {
        selectedSubject = getSelectedSubject();
        selectedTask = get("focusTask").value.trim();

        let duration = Number(get("focusDuration").value);

        if (!selectedSubject || !selectedTask) {
            timerMessage("Choose a subject and enter your study topic.");
            return;
        }

        if (!duration || duration < 1 || duration > 720) {
            timerMessage("Please choose a valid study time.");
            return;
        }

        plannedSeconds = duration * 60;
        remainingSeconds = plannedSeconds;
        sessionStarted = true;

        lockTimer(true);
        timerMessage("");

        get("focusDescription").textContent =
            "Now studying: " + selectedTask;
    }

    timerRunning = true;

    timerEndAt = Date.now() + remainingSeconds * 1000;

    updateTimerStatus("FOCUS IN PROGRESS");

    saveTimerState();

    clearInterval(timerInterval);

    timerInterval = setInterval(updateTimer, 250);

    updateTimer();
}


function pauseTimer() {
    if (!timerRunning) return;

    updateTimer();

    if (!timerRunning) return;

    clearInterval(timerInterval);

    timerInterval = null;
    timerRunning = false;
    timerEndAt = null;

    updateTimerStatus("PAUSED");
    updateTimerDisplay();

    saveTimerState();

    showToast("Take a breath. Your timer is paused.");
}


function finishTimer() {
    if (!sessionStarted) {
        showToast("Start a study session first!");
        return;
    }

    if (timerRunning) {
        updateTimer();

        if (!sessionStarted) return;

        clearInterval(timerInterval);

        timerInterval = null;
        timerRunning = false;
        timerEndAt = null;
    }

    let elapsed = plannedSeconds - remainingSeconds;

    if (elapsed < 1) {
        showToast("You haven't studied yet!");
        saveTimerState();
        return;
    }

    saveStudySession(false);

    showToast("Your study time has been saved! ♡");

    resetTimer();
}


listen("startTimer", "click", startTimer);
listen("pauseTimer", "click", pauseTimer);
listen("finishTimer", "click", finishTimer);


listen("resetTimer", "click", function() {
    if (sessionStarted &&
        !confirm("Reset this timer? Your current session won't be saved.")) {
        return;
    }

    resetTimer();
});


/* SHOW CUSTOM SUBJECT FIELD */

listen("focusSubject", "change", function() {
    let custom = get("customSubject");

    if (!custom) return;

    custom.classList.toggle("hidden", this.value !== "Other");
});


/* RESTORE SAVED TIMER */

function restoreTimer() {
    let saved = loadData("mindoraTimer", null);

    if (!saved || !saved.plannedSeconds) {
        updateTimerDisplay();
        return;
    }

    selectedSubject = saved.subject || "";
    selectedTask = saved.task || "";

    plannedSeconds = Number(saved.plannedSeconds);
    remainingSeconds = Number(saved.remainingSeconds);

    sessionStarted = true;

    if (get("focusSubject")) {
        let options = Array.from(get("focusSubject").options);

        let found = options.some(function(option) {
            return option.value === selectedSubject ||
                option.textContent === selectedSubject;
        });

        if (found) {
            get("focusSubject").value = selectedSubject;
        } else {
            get("focusSubject").value = "Other";
            get("customSubject").value = selectedSubject;
            get("customSubject").classList.remove("hidden");
        }
    }

    get("focusTask").value = selectedTask;

    get("focusDescription").textContent =
        "Now studying: " + selectedTask;

    lockTimer(true);

    if (saved.running && saved.endAt) {
        timerRunning = true;
        timerEndAt = Number(saved.endAt);

        remainingSeconds = Math.max(
            0,
            Math.ceil((timerEndAt - Date.now()) / 1000)
        );

        if (remainingSeconds <= 0) {
            completeTimer();
            return;
        }

        updateTimerStatus("FOCUS IN PROGRESS");

        timerInterval = setInterval(updateTimer, 250);

        updateTimer();

    } else {
        timerRunning = false;
        timerEndAt = null;

        updateTimerStatus("PAUSED");
    }

    updateTimerDisplay();
}


/* 5. THEME */

function applyTheme() {
    document.body.classList.toggle("dark", darkMode);

    if (get("themeButton")) {
        get("themeButton").textContent =
            darkMode ? "☀ Light Theme" : "☾ Dark Theme";
    }
}


listen("themeButton", "click", function() {
    darkMode = !darkMode;

    localStorage.setItem(
        "mindoraTheme",
        darkMode ? "dark" : "light"
    );

    applyTheme();
});


/* 6. WEEKLY GRAPH - MONDAY TO SUNDAY */

function getSevenDays() {
    let days = [];

    let today = new Date();

    today.setHours(0, 0, 0, 0);

    let daysSinceMonday = (today.getDay() + 6) % 7;

    let monday = new Date(today);

    monday.setDate(today.getDate() - daysSinceMonday);

    for (let i = 0; i < 7; i++) {
        let date = new Date(monday);

        date.setDate(monday.getDate() + i);

        let key = dateKey(date);
        let seconds = 0;

        for (let j = 0; j < sessions.length; j++) {
            if (sessions[j].date === key) {
                seconds += Number(sessions[j].duration) || 0;
            }
        }

        days.push({
            key: key,
            name: date.toLocaleDateString("en-IN", {
                weekday: "short"
            }),
            seconds: seconds
        });
    }

    return days;
}


function drawChart(id) {
    let chart = get(id);

    if (!chart) return;

    let days = getSevenDays();
    let max = 3600;

    for (let i = 0; i < days.length; i++) {
        if (days[i].seconds > max) {
            max = days[i].seconds;
        }
    }

    let html = "";

    for (let i = 0; i < days.length; i++) {
        let height = days[i].seconds === 0 ?
            3 :
            Math.max(8, days[i].seconds / max * 100);

        html +=
            '<div class="chart-column">' +
                '<div class="bar-space">' +
                    '<div class="chart-bar" style="height:' +
                    height + '%" title="' +
                    formatTime(days[i].seconds) +
                    '"></div>' +
                '</div>' +
                '<strong>' +
                Math.floor(days[i].seconds / 60) +
                '</strong>' +
                '<small>' + days[i].name + '</small>' +
            '</div>';
    }

    chart.innerHTML = html;
}


/* 7. STUDY STREAK */

function getStreak() {
    let studied = {};

    for (let i = 0; i < sessions.length; i++) {
        studied[sessions[i].date] = true;
    }

    let check = new Date();

    check.setHours(0, 0, 0, 0);

    if (!studied[dateKey(check)]) {
        check.setDate(check.getDate() - 1);
    }

    let count = 0;

    while (studied[dateKey(check)]) {
        count++;

        check.setDate(check.getDate() - 1);
    }

    return count;
}


/* 8. MOOD AND MOTIVATION */

let moodMessages = {
    Happy: "Wonderful! Keep that positive energy going. ✨",
    Okay: "That's perfectly fine. One little step is enough.",
    Tired: "Rest if you need to. Your well-being matters too. ♡",
    Stressed: "Breathe. You don't have to finish everything at once."
};


function showMood() {
    let mood = moods[getToday()] || "";

    let buttons = document.querySelectorAll("[data-mood]");

    for (let i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle(
            "selected",
            buttons[i].getAttribute("data-mood") === mood
        );
    }

    get("moodMessage").textContent = mood ?
        "Today's mood: " + mood :
        "Choose how you feel today.";

    get("motivationText").textContent = mood ?
        moodMessages[mood] :
        "Every small effort matters. Keep going!";
}


let moodButtons = document.querySelectorAll("[data-mood]");

for (let i = 0; i < moodButtons.length; i++) {
    moodButtons[i].addEventListener("click", function() {
        moods[getToday()] = this.getAttribute("data-mood");

        saveData();
        showMood();

        showToast("Mood saved! ♡");
    });
}


/* 9. ACHIEVEMENTS */

let achievements = [
    {
        id: "first",
        name: "First Steps",
        icon: "✦",
        description: "Complete your first study session.",
        test: function() {
            return sessions.length >= 1;
        }
    },
    {
        id: "five",
        name: "Getting Started",
        icon: "♡",
        description: "Complete five study sessions.",
        test: function() {
            return sessions.length >= 5;
        }
    },
    {
        id: "ten",
        name: "Study Star",
        icon: "★",
        description: "Complete ten study sessions.",
        test: function() {
            return sessions.length >= 10;
        }
    },
    {
        id: "streak",
        name: "Three Day Rhythm",
        icon: "🔥",
        description: "Study for three consecutive days.",
        test: function() {
            return getStreak() >= 3;
        }
    },
    {
        id: "mission",
        name: "Mission Master",
        icon: "✓",
        description: "Complete five daily missions.",
        test: function() {
            return missions.filter(function(item) {
                return item.done;
            }).length >= 5;
        }
    },
    {
        id: "hours",
        name: "Time Well Spent",
        icon: "◷",
        description: "Study for five hours in total.",
        test: function() {
            return totalTime(sessions) >= 18000;
        }
    },
    {
        id: "goal",
        name: "Goal Getter",
        icon: "🎯",
        description: "Reach your weekly study goal.",
        test: function() {
            return getWeeklyTime() >= weeklyGoal * 60;
        }
    },
    {
        id: "twenty",
        name: "Twenty Sessions",
        icon: "🏆",
        description: "Complete twenty study sessions.",
        test: function() {
            return sessions.length >= 20;
        }
    }
];


function checkAchievements() {
    for (let i = 0; i < achievements.length; i++) {
        let item = achievements[i];

        if (item.test() &&
            unlockedBadges.indexOf(item.id) === -1) {

            unlockedBadges.push(item.id);

            saveData();

            showToast(
                "New achievement unlocked: " +
                item.name + "! ✨"
            );
        }
    }
}


function showAchievements() {
    checkAchievements();

    let gallery = get("achievementGallery");

    if (!gallery) return;

    let html = "";

    for (let i = 0; i < achievements.length; i++) {
        let item = achievements[i];

        let unlocked =
            unlockedBadges.indexOf(item.id) !== -1;

        html +=
            '<div class="badge-card ' +
            (unlocked ? "" : "locked") + '">' +
                '<div class="badge-icon">' +
                (unlocked ? item.icon : "?") +
                '</div>' +
                '<h3>' + safeText(item.name) + '</h3>' +
                '<p>' + safeText(item.description) + '</p>' +
                '<p>' +
                (unlocked ? "Unlocked ✓" : "Not unlocked yet") +
                '</p>' +
            '</div>';
    }

    gallery.innerHTML = html;

    get("badgeCount").textContent =
        unlockedBadges.length + " / " + achievements.length;
}


/* 10. WEEKLY STUDY GOAL */

function getWeeklyTime() {
    let days = getSevenDays();
    let total = 0;

    for (let i = 0; i < days.length; i++) {
        total += days[i].seconds;
    }

    return total;
}


function showWeeklyGoal() {
    let studied = getWeeklyTime();
    let target = weeklyGoal * 60;

    let percent = target > 0 ?
        Math.min(100, studied / target * 100) : 0;

    get("weeklyGoal").value = weeklyGoal;

    get("goalFill").style.width = percent + "%";

    get("goalText").textContent =
        formatTime(studied) + " of " +
        formatTime(target) + " • " +
        Math.floor(percent) + "% completed";

    checkAchievements();
}


listen("saveGoal", "click", function() {
    let value = Number(get("weeklyGoal").value);

    if (!value || value < 1 || value > 10080) {
        showToast("Enter a valid weekly goal.");
        return;
    }

    weeklyGoal = value;

    saveData();
    showWeeklyGoal();

    showToast("Your weekly goal is saved! 🎯");
});


/* 11. MY PROGRESS */

function showProgress() {
    get("totalTime").textContent =
        formatTime(totalTime(sessions));

    get("totalSessions").textContent = sessions.length;

    get("progressStreak").textContent =
        getStreak() + " days";

    drawChart("progressChart");

    showWeeklyGoal();


    /* Find the most productive day */

    let dailyTotals = {};

    for (let i = 0; i < sessions.length; i++) {
        let date = sessions[i].date;

        dailyTotals[date] =
            (dailyTotals[date] || 0) +
            Number(sessions[i].duration);
    }

    let bestDate = "";
    let bestTime = 0;

    for (let date in dailyTotals) {
        if (dailyTotals[date] > bestTime) {
            bestTime = dailyTotals[date];
            bestDate = date;
        }
    }

    get("bestDay").textContent =
        bestDate ? dateLabel(bestDate) : "--";


    /* Subject-wise progress */

    let totals = {};

    for (let i = 0; i < sessions.length; i++) {
        let subject = sessions[i].subject || "Other";

        totals[subject] =
            (totals[subject] || 0) +
            Number(sessions[i].duration);
    }

    let names = Object.keys(totals);
    let max = 1;

    for (let i = 0; i < names.length; i++) {
        if (totals[names[i]] > max) {
            max = totals[names[i]];
        }
    }

    let subjectHTML = "";

    if (names.length === 0) {
        subjectHTML =
            '<p class="empty-state">Your subject progress will appear here after your first study session. ♡</p>';
    }

    for (let i = 0; i < names.length; i++) {
        subjectHTML +=
            '<div class="subject-item">' +
                '<div class="subject-label">' +
                    '<strong>' + safeText(names[i]) + '</strong>' +
                    '<span>' + formatTime(totals[names[i]]) + '</span>' +
                '</div>' +
                '<div class="subject-track">' +
                    '<div class="subject-fill" style="width:' +
                    (totals[names[i]] / max * 100) +
                    '%"></div>' +
                '</div>' +
            '</div>';
    }

    get("subjectProgress").innerHTML = subjectHTML;


    /* Study history */

    let history = get("studyHistory");
    let historyHTML = "";

    let sortedSessions = sessions.slice().sort(function(a, b) {
        return Number(b.id) - Number(a.id);
    });

    if (sortedSessions.length === 0) {
        historyHTML =
            '<p class="empty-state">No study sessions yet. Your journey starts with one! ✨</p>';
    }

    for (let i = 0; i < sortedSessions.length; i++) {
        let item = sortedSessions[i];

        historyHTML +=
            '<div class="history-item">' +
                '<div>' +
                    '<strong>' + safeText(item.subject) + '</strong>' +
                    '<p>' + safeText(item.task) + '</p>' +
                '</div>' +
                '<div>' +
                    '<strong>' + formatTime(item.duration) + '</strong>' +
                    '<small>' + dateLabel(item.date) + '</small>' +
                '</div>' +
            '</div>';
    }

    history.innerHTML = historyHTML;
}


/* 12. DAILY MISSIONS */

function getTodayMissions() {
    return missions.filter(function(item) {
        return item.date === getToday();
    });
}


function showMissions() {
    let list = get("missionList");

    let todayMissions = getTodayMissions();

    let completed = todayMissions.filter(function(item) {
        return item.done;
    }).length;

    get("missionSummary").textContent =
        completed + " of " + todayMissions.length + " completed";

    if (todayMissions.length === 0) {
        list.innerHTML =
            '<p class="empty-state">No missions yet. Add your first little goal! ♡</p>';

        return;
    }

    let html = "";

    todayMissions.forEach(function(item) {
        html +=
            '<div class="mission-item ' +
            (item.done ? "completed" : "") + '">' +
                '<label class="mission-label">' +
                    '<input type="checkbox" data-mission-toggle="' +
                    safeText(item.id) + '" ' +
                    (item.done ? "checked" : "") + '>' +
                    '<span>' + safeText(item.title) + '</span>' +
                '</label>' +
                '<div class="mission-details">' +
                    '<small>' + safeText(item.subject) + '</small>' +
                    '<button class="delete-mission" data-mission-delete="' +
                    safeText(item.id) + '" type="button">×</button>' +
                '</div>' +
            '</div>';
    });

    list.innerHTML = html;


    /* Complete a mission */

    let toggles = list.querySelectorAll("[data-mission-toggle]");

    toggles.forEach(function(input) {
        input.addEventListener("change", function() {
            let id = this.getAttribute("data-mission-toggle");

            let item = missions.find(function(mission) {
                return mission.id === id;
            });

            if (!item) return;

            item.done = this.checked;

            saveData();

            checkAchievements();

            showMissions();
            showDashboard();

            showToast(item.done ?
                "Mission completed! ✨" :
                "Mission updated.");
        });
    });


    /* Delete a mission */

    let deletes = list.querySelectorAll("[data-mission-delete]");

    deletes.forEach(function(button) {
        button.addEventListener("click", function() {
            let id = this.getAttribute("data-mission-delete");

            missions = missions.filter(function(item) {
                return item.id !== id;
            });

            saveData();

            showMissions();
            showDashboard();

            showToast("Mission removed.");
        });
    });
}


listen("missionForm", "submit", function(event) {
    event.preventDefault();

    let title = get("missionInput").value.trim();
    let subject = get("missionSubject").value;

    if (!title) {
        showToast("Please enter a mission.");
        return;
    }

    missions.push({
        id: String(Date.now()),
        title: title,
        subject: subject,
        date: getToday(),
        done: false
    });

    saveData();

    get("missionInput").value = "";

    showMissions();
    showDashboard();

    showToast("New mission added! ✧");
});


/* 13. DASHBOARD */

function showDashboard() {
    let today = getToday();

    let todaySessions = sessions.filter(function(item) {
        return item.date === today;
    });

    let weekTotal = getWeeklyTime();

    get("todayTime").textContent =
        formatTime(totalTime(todaySessions));

    get("weekTime").textContent =
        formatTime(weekTotal);

    get("streakCount").textContent =
        getStreak() + " days";

    let todayMissions = getTodayMissions();

    let completedMissions = todayMissions.filter(function(item) {
        return item.done;
    }).length;

    get("missionCount").textContent =
        completedMissions + " / " + todayMissions.length;

    let hour = new Date().getHours();

    get("greeting").textContent =
        hour < 12 ? "Good morning, dreamer! ♡" :
        hour < 17 ? "Good afternoon, dreamer! ♡" :
        "Good evening, dreamer! ♡";

    drawChart("dashboardChart");

    showMood();


    /* Dashboard missions */

    let missionHTML = "";

    if (todayMissions.length === 0) {
        missionHTML =
            '<p class="empty-state">Your little mission board is waiting for you. ✨</p>';
    }

    todayMissions.slice(0, 4).forEach(function(item) {
        missionHTML +=
            '<div class="dashboard-mission ' +
            (item.done ? "completed" : "") + '">' +
                '<span>' + (item.done ? "✓" : "✧") + '</span>' +
                '<span>' + safeText(item.title) + '</span>' +
            '</div>';
    });

    get("dashboardMissions").innerHTML = missionHTML;


    /* Recently studied */

    let recentHTML = "";

    let recent = sessions.slice().sort(function(a, b) {
        return Number(b.id) - Number(a.id);
    }).slice(0, 4);

    if (recent.length === 0) {
        recentHTML =
            '<p class="empty-state">Your study sessions will appear here. ♡</p>';
    }

    recent.forEach(function(item) {
        recentHTML +=
            '<div class="history-item">' +
                '<div>' +
                    '<strong>' + safeText(item.subject) + '</strong>' +
                    '<p>' + safeText(item.task) + '</p>' +
                '</div>' +
                '<strong>' + formatTime(item.duration) + '</strong>' +
            '</div>';
    });

    get("recentSessions").innerHTML = recentHTML;
}


/* 14. REFRESH ALL WEBSITE DATA */

function refreshWebsite() {
    showDashboard();
    showMissions();
    showProgress();
    showAchievements();
}


/* 15. RESET ALL MINDORA DATA */

listen("resetAllData", "click", function() {

    let confirmed = confirm(
        "Start Mindora from the beginning? This will delete all saved study sessions, missions, moods, achievements and your weekly goal. This cannot be undone."
    );

    if (!confirmed) return;

    clearInterval(timerInterval);

    timerInterval = null;
    timerRunning = false;
    sessionStarted = false;
    timerEndAt = null;

    sessions = [];
    missions = [];
    moods = {};
    unlockedBadges = [];

    weeklyGoal = 600;
    darkMode = false;

    localStorage.removeItem("mindoraSessions");
    localStorage.removeItem("mindoraMissions");
    localStorage.removeItem("mindoraMoods");
    localStorage.removeItem("mindoraBadges");
    localStorage.removeItem("mindoraTimer");
    localStorage.removeItem("mindoraTheme");

    localStorage.setItem(
        "mindoraWeeklyGoal",
        JSON.stringify(weeklyGoal)
    );

    get("focusSubject").value = "";
    get("customSubject").value = "";

    get("customSubject").classList.add("hidden");

    get("focusTask").value = "";
    get("focusDuration").value = "25";

    applyTheme();

    resetTimer();

    refreshWebsite();

    showToast("Mindora is fresh and ready for a new beginning! ✨");

    openPage("dashboard");
});


/* 16. START MINDORA */

function initializeMindora() {
    applyTheme();

    get("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });

    showDashboard();
    showMissions();
    showProgress();
    showAchievements();

    restoreTimer();

    openPage("dashboard");
}


initializeMindora();
