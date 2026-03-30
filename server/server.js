const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.static(path.join(__dirname, '../client/dist')));

// In-memory rooms store
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getRoomData(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return null;
  return {
    code: room.code,
    members: Array.from(room.members.values()).map(m => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      status: m.status,
      timerState: m.timerState,
      tasks: m.tasks,
      totalStudyTime: m.totalStudyTime,
      joinedAt: m.joinedAt
    }))
  };
}

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);
  let currentRoom = null;

  socket.on('create-room', ({ userName, avatar }, callback) => {
    let code;
    do {
      code = generateRoomCode();
    } while (rooms.has(code));

    const member = {
      id: socket.id,
      name: userName,
      avatar: avatar || '🎓',
      status: 'idle',
      timerState: {
        mode: 'work',
        duration: 25 * 60,
        remaining: 25 * 60,
        isRunning: false
      },
      tasks: [],
      totalStudyTime: 0,
      joinedAt: Date.now()
    };

    rooms.set(code, {
      code,
      members: new Map([[socket.id, member]]),
      createdAt: Date.now()
    });

    currentRoom = code;
    socket.join(code);
    callback({ success: true, roomCode: code, member });
    console.log(`Room ${code} created by ${userName}`);
  });

  socket.on('join-room', ({ roomCode, userName, avatar }, callback) => {
    const code = roomCode.toUpperCase();
    const room = rooms.get(code);

    if (!room) {
      callback({ success: false, error: 'Room not found. Check the code and try again.' });
      return;
    }

    if (room.members.size >= 10) {
      callback({ success: false, error: 'Room is full (max 10 members).' });
      return;
    }

    const member = {
      id: socket.id,
      name: userName,
      avatar: avatar || '🎓',
      status: 'idle',
      timerState: {
        mode: 'work',
        duration: 25 * 60,
        remaining: 25 * 60,
        isRunning: false
      },
      tasks: [],
      totalStudyTime: 0,
      joinedAt: Date.now()
    };

    room.members.set(socket.id, member);
    currentRoom = code;
    socket.join(code);

    callback({ success: true, roomCode: code, member });

    // Notify all room members
    io.to(code).emit('room-update', getRoomData(code));
    socket.to(code).emit('member-joined', { name: userName, avatar: member.avatar });
    console.log(`${userName} joined room ${code}`);
  });

  socket.on('timer-update', (timerState) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    const member = room.members.get(socket.id);
    if (!member) return;

    member.timerState = timerState;

    // Update status based on timer
    if (timerState.isRunning && timerState.mode === 'work') {
      member.status = 'studying';
    } else if (timerState.isRunning && (timerState.mode === 'break' || timerState.mode === 'longBreak')) {
      member.status = 'break';
    } else {
      member.status = 'idle';
    }

    io.to(currentRoom).emit('room-update', getRoomData(currentRoom));
  });

  socket.on('study-time-update', (totalStudyTime) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    const member = room.members.get(socket.id);
    if (!member) return;

    member.totalStudyTime = totalStudyTime;
    io.to(currentRoom).emit('room-update', getRoomData(currentRoom));
  });

  socket.on('task-update', (tasks) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    const member = room.members.get(socket.id);
    if (!member) return;

    member.tasks = tasks;
    io.to(currentRoom).emit('room-update', getRoomData(currentRoom));
  });

  socket.on('get-room', (callback) => {
    if (!currentRoom) {
      callback(null);
      return;
    }
    callback(getRoomData(currentRoom));
  });

  socket.on('leave-room', () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;

    const member = room.members.get(socket.id);
    const memberName = member ? member.name : 'Unknown';

    room.members.delete(socket.id);
    socket.leave(currentRoom);

    if (room.members.size === 0) {
      rooms.delete(currentRoom);
      console.log(`Room ${currentRoom} deleted (empty)`);
    } else {
      io.to(currentRoom).emit('room-update', getRoomData(currentRoom));
      socket.to(currentRoom).emit('member-left', { name: memberName });
    }

    currentRoom = null;
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;

    const member = room.members.get(socket.id);
    const memberName = member ? member.name : 'Unknown';

    room.members.delete(socket.id);

    if (room.members.size === 0) {
      rooms.delete(currentRoom);
      console.log(`Room ${currentRoom} deleted (empty)`);
    } else {
      io.to(currentRoom).emit('room-update', getRoomData(currentRoom));
      io.to(currentRoom).emit('member-left', { name: memberName });
    }
  });
});

// Fallback to serve the SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🎓 Study With Me server running on http://localhost:${PORT}`);
});
