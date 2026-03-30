import { socketManager } from './socket.js';

export function renderMembers(roomData) {
    const grid = document.getElementById('members-grid');
    const countEl = document.getElementById('member-count');

    if (!roomData || !roomData.members) {
        grid.innerHTML = '<p class="no-members">Waiting for members to join...</p>';
        return;
    }

    countEl.textContent = roomData.members.length;

    grid.innerHTML = roomData.members.map(member => {
        const isMe = member.id === socketManager.id;
        const statusClass = member.status || 'idle';
        const timerState = member.timerState || {};
        const remaining = timerState.remaining || 0;
        const duration = timerState.duration || 1500;
        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;
        const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        const progress = remaining / duration;
        const circumference = 2 * Math.PI * 36;
        const offset = circumference * (1 - progress);
        const totalMin = Math.floor((member.totalStudyTime || 0) / 60);
        const totalHrs = Math.floor(totalMin / 60);
        const timeDisplay = totalHrs > 0 ? `${totalHrs}h ${totalMin % 60}m` : `${totalMin}m`;

        const modeLabel = {
            work: '🔥 Focusing',
            break: '☕ Break',
            longBreak: '🌿 Long Break'
        };

        const tasksTotal = (member.tasks || []).length;
        const tasksDone = (member.tasks || []).filter(t => t.completed).length;

        const ringColor = {
            work: '#a78bfa',
            break: '#34d399',
            longBreak: '#60a5fa'
        };

        return `
      <div class="member-card ${isMe ? 'is-me' : ''} status-${statusClass}">
        <div class="member-header">
          <div class="member-avatar-wrapper">
            <span class="member-avatar">${member.avatar || '🎓'}</span>
            <span class="status-dot status-${statusClass}"></span>
          </div>
          <div class="member-info">
            <span class="member-name">${member.name || 'Anonymous'}${isMe ? ' (You)' : ''}</span>
            <span class="member-status-text">${timerState.isRunning ? modeLabel[timerState.mode] || 'Studying' : '💤 Idle'}</span>
          </div>
        </div>

        <div class="member-timer">
          <svg class="mini-timer-ring" viewBox="0 0 80 80">
            <circle class="mini-ring-bg" cx="40" cy="40" r="36" />
            <circle class="mini-ring-progress" cx="40" cy="40" r="36" 
              style="stroke-dasharray: ${circumference}; stroke-dashoffset: ${offset}; stroke: ${ringColor[timerState.mode] || '#a78bfa'}" />
          </svg>
          <span class="mini-timer-time">${timeStr}</span>
        </div>

        <div class="member-stats">
          <div class="member-stat">
            <span class="member-stat-value">${timeDisplay}</span>
            <span class="member-stat-label">studied</span>
          </div>
          <div class="member-stat">
            <span class="member-stat-value">${tasksDone}/${tasksTotal}</span>
            <span class="member-stat-label">tasks</span>
          </div>
        </div>

        ${tasksTotal > 0 ? `
          <div class="member-tasks-preview">
            ${(member.tasks || []).slice(0, 3).map(t => `
              <div class="mini-task ${t.completed ? 'done' : ''}">
                <span class="mini-task-check">${t.completed ? '✅' : '⬜'}</span>
                <span class="mini-task-text">${escapeHtml(t.text)}</span>
              </div>
            `).join('')}
            ${tasksTotal > 3 ? `<span class="more-tasks">+${tasksTotal - 3} more</span>` : ''}
          </div>
        ` : ''}
      </div>
    `;
    }).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

export function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
