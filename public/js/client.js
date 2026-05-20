// Socket.IO 客户端 — 连接、事件处理
let socket;
let sequencer;
let currentPatternId;

function initApp(roomId, nickname) {
  sequencer = new Sequencer();
  socket = io();

  // 连接后加入房间
  socket.on('connect', () => {
    socket.emit('room:join', { roomId, nickname });
  });

  // 接收房间状态
  socket.on('room:state', (data) => {
    currentPatternId = data.activePattern ? data.activePattern.id : null;
    sequencer.init(data);
    renderPatternList(data.patterns);
    document.getElementById('roomName').textContent = data.room.name;
    updateUserCount(data.users);
    renderUserList(data.users);
    if (data.chatHistory) {
      renderChatHistory(data.chatHistory);
    }
  });

  // 音格变化
  socket.on('cell:changed', ({ patternId, instrument, step, active, velocity }) => {
    if (patternId === currentPatternId) {
      sequencer.applyCellChange(instrument, step, active, velocity);
    }
  });

  // BPM 变化
  socket.on('bpm:changed', ({ bpm }) => {
    sequencer.setBpm(bpm);
  });

  // Swing 变化
  socket.on('swing:changed', ({ swing }) => {
    sequencer.setSwing(swing);
  });

  // 播放
  socket.on('playback:started', ({ startTime, bpm, swing }) => {
    sequencer.setBpm(bpm);
    sequencer.setSwing(swing);
    sequencer.startPlayback(startTime);
  });

  socket.on('playback:stopped', () => {
    sequencer.stopPlayback();
  });

  // 用户
  socket.on('user:joined', ({ nickname, userCount, users }) => {
    updateUserCount(null, userCount);
    renderUserList(users);
    addSystemMessage(`${nickname} 加入了房间`);
  });

  socket.on('user:left', ({ nickname, userCount, users }) => {
    updateUserCount(null, userCount);
    renderUserList(users);
    addSystemMessage(`${nickname} 离开了房间`);
  });

  // Pattern
  socket.on('pattern:created', ({ pattern }) => {
    addPatternToList(pattern);
  });

  socket.on('pattern:activated', ({ patternId, cells }) => {
    currentPatternId = patternId;
    sequencer.steps = 16; // 默认
    sequencer.loadCells(cells);
    highlightActivePattern(patternId);
  });

  // 聊天
  socket.on('chat:message', ({ nickname, message, timestamp }) => {
    addChatMessage(nickname, message, timestamp);
  });

  // ===== UI 事件绑定 =====

  // 播放/停止
  document.getElementById('btnPlay').addEventListener('click', () => {
    window.audioEngine.init();
    socket.emit('playback:start');
  });
  document.getElementById('btnStop').addEventListener('click', () => {
    socket.emit('playback:stop');
  });

  // BPM
  const bpmSlider = document.getElementById('bpmSlider');
  bpmSlider.addEventListener('input', () => {
    const bpm = parseInt(bpmSlider.value);
    document.getElementById('bpmValue').textContent = bpm;
  });
  bpmSlider.addEventListener('change', () => {
    socket.emit('bpm:set', { bpm: parseInt(bpmSlider.value) });
  });

  // Swing
  const swingSlider = document.getElementById('swingSlider');
  swingSlider.addEventListener('input', () => {
    document.getElementById('swingValue').textContent = swingSlider.value + '%';
  });
  swingSlider.addEventListener('change', () => {
    socket.emit('swing:set', { swing: parseInt(swingSlider.value) / 100 });
  });

  // Cell toggle callback
  sequencer.onCellToggle = (instrument, step, active, velocity) => {
    if (!currentPatternId) return;
    socket.emit('cell:toggle', {
      patternId: currentPatternId,
      instrument, step, active, velocity
    });
  };

  // 新建 Pattern
  document.getElementById('btnAddPattern').addEventListener('click', () => {
    const name = prompt('Pattern 名称：');
    if (name) socket.emit('pattern:create', { name, steps: 16 });
  });

  // 聊天
  setupChat(socket);

  // 离开
  window.addEventListener('beforeunload', () => {
    socket.emit('room:leave');
  });
}

// ===== Pattern 列表 =====
function renderPatternList(patterns) {
  const el = document.getElementById('patternList');
  el.innerHTML = '';
  for (const p of patterns) {
    const item = document.createElement('div');
    item.className = 'pattern-item' + (p.id === currentPatternId ? ' active' : '');
    item.textContent = p.name;
    item.dataset.id = p.id;
    item.addEventListener('click', () => {
      socket.emit('pattern:activate', { patternId: p.id });
    });
    el.appendChild(item);
  }
}

function addPatternToList(pattern) {
  const el = document.getElementById('patternList');
  const item = document.createElement('div');
  item.className = 'pattern-item';
  item.textContent = pattern.name;
  item.dataset.id = pattern.id;
  item.addEventListener('click', () => {
    socket.emit('pattern:activate', { patternId: pattern.id });
  });
  el.appendChild(item);
}

function highlightActivePattern(patternId) {
  document.querySelectorAll('.pattern-item').forEach(el => {
    el.classList.toggle('active', el.dataset.id === patternId);
  });
}

// ===== 用户列表 =====
function updateUserCount(users, count) {
  const n = count || (users ? users.length : 0);
  document.getElementById('userCount').textContent = n + ' 人在线';
}

function renderUserList(users) {
  const el = document.getElementById('userList');
  el.innerHTML = users.map(u =>
    `<div class="user-item"><span class="dot"></span>${u.nickname}${u.isHost ? ' (房主)' : ''}</div>`
  ).join('');
}
