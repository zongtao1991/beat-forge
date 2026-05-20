// 聊天功能
function setupChat(socket) {
  const input = document.getElementById('chatInput');
  const btn = document.getElementById('btnSend');

  function send() {
    const msg = input.value.trim();
    if (!msg) return;
    socket.emit('chat:send', { message: msg });
    input.value = '';
  }

  btn.addEventListener('click', send);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') send();
  });
}

function addChatMessage(nickname, message, timestamp) {
  const el = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-msg';
  const time = timestamp ? new Date(timestamp).toLocaleTimeString() : '';
  div.innerHTML = `<span class="sender">${nickname}</span> <span style="color:#666;font-size:10px">${time}</span><br>${escapeHtml(message)}`;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}

function addSystemMessage(text) {
  const el = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-msg';
  div.innerHTML = `<span class="system">${escapeHtml(text)}</span>`;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}

function renderChatHistory(messages) {
  for (const m of messages) {
    addChatMessage(m.nickname, m.message, m.created_at);
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
