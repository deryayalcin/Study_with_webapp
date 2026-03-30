import { io } from 'socket.io-client';

class SocketManager {
    constructor() {
        this.socket = null;
        this.listeners = new Map();
    }

    connect() {
        this.socket = io(window.location.hostname === 'localhost'
            ? 'http://localhost:3000'
            : window.location.origin);

        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.emit('connected');
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.emit('disconnected');
        });

        this.socket.on('room-update', (data) => {
            this.emit('room-update', data);
        });

        this.socket.on('member-joined', (data) => {
            this.emit('member-joined', data);
        });

        this.socket.on('member-left', (data) => {
            this.emit('member-left', data);
        });
    }

    createRoom(userName, avatar) {
        return new Promise((resolve) => {
            this.socket.emit('create-room', { userName, avatar }, resolve);
        });
    }

    joinRoom(roomCode, userName, avatar) {
        return new Promise((resolve) => {
            this.socket.emit('join-room', { roomCode, userName, avatar }, resolve);
        });
    }

    sendTimerUpdate(timerState) {
        this.socket.emit('timer-update', timerState);
    }

    sendStudyTimeUpdate(totalStudyTime) {
        this.socket.emit('study-time-update', totalStudyTime);
    }

    sendTaskUpdate(tasks) {
        this.socket.emit('task-update', tasks);
    }

    leaveRoom() {
        this.socket.emit('leave-room');
    }

    getRoom() {
        return new Promise((resolve) => {
            this.socket.emit('get-room', resolve);
        });
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            const cbs = this.listeners.get(event);
            const idx = cbs.indexOf(callback);
            if (idx > -1) cbs.splice(idx, 1);
        }
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(cb => cb(data));
        }
    }

    get id() {
        return this.socket ? this.socket.id : null;
    }
}

export const socketManager = new SocketManager();
