const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { getDb } = require('./db');
const { setupSocket } = require('./socket');
const roomsRouter = require('./routes');

const PORT = 7927;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingTimeout: 30000,
  pingInterval: 10000
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/api', roomsRouter);

// 初始化数据库
getDb();

// Socket.IO
setupSocket(io);

server.listen(PORT, () => {
  console.log(`BeatForge running on http://localhost:${PORT}`);
});
