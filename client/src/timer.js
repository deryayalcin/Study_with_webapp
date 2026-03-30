import { socketManager } from './socket.js';

class StudyTimer {
    constructor() {
        this.mode = 'work';
        this.duration = 25 * 60;
        this.remaining = 25 * 60;
        this.isRunning = false;
        this.intervalId = null;
        this.totalStudyTime = 0;
        this.sessionsCompleted = 0;
        this.studyStartTime = null;
        this.onUpdate = null;
        this.onComplete = null;
    }

    getDurationFromInput(mode) {
        const input = document.getElementById(`duration-${mode}`);
        if (input) {
            const val = parseInt(input.value) || 1;
            return Math.max(1, Math.min(mode === 'work' ? 120 : 60, val)) * 60;
        }
        const defaults = { work: 25 * 60, break: 5 * 60, longBreak: 15 * 60 };
        return defaults[mode] || 25 * 60;
    }

    setMode(mode, duration) {
        this.stop();
        this.mode = mode;
        this.duration = duration || this.getDurationFromInput(mode);
        this.remaining = this.duration;
        this.broadcastState();
        this.updateUI();
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;

        if (this.mode === 'work') {
            this.studyStartTime = Date.now();
        }

        this.intervalId = setInterval(() => {
            this.remaining--;

            if (this.mode === 'work' && this.studyStartTime) {
                this.totalStudyTime += 1;
                socketManager.sendStudyTimeUpdate(this.totalStudyTime);
            }

            if (this.remaining <= 0) {
                this.complete();
                return;
            }

            this.updateUI();
            this.broadcastState();
        }, 1000);

        this.broadcastState();
        this.updateUI();
    }

    stop() {
        this.isRunning = false;
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.studyStartTime = null;
        this.broadcastState();
        this.updateUI();
    }

    toggle() {
        if (this.isRunning) {
            this.stop();
        } else {
            this.start();
        }
    }

    reset() {
        this.stop();
        this.remaining = this.duration;
        this.broadcastState();
        this.updateUI();
    }

    complete() {
        this.stop();

        if (this.mode === 'work') {
            this.sessionsCompleted++;
        }

        this.playNotification();

        if (this.onComplete) this.onComplete(this.mode);

        // Auto-switch mode using user-configured durations
        if (this.mode === 'work') {
            const nextMode = this.sessionsCompleted % 4 === 0 ? 'longBreak' : 'break';
            this.setMode(nextMode, this.getDurationFromInput(nextMode));
            this.highlightModeBtn(nextMode);
        } else {
            this.setMode('work', this.getDurationFromInput('work'));
            this.highlightModeBtn('work');
        }
    }

    highlightModeBtn(mode) {
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
    }

    playNotification() {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + 0.8);
        } catch (e) {
            // Audio not available
        }
    }

    broadcastState() {
        socketManager.sendTimerUpdate({
            mode: this.mode,
            duration: this.duration,
            remaining: this.remaining,
            isRunning: this.isRunning
        });
    }

    updateUI() {
        const minutes = Math.floor(this.remaining / 60);
        const seconds = this.remaining % 60;
        const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

        const timerDisplay = document.getElementById('timer-display');
        const timerLabel = document.getElementById('timer-label');
        const timerProgress = document.getElementById('timer-progress');
        const startBtn = document.getElementById('timer-start-btn');
        const totalTimeEl = document.getElementById('total-study-time');
        const sessionsEl = document.getElementById('sessions-count');

        if (timerDisplay) timerDisplay.textContent = display;

        if (timerLabel) {
            if (this.isRunning) {
                const labels = { work: '🔥 Focus mode', break: '☕ Short break', longBreak: '🌿 Long break' };
                timerLabel.textContent = labels[this.mode] || 'Studying';
            } else {
                timerLabel.textContent = 'Ready to focus';
            }
        }

        if (timerProgress) {
            const circumference = 2 * Math.PI * 90;
            const progress = this.remaining / this.duration;
            const offset = circumference * (1 - progress);
            timerProgress.setAttribute('stroke-dasharray', `${circumference}`);
            timerProgress.setAttribute('stroke-dashoffset', `${offset}`);

            const colors = { work: '#a78bfa', break: '#34d399', longBreak: '#60a5fa' };
            timerProgress.style.stroke = colors[this.mode] || '#a78bfa';
        }

        if (startBtn) {
            startBtn.textContent = this.isRunning ? '⏸' : '▶';
            startBtn.classList.toggle('running', this.isRunning);
        }

        if (totalTimeEl) {
            const totalMin = Math.floor(this.totalStudyTime / 60);
            const totalHrs = Math.floor(totalMin / 60);
            totalTimeEl.textContent = totalHrs > 0
                ? `${totalHrs}h ${totalMin % 60}m`
                : `${totalMin}m`;
        }

        if (sessionsEl) {
            sessionsEl.textContent = this.sessionsCompleted;
        }
    }

    getState() {
        return {
            mode: this.mode,
            duration: this.duration,
            remaining: this.remaining,
            isRunning: this.isRunning
        };
    }
}

export const studyTimer = new StudyTimer();
