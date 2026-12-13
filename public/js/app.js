/* ==========================================
   Timer App - Main Application Logic
   Professional Design System Integration
   ========================================== */

// Color palette for activities (matches CSS categorical palette)
const ACTIVITY_COLORS = [
  '#257de0', // Blue
  '#f47230', // Orange
  '#00b894', // Aqua
  '#f2a600', // Yellow
  '#ee7fac', // Magenta
  '#008a17', // Green
  '#6a4ce2', // Violet
  '#ec4647'  // Red
];

// State
let state = {
  activities: [],
  currentActivityIndex: null,
  remainingTime: 0,
  isRunning: false,
  timerId: null,
  totalDuration: 0,
  socket: null,
  localIP: 'localhost'
};

// DOM Elements
const activitiesList = document.getElementById('activitiesList');
const addActivityBtn = document.querySelector('.add-activity-btn');
const timerDisplay = document.getElementById('timerDisplay');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const timerInfo = document.getElementById('timerInfo');
const progressFill = document.getElementById('progressFill');
const serverStatusEl = document.getElementById('server-status');

// Initialize
initApp();

// Initialize App
async function initApp() {
  // Get local IP
  try {
    const response = await fetch('/api/ip');
    const data = await response.json();
    state.localIP = data.ip || 'localhost';
    updateServerStatus(true);
  } catch (error) {
    console.log('IP fetch failed, using localhost');
    state.localIP = 'localhost';
    updateServerStatus(false);
  }

  // Load activities from LocalStorage
  loadActivities();

  // Check notification permission
  if ('Notification' in window) {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.log('Notifications not permitted');
    }
  }

  // Render initial activities
  renderActivities();

  // Start timer display update loop if running
  if (state.isRunning) {
    updateTimerDisplay();
  }

  // Initialize WebSocket for multi-device sync
  setTimeout(initWebSocket, 1000);
}

// Update server status
function updateServerStatus(isConnected) {
  if (serverStatusEl) {
    if (isConnected) {
      serverStatusEl.textContent = `Connected • ${state.localIP}:3000`;
      serverStatusEl.classList.add('connected');
    } else {
      serverStatusEl.textContent = 'Connecting...';
      serverStatusEl.classList.remove('connected');
    }
  }
}

// Activities Management
function addActivity() {
  const name = prompt('Enter activity name:', 'Study Session');
  if (!name || !name.trim()) return;

  const durationInput = prompt('Enter duration in minutes:', '60');
  const duration = parseInt(durationInput);
  const durationMinutes = (isNaN(duration) || duration <= 0) ? 60 : duration;

  const colorIndex = state.activities.length % ACTIVITY_COLORS.length;
  const activity = {
    id: Date.now(),
    name: name.trim(),
    duration: durationMinutes,
    color: ACTIVITY_COLORS[colorIndex],
    createdAt: new Date().toISOString(),
    progress: 0
  };

  state.activities.unshift(activity);
  saveActivities();
  renderActivities();
  updateActivityProgress(activity.id, 0);
}

function removeActivity(activityId) {
  state.activities = state.activities.filter(a => a.id !== activityId);
  saveActivities();
  renderActivities();
  if (state.currentActivityIndex === activityId) {
    resetTimer();
  }
}

function updateActivityProgress(activityId, progress) {
  const activity = state.activities.find(a => a.id === activityId);
  if (activity) {
    activity.progress = progress;
    saveActivities();
    renderActivities();
  }
}

// Drag and drop
let draggedActivity = null;

function allowDrop(ev) {
  ev.preventDefault();
  ev.dataTransfer.dropEffect = 'move';
}

function dragStart(ev, activityId) {
  draggedActivity = activityId;
  ev.dataTransfer.effectAllowed = 'move';
  setTimeout(() => {
    const card = document.getElementById(activityId);
    if (card) card.classList.add('dragging');
  }, 0);
}

function dragEnd(ev) {
  draggedActivity = null;
  document.querySelectorAll('.activity-card').forEach(card => {
    card.classList.remove('dragging');
  });
}

function dropHandler(ev) {
  ev.preventDefault();
  const targetCard = ev.target.closest('.activity-card');
  if (targetCard && draggedActivity) {
    const targetId = parseInt(targetCard.id);
    if (draggedActivity !== targetId) {
      swapActivities(draggedActivity, targetId);
    }
  }
  draggedActivity = null;
}

function swapActivities(id1, id2) {
  const idx1 = state.activities.findIndex(a => a.id === id1);
  const idx2 = state.activities.findIndex(a => a.id === id2);

  if (idx1 !== -1 && idx2 !== -1) {
    [state.activities[idx1], state.activities[idx2]] = [state.activities[idx2], state.activities[idx1]];
    saveActivities();
    renderActivities();
  }
}

// Render Activities
function renderActivities() {
  if (!activitiesList) return;

  activitiesList.innerHTML = '';

  state.activities.forEach((activity, index) => {
    const card = document.createElement('div');
    card.className = 'activity-card';
    card.id = activity.id;
    card.draggable = true;
    card.style.setProperty('--card-color', activity.color);

    card.innerHTML = `
      <div class="activity-header">
        <div class="activity-name">
          <svg class="drag-handle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/>
            <circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/>
            <circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>
          </svg>
          <span>${escapeHtml(activity.name)}</span>
        </div>
        <div class="activity-actions">
          <span class="activity-duration">${activity.duration} min</span>
          <button type="button" class="btn-icon-edit" data-action="edit" aria-label="Edit ${escapeHtml(activity.name)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button type="button" class="btn-icon-delete" data-action="delete" aria-label="Delete ${escapeHtml(activity.name)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="activity-progress" role="progressbar" aria-valuenow="${Math.round(activity.progress)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(activity.name)} progress">
        <div class="activity-progress-fill" style="width: ${activity.progress}%"></div>
      </div>
    `;

    // Event listeners
    card.addEventListener('dragstart', (ev) => dragStart(ev, activity.id));
    card.addEventListener('dragend', dragEnd);
    card.addEventListener('dragover', allowDrop);
    card.addEventListener('drop', dropHandler);

    // Edit / delete buttons
    card.querySelector('[data-action="edit"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      editActivity(activity.id);
    });
    card.querySelector('[data-action="delete"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      removeActivity(activity.id);
    });

    activitiesList.appendChild(card);
  });
}

// Edit activity
function editActivity(activityId) {
  const activity = state.activities.find(a => a.id === activityId);
  if (!activity) return;

  const newName = prompt('Edit activity name:', activity.name);
  if (newName === null || !newName.trim()) return;

  const newDuration = parseInt(prompt('Edit duration in minutes:', activity.duration));
  const durationMinutes = (isNaN(newDuration) || newDuration <= 0) ? activity.duration : newDuration;

  activity.name = newName.trim();
  activity.duration = durationMinutes;

  saveActivities();
  renderActivities();
}

// Save Activities to LocalStorage
function saveActivities() {
  localStorage.setItem('timerActivities', JSON.stringify(state.activities));
}

// Load Activities from LocalStorage
function loadActivities() {
  const saved = localStorage.getItem('timerActivities');
  if (saved) {
    try {
      state.activities = JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse saved activities:', e);
      state.activities = [];
    }
  }

  // Default activity if none
  if (state.activities.length === 0) {
    state.activities = [{
      id: Date.now(),
      name: 'Study Session',
      duration: 60,
      color: ACTIVITY_COLORS[0],
      createdAt: new Date().toISOString(),
      progress: 0
    }];
    saveActivities();
  }
}

// Timer Logic
function startTimer() {
  if (state.activities.length === 0) {
    alert('Add at least one activity first!');
    return;
  }

  if (state.currentActivityIndex === null) {
    state.currentActivityIndex = 0;
  }

  const currentActivity = state.activities[state.currentActivityIndex];
  state.remainingTime = currentActivity.duration * 60;
  state.totalDuration = currentActivity.duration * 60;
  state.isRunning = true;

  // Update UI
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  timerDisplay.style.display = 'block';
  timerInfo.classList.add('visible');

  // Start timer loop
  if (state.timerId) clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    updateTimer();
  }, 1000);

  // Notify via socket
  if (state.socket && state.socket.connected) {
    state.socket.emit('timer-start', {
      activityName: currentActivity.name,
      duration: currentActivity.duration
    });
  }

  // Request notification permission if not already granted
  if ('Notification' in window && Notification.permission !== 'granted') {
    Notification.requestPermission();
  }

  updateTimerDisplay();
}

function pauseTimer() {
  state.isRunning = false;
  clearInterval(state.timerId);
  state.timerId = null;

  startBtn.disabled = false;
  pauseBtn.disabled = true;

  // Notify via socket
  if (state.socket && state.socket.connected) {
    state.socket.emit('timer-pause', {
      activityName: state.activities[state.currentActivityIndex]?.name
    });
  }
}

function resetTimer() {
  state.isRunning = false;
  clearInterval(state.timerId);
  state.timerId = null;

  state.currentActivityIndex = null;
  state.remainingTime = 0;
  state.totalDuration = 0;

  startBtn.disabled = false;
  pauseBtn.disabled = true;
  timerDisplay.style.display = 'none';
  timerInfo.classList.remove('visible');

  // Notify via socket
  if (state.socket && state.socket.connected) {
    state.socket.emit('timer-reset');
  }

  updateTimerDisplay();
}

function updateTimer() {
  state.remainingTime--;

  if (state.remainingTime <= 0) {
    completeTimer();
    return;
  }

  updateTimerDisplay();
}

function updateTimerDisplay() {
  const minutes = Math.floor(state.remainingTime / 60);
  const seconds = state.remainingTime % 60;

  if (timerDisplay) {
    timerDisplay.innerHTML = `
      <span class="timer-digits" id="minutes">${minutes.toString().padStart(2, '0')}</span>
      <span class="separator">:</span>
      <span class="timer-digits" id="seconds">${seconds.toString().padStart(2, '0')}</span>
    `;
  }

  // Update progress
  if (state.totalDuration > 0) {
    const progress = ((state.totalDuration - state.remainingTime) / state.totalDuration) * 100;
    if (progressFill) {
      progressFill.style.width = `${progress}%`;
    }
  }

  // Update current activity progress
  if (state.currentActivityIndex !== null) {
    const currentActivity = state.activities[state.currentActivityIndex];
    if (currentActivity) {
      const progress = ((currentActivity.duration * 60 - state.remainingTime) / (currentActivity.duration * 60)) * 100;
      updateActivityProgress(currentActivity.id, Math.min(100, Math.max(0, progress)));
    }
  }
}

function completeTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
  state.isRunning = false;

  // Play sound
  playNotificationSound();

  // Show notification
  if ('Notification' in window && Notification.permission === 'granted') {
    const currentActivity = state.activities[state.currentActivityIndex];
    new Notification('Study Timer Complete!', {
      body: `Time's up for: ${currentActivity?.name || 'Activity'}`,
      icon: '/favicon.ico'
    });
  }

  // Auto-start next activity
  state.currentActivityIndex++;

  if (state.currentActivityIndex < state.activities.length) {
    // Auto-start next activity after 2 seconds
    setTimeout(() => {
      startTimer();
    }, 2000);
  } else {
    // All activities complete
    resetTimer();
    alert('All activities complete! 🎉');

    // Notify via socket
    if (state.socket && state.socket.connected) {
      state.socket.emit('timer-reset');
    }
  }

  startBtn.disabled = false;
  pauseBtn.disabled = true;

  // Notify via socket
  if (state.socket && state.socket.connected) {
    state.socket.emit('timer-end', {
      activityName: state.activities[state.currentActivityIndex]?.name || 'Complete'
    });
  }
}

function playNotificationSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  let audioContext;
  try {
    audioContext = new AudioContext();
  } catch (e) {
    return;
  }

  // Resume if suspended (needed for user interaction)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  // Play a pleasant chime sequence
  const notes = [880, 1108.73, 1318.51]; // A5, C#6, E6
  notes.forEach((freq, i) => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = freq;

    const startTime = audioContext.currentTime + i * 0.12;
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(0.25, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + 0.4);
  });
}

// Utility: Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  // Ignore if typing in input
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (e.key === ' ') {
    e.preventDefault();
    if (state.isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  }
  if (e.key === 'r' || e.key === 'R') {
    resetTimer();
  }
});

// WebSocket (Socket.io) for multi-device sync
function initWebSocket() {
  if (typeof io === 'undefined') {
    console.log('Socket.io not loaded, running in offline mode');
    return;
  }

  try {
    state.socket = io(); // connects to same host:port as page

    state.socket.on('connect', () => {
      console.log('Socket.io connected');
      updateServerStatus(true);
    });

    state.socket.on('timer-start', (data) => {
      if (!state.isRunning) startTimer();
    });

    state.socket.on('timer-pause', () => {
      if (state.isRunning) pauseTimer();
    });

    state.socket.on('timer-reset', () => {
      resetTimer();
    });

    state.socket.on('activities-reorder', (activities) => {
      state.activities = activities;
      saveActivities();
      renderActivities();
    });

    state.socket.on('disconnect', () => {
      console.log('Socket.io disconnected');
      updateServerStatus(false);
    });
  } catch (error) {
    console.log('Socket.io failed, running in offline mode');
  }
}

// Event Listeners
startBtn?.addEventListener('click', startTimer);
pauseBtn?.addEventListener('click', pauseTimer);
resetBtn?.addEventListener('click', resetTimer);
addActivityBtn?.addEventListener('click', addActivity);

// Handle page unload
window.addEventListener('beforeunload', () => {
  if (state.timerId) clearInterval(state.timerId);
  if (state.socket) state.socket.close();
});