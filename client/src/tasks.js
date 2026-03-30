import { socketManager } from './socket.js';

class TaskManager {
    constructor() {
        this.tasks = [];
        this.onUpdate = null;
    }

    addTask(text) {
        if (!text.trim()) return;
        const task = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 4),
            text: text.trim(),
            completed: false,
            createdAt: Date.now()
        };
        this.tasks.push(task);
        this.sync();
        this.render();
    }

    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.sync();
            this.render();
        }
    }

    removeTask(id) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.sync();
        this.render();
    }

    sync() {
        socketManager.sendTaskUpdate(this.tasks);
        this.updateTaskStats();
    }

    updateTaskStats() {
        const done = this.tasks.filter(t => t.completed).length;
        const total = this.tasks.length;

        const countBadge = document.getElementById('task-count-badge');
        const tasksDone = document.getElementById('tasks-done-count');

        if (countBadge) countBadge.textContent = total;
        if (tasksDone) tasksDone.textContent = `${done}/${total}`;
    }

    render() {
        const list = document.getElementById('task-list');
        if (!list) return;

        if (this.tasks.length === 0) {
            list.innerHTML = '<li class="task-empty">No tasks yet. Add one above! 📝</li>';
            this.updateTaskStats();
            return;
        }

        list.innerHTML = this.tasks.map(task => `
      <li class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
        <button class="task-check" onclick="window.__toggleTask('${task.id}')">
          ${task.completed ? '✅' : '⬜'}
        </button>
        <span class="task-text">${this.escapeHtml(task.text)}</span>
        <button class="task-remove" onclick="window.__removeTask('${task.id}')">✕</button>
      </li>
    `).join('');

        this.updateTaskStats();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

export const taskManager = new TaskManager();

// Expose to global for onclick handlers
window.__toggleTask = (id) => taskManager.toggleTask(id);
window.__removeTask = (id) => taskManager.removeTask(id);
