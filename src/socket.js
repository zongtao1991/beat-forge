const rooms = require('./rooms');

// 房间在线用户管理
const onlineUsers = new Map(); // roomId → Map(socketId → { nickname, isHost })

function setupSocket(io) {
  io.on('connection', (socket) => {
    let currentRoom = null;
    let currentNickname = null;

    // 加入房间
    socket.on('room:join', ({ roomId, nickname }) => {
      // 验证房间存在
      const room = rooms.getRoom(roomId);
      if (!room) {
        socket.emit('error', { message: '房间不存在' });
        return;
      }

      // 离开旧房间
      if (currentRoom) {
        leaveRoom(socket, currentRoom);
      }

      currentRoom = roomId;
      currentNickname = nickname;
      socket.join(roomId);

      // 记录用户
      if (!onlineUsers.has(roomId)) {
        onlineUsers.set(roomId, new Map());
      }
      const roomUsers = onlineUsers.get(roomId);
      const isHost = roomUsers.size === 0;
      roomUsers.set(socket.id, { nickname, isHost });

      // 发送房间完整状态
      const patterns = rooms.getRoomPatterns(roomId);
      const instruments = rooms.getRoomInstruments(roomId);
      const activePattern = patterns.find(p => p.is_active) || patterns[0];
      const cells = activePattern ? rooms.getPatternCells(activePattern.id) : [];
      const chatHistory = rooms.getChatHistory(roomId);

      socket.emit('room:state', {
        room,
        patterns,
        instruments,
        activePattern,
        cells,
        users: Array.from(roomUsers.values()),
        chatHistory
      });

      // 通知其他人
      socket.to(roomId).emit('user:joined', {
        nickname,
        userCount: roomUsers.size,
        users: Array.from(roomUsers.values())
      });
    });

    // 离开房间
    socket.on('room:leave', () => {
      if (currentRoom) {
        leaveRoom(socket, currentRoom);
        currentRoom = null;
        currentNickname = null;
      }
    });

    // 切换音格
    socket.on('cell:toggle', ({ patternId, instrument, step, active, velocity }) => {
      if (!currentRoom) return;
      rooms.toggleCell(patternId, instrument, step, active, velocity);
      // 广播给所有人包括发送者，确保状态一致
      io.to(currentRoom).emit('cell:changed', {
        patternId, instrument, step, active, velocity,
        nickname: currentNickname
      });
    });

    // 设置 BPM
    socket.on('bpm:set', ({ bpm }) => {
      if (!currentRoom) return;
      const clamped = Math.max(40, Math.min(300, Math.round(bpm)));
      rooms.updateRoomBpm(currentRoom, clamped);
      // 广播给所有人包括发送者
      io.to(currentRoom).emit('bpm:changed', { bpm: clamped });
    });

    // 设置 Swing
    socket.on('swing:set', ({ swing }) => {
      if (!currentRoom) return;
      const clamped = Math.max(0, Math.min(1, swing));
      rooms.updateRoomSwing(currentRoom, clamped);
      io.to(currentRoom).emit('swing:changed', { swing: clamped });
    });

    // 播放控制 — 服务端计算统一的开始时间
    socket.on('playback:start', () => {
      if (!currentRoom) return;
      const room = rooms.getRoom(currentRoom);
      // 延迟 200ms 开始，给所有客户端准备时间
      const startTime = Date.now() + 200;
      io.to(currentRoom).emit('playback:started', {
        startTime,
        bpm: room.bpm,
        swing: room.swing
      });
    });

    socket.on('playback:stop', () => {
      if (!currentRoom) return;
      io.to(currentRoom).emit('playback:stopped', {});
    });

    // 光标位置（显示谁在操作哪一行）
    socket.on('cursor:move', ({ instrument, step }) => {
      if (!currentRoom) return;
      socket.to(currentRoom).emit('cursor:update', {
        nickname: currentNickname,
        instrument,
        step
      });
    });

    // 聊天
    socket.on('chat:send', ({ message }) => {
      if (!currentRoom || !message.trim()) return;
      rooms.saveChat(currentRoom, currentNickname, message.trim());
      io.to(currentRoom).emit('chat:message', {
        nickname: currentNickname,
        message: message.trim(),
        timestamp: new Date().toISOString()
      });
    });

    // 新建 Pattern
    socket.on('pattern:create', ({ name, steps }) => {
      if (!currentRoom) return;
      const patternId = rooms.addPattern(currentRoom, name || 'New Pattern', steps || 16);
      const newPattern = { id: patternId, room_id: currentRoom, name: name || 'New Pattern', steps: steps || 16, is_active: 0 };
      // 广播给所有人
      io.to(currentRoom).emit('pattern:created', { pattern: newPattern });
    });

    // 切换活跃 Pattern
    socket.on('pattern:activate', ({ patternId }) => {
      if (!currentRoom) return;
      const cells = rooms.getPatternCells(patternId);
      io.to(currentRoom).emit('pattern:activated', { patternId, cells });
    });

    // 断线
    socket.on('disconnect', () => {
      if (currentRoom) {
        leaveRoom(socket, currentRoom);
      }
    });
  });
}

function leaveRoom(socket, roomId) {
  const roomUsers = onlineUsers.get(roomId);
  if (roomUsers) {
    const user = roomUsers.get(socket.id);
    roomUsers.delete(socket.id);
    if (roomUsers.size === 0) {
      onlineUsers.delete(roomId);
    } else {
      socket.to(roomId).emit('user:left', {
        nickname: user ? user.nickname : 'Unknown',
        userCount: roomUsers.size,
        users: Array.from(roomUsers.values())
      });
    }
  }
  socket.leave(roomId);
}

module.exports = { setupSocket };
