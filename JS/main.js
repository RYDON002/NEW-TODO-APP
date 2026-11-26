// Selectors
const toDoInput = document.querySelector(".todo-input");
const toDoHour = document.querySelector(".todo-hour");
const toDoMinute = document.querySelector(".todo-minute");
const toDoAmPm = document.querySelector(".todo-ampm");
const timePickerGroup = document.querySelector(".time-picker-group");
const toDoBtn = document.querySelector(".todo-btn");
const toDoList = document.querySelector(".todo-list");
const standardTheme = document.querySelector(".standard-theme");
const lightTheme = document.querySelector(".light-theme");
const darkerTheme = document.querySelector(".darker-theme");

const alarmBanner = document.getElementById("alarm-banner");
const alarmTaskTitle = document.getElementById("alarm-task-title");
const alarmTaskTime = document.getElementById("alarm-task-time");
const stopAlarmBtn = document.getElementById("stop-alarm-btn");
const soundToggleBtn = document.getElementById("sound-toggle-btn");
const alarmAudio = document.getElementById("alarm-audio");

let audioCtx = null;
let synthInterval = null;
let isAlarmRinging = false;
const triggeredAlarms = new Set();

// Populate 00-59 minute dropdown options
function populateMinutes() {
  if (!toDoMinute) return;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Min";
  toDoMinute.appendChild(placeholder);

  for (let m = 0; m < 60; m++) {
    const mm = String(m).padStart(2, "0");
    const opt = document.createElement("option");
    opt.value = mm;
    opt.textContent = mm;
    toDoMinute.appendChild(opt);
  }
}

populateMinutes();

// Event Listeners
toDoBtn.addEventListener("click", addToDo);
toDoList.addEventListener("click", deletecheck);
document.addEventListener("DOMContentLoaded", getTodos);
standardTheme.addEventListener("click", () => changeTheme("standard"));
lightTheme.addEventListener("click", () => changeTheme("light"));
darkerTheme.addEventListener("click", () => changeTheme("darker"));
stopAlarmBtn.addEventListener("click", stopAlarm);

soundToggleBtn.addEventListener("click", () => {
  unlockAudio();
  playMelodyNoteSequence();
  soundToggleBtn.innerHTML = '<i class="fas fa-volume-up"></i> Sound Active';
});

function unlockAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

document.addEventListener("click", unlockAudio, { once: true });

// Check if one theme has been set previously and apply it (or std theme if not found)
let savedTheme = localStorage.getItem("savedTheme");
savedTheme === null
  ? changeTheme("standard")
  : changeTheme(localStorage.getItem("savedTheme"));

// Convert 12h (hour "1"-"12", minute "00"-"59", ampm "AM"|"PM") to 24h "HH:MM"
function to24HourHHMM(hourStr, minuteStr, ampm) {
  if (!hourStr || !minuteStr) return "";
  let hour = parseInt(hourStr, 10);
  if (ampm === "AM") {
    if (hour === 12) hour = 0;
  } else {
    if (hour !== 12) hour += 12;
  }
  return `${String(hour).padStart(2, "0")}:${minuteStr}`;
}

// Format 24h "HH:MM" to clean 12h display ("8:05 PM")
function formatTime12h(timeValue) {
  if (!timeValue) return "";
  const [hourStr, minuteStr] = timeValue.split(":");
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minuteStr} ${ampm}`;
}

// Get current 24h "HH:MM" string
function getCurrentHHMM() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

// Pleasant 4-note melody chime (works offline and online)
function playMelodyNoteSequence() {
  unlockAudio();
  if (!audioCtx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
  notes.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const startTime = audioCtx.currentTime + idx * 0.22;
    const duration = 0.35;

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.22, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  });
}

function startAlarm(todo) {
  isAlarmRinging = true;
  alarmTaskTitle.textContent = `DayCue Alarm: ${todo.text}`;
  alarmTaskTime.textContent = `Scheduled for ${formatTime12h(todo.time)}`;
  alarmBanner.classList.remove("hidden");

  document.querySelectorAll(".todo").forEach((card) => {
    if (card.dataset.text === todo.text && card.dataset.time === todo.time) {
      card.classList.add("alarm-ringing");
    }
  });

  if (alarmAudio) {
    alarmAudio.currentTime = 0;
    alarmAudio.play().catch(() => {});
  }

  playMelodyNoteSequence();
  clearInterval(synthInterval);
  synthInterval = setInterval(() => {
    if (isAlarmRinging) {
      playMelodyNoteSequence();
    }
  }, 2200);
}

function stopAlarm() {
  isAlarmRinging = false;
  alarmBanner.classList.add("hidden");
  clearInterval(synthInterval);
  synthInterval = null;

  if (alarmAudio) {
    alarmAudio.pause();
    alarmAudio.currentTime = 0;
  }

  document.querySelectorAll(".todo.alarm-ringing").forEach((card) => {
    card.classList.remove("alarm-ringing");
  });
}

// Check every second if any uncompleted task matches current HH:MM
setInterval(() => {
  const nowHHMM = getCurrentHHMM();
  const todayKey = new Date().toDateString();
  const todos = localStorage.getItem("todos") === null
    ? []
    : JSON.parse(localStorage.getItem("todos"));

  todos.forEach((todo) => {
    if (!todo.completed && todo.time && todo.time === nowHHMM) {
      const alarmKey = `${todayKey}|${todo.text}|${todo.time}`;
      if (!triggeredAlarms.has(alarmKey)) {
        triggeredAlarms.add(alarmKey);
        startAlarm(todo);
      }
    }
  });
}, 1000);

// Functions
function addToDo(event) {
  event.preventDefault();
  unlockAudio();
  const todoText = toDoInput.value.trim();

  if (todoText === "") {
    alert("You must write something!");
    return;
  }

  const hasHour = toDoHour.value !== "";
  const hasMinute = toDoMinute.value !== "";
  const selectedTime = hasHour && hasMinute
    ? to24HourHHMM(toDoHour.value, toDoMinute.value, toDoAmPm.value)
    : "";

  const todoObject = {
    text: todoText,
    time: selectedTime,
    completed: false
  };

  savelocal(todoObject);
  renderToDo(todoObject);
  toDoInput.value = "";
  toDoHour.value = "";
  toDoMinute.value = "";
  toDoAmPm.value = "AM";
}

function savelocal(todoObj) {
  const todos = localStorage.getItem("todos") === null
    ? []
    : JSON.parse(localStorage.getItem("todos"));
  todos.push(todoObj);
  localStorage.setItem("todos", JSON.stringify(todos));
}

function getTodos() {
  const todos = localStorage.getItem("todos") === null
    ? []
    : JSON.parse(localStorage.getItem("todos"));
  todos.forEach((todo) => {
    renderToDo(todo);
  });
}

function renderToDo(todo) {
  const toDoDiv = document.createElement("div");
  toDoDiv.classList.add("todo", `${savedTheme}-todo`);
  toDoDiv.dataset.text = todo.text;
  toDoDiv.dataset.time = todo.time || "";

  const newToDo = document.createElement("li");
  newToDo.classList.add("todo-item");

  const textSpan = document.createElement("span");
  textSpan.innerText = todo.text;
  newToDo.appendChild(textSpan);

  if (todo.time) {
    const timeBadge = document.createElement("span");
    timeBadge.classList.add("todo-time-badge");
    timeBadge.innerHTML = `<i class="far fa-clock"></i> ${formatTime12h(todo.time)}`;
    newToDo.appendChild(timeBadge);
  }

  toDoDiv.appendChild(newToDo);

  const checked = document.createElement("button");
  checked.innerHTML = '<i class="fas fa-check"></i>';
  checked.classList.add("check-btn");
  checked.title = "Mark task completed";
  toDoDiv.appendChild(checked);

  const deleted = document.createElement("button");
  deleted.innerHTML = '<i class="fas fa-trash"></i>';
  deleted.classList.add("delete-btn");
  deleted.title = "Delete task";
  toDoDiv.appendChild(deleted);

  if (todo.completed) {
    toDoDiv.classList.add("completed");
  }
  toDoList.appendChild(toDoDiv);
}

function updateLocalTodos(todoItem) {
  const todos = localStorage.getItem("todos") === null
    ? []
    : JSON.parse(localStorage.getItem("todos"));
  const todoIndex = todos.findIndex(
    (item) =>
      item.text === todoItem.dataset.text &&
      (item.time || "") === (todoItem.dataset.time || "")
  );
  if (todoIndex !== -1) {
    todos[todoIndex].completed = todoItem.classList.contains("completed");
    localStorage.setItem("todos", JSON.stringify(todos));
  }
}

function deletecheck(event) {
  const item = event.target;
  if (item.classList.contains("delete-btn")) {
    const todoItem = item.parentElement;
    if (todoItem.classList.contains("alarm-ringing")) {
      stopAlarm();
    }
    todoItem.classList.add("fall");
    removeLocalTodos(todoItem);
    todoItem.addEventListener("transitionend", function () {
      todoItem.remove();
    });
  }
  if (item.classList.contains("check-btn")) {
    const todoItem = item.parentElement;
    if (todoItem.classList.contains("alarm-ringing")) {
      stopAlarm();
    }
    todoItem.classList.toggle("completed");
    updateLocalTodos(todoItem);
  }
}

function removeLocalTodos(todo) {
  const todos = localStorage.getItem("todos") === null
    ? []
    : JSON.parse(localStorage.getItem("todos"));
  const todoIndex = todos.findIndex(
    (item) =>
      item.text === todo.dataset.text &&
      (item.time || "") === (todo.dataset.time || "")
  );
  if (todoIndex !== -1) {
    todos.splice(todoIndex, 1);
    localStorage.setItem("todos", JSON.stringify(todos));
  }
}

function changeTheme(color) {
  localStorage.setItem("savedTheme", color);
  savedTheme = localStorage.getItem("savedTheme");
  document.body.className = color;

  color === "darker"
    ? document.getElementById("title").classList.add("darker-title")
    : document.getElementById("title").classList.remove("darker-title");

  document.querySelector(".todo-input").className = `todo-input ${color}-input`;
  if (timePickerGroup) {
    timePickerGroup.className = `time-picker-group ${color}-input`;
  }

  document.querySelectorAll(".todo").forEach((todo) => {
    Array.from(todo.classList).some((item) => item === "completed")
      ? (todo.className = `todo ${color}-todo completed`)
      : (todo.className = `todo ${color}-todo`);
  });

  const submitBtn = document.querySelector(".todo-btn");
  if (submitBtn) {
    submitBtn.className = `todo-btn ${color}-button`;
  }
}