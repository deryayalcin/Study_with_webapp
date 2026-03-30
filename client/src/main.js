import './style.css';
import { socketManager } from './socket.js';
import { studyTimer } from './timer.js';
import { taskManager } from './tasks.js';
import { renderMembers, showToast } from './room.js';

// State
let currentUser = { name: '', avatar: '🎓' };
let currentRoomCode = null;

// DOM elements
const lobbyScreen = document.getElementById('lobby-screen');
const roomScreen = document.getElementById('room-screen');
const userNameInput = document.getElementById('user-name-input');
const roomCodeInput = document.getElementById('room-code-input');
const createRoomBtn = document.getElementById('create-room-btn');
const joinRoomBtn = document.getElementById('join-room-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');
const copyCodeBtn = document.getElementById('copy-code-btn');
const roomCodeValue = document.getElementById('room-code-value');
const lobbyError = document.getElementById('lobby-error');
const timerStartBtn = document.getElementById('timer-start-btn');
const timerResetBtn = document.getElementById('timer-reset-btn');
const taskInput = document.getElementById('task-input');
const addTaskBtn = document.getElementById('add-task-btn');

// Connect socket
socketManager.connect();

// === LOBBY ===

// Avatar selection
document.getElementById('avatar-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.avatar-btn');
    if (!btn) return;
    document.querySelectorAll('.avatar-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    currentUser.avatar = btn.dataset.avatar;
});

// Auto-uppercase room code
roomCodeInput.addEventListener('input', () => {
    roomCodeInput.value = roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

function showError(msg) {
    lobbyError.textContent = msg;
    lobbyError.classList.remove('hidden');
    setTimeout(() => lobbyError.classList.add('hidden'), 4000);
}

function validateName() {
    const name = userNameInput.value.trim();
    if (!name) {
        showError('Please enter your name first!');
        userNameInput.focus();
        return null;
    }
    return name;
}

createRoomBtn.addEventListener('click', async () => {
    const name = validateName();
    if (!name) return;
    currentUser.name = name;

    createRoomBtn.disabled = true;
    createRoomBtn.textContent = 'Creating...';

    const result = await socketManager.createRoom(name, currentUser.avatar);

    if (result.success) {
        currentRoomCode = result.roomCode;
        enterRoom(result.roomCode);
    } else {
        showError(result.error || 'Failed to create room');
    }

    createRoomBtn.disabled = false;
    createRoomBtn.innerHTML = '<span class="btn-icon">✨</span> Create Room';
});

joinRoomBtn.addEventListener('click', async () => {
    const name = validateName();
    if (!name) return;

    const code = roomCodeInput.value.trim();
    if (!code || code.length < 4) {
        showError('Please enter a valid room code');
        roomCodeInput.focus();
        return;
    }

    currentUser.name = name;
    joinRoomBtn.disabled = true;
    joinRoomBtn.textContent = 'Joining...';

    const result = await socketManager.joinRoom(code, name, currentUser.avatar);

    if (result.success) {
        currentRoomCode = result.roomCode;
        enterRoom(result.roomCode);
    } else {
        showError(result.error || 'Failed to join room');
    }

    joinRoomBtn.disabled = false;
    joinRoomBtn.textContent = 'Join';
});

// Enter key support
roomCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinRoomBtn.click();
});

userNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        if (roomCodeInput.value.trim()) {
            joinRoomBtn.click();
        } else {
            createRoomBtn.click();
        }
    }
});

// === ROOM ===

function enterRoom(code) {
    lobbyScreen.classList.remove('active');
    roomScreen.classList.add('active');
    roomCodeValue.textContent = code;

    // Initialize timer UI
    studyTimer.updateUI();
    taskManager.render();

    // Request initial room state
    setTimeout(async () => {
        const roomData = await socketManager.getRoom();
        if (roomData) renderMembers(roomData);
    }, 200);
}

// Copy room code
copyCodeBtn.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(currentRoomCode);
        showToast('Room code copied! 📋', 'success');
        copyCodeBtn.textContent = '✅';
        setTimeout(() => copyCodeBtn.textContent = '📋', 1500);
    } catch {
        showToast(`Room code: ${currentRoomCode}`, 'info');
    }
});

// Leave room
leaveRoomBtn.addEventListener('click', () => {
    socketManager.leaveRoom();
    studyTimer.reset();
    studyTimer.stop();
    taskManager.tasks = [];
    taskManager.render();
    currentRoomCode = null;

    roomScreen.classList.remove('active');
    lobbyScreen.classList.add('active');
});

// Timer controls
timerStartBtn.addEventListener('click', () => studyTimer.toggle());
timerResetBtn.addEventListener('click', () => studyTimer.reset());

// Mode button clicks (switch mode, read duration from input)
document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        if (e.target.classList.contains('duration-input')) return;
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.mode;
        studyTimer.setMode(mode, studyTimer.getDurationFromInput(mode));
    });
});

// Duration input changes (update timer if this mode is active)
document.querySelectorAll('.duration-input').forEach(input => {
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('change', () => {
        const modeBtn = input.closest('.mode-btn');
        if (modeBtn && modeBtn.classList.contains('active') && !studyTimer.isRunning) {
            const mode = modeBtn.dataset.mode;
            studyTimer.setMode(mode, studyTimer.getDurationFromInput(mode));
        }
    });
});

// Task controls
addTaskBtn.addEventListener('click', () => {
    taskManager.addTask(taskInput.value);
    taskInput.value = '';
    taskInput.focus();
});

taskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        taskManager.addTask(taskInput.value);
        taskInput.value = '';
    }
});

// === SOCKET EVENTS ===

socketManager.on('room-update', (data) => {
    renderMembers(data);
});

socketManager.on('member-joined', (data) => {
    showToast(`${data.avatar || '🎓'} ${data.name} joined the room!`, 'success');
});

socketManager.on('member-left', (data) => {
    showToast(`${data.name} left the room`, 'info');
});

socketManager.on('disconnected', () => {
    showToast('Connection lost. Reconnecting...', 'warning');
});

socketManager.on('connected', () => {
    if (currentRoomCode) {
        showToast('Reconnected! ✨', 'success');
    }
});

// Timer completion handler
studyTimer.onComplete = (mode) => {
    if (mode === 'work') {
        showToast('🎉 Study session complete! Time for a break.', 'success');
    } else {
        showToast('⏰ Break over! Ready to study?', 'info');
    }
};

// Initialize
taskManager.render();
