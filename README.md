# BeatForge — 协作音乐节拍器

多人实时协作节拍创作工具。

## 快速启动

```bash
npm install
npm start
```

浏览器访问 `http://localhost:7927`

## 技术栈

- Node.js + Express
- Socket.IO（实时通信）
- better-sqlite3（持久化）
- Web Audio API（音色合成）

## 功能

- 🎵 6 种合成音色（Kick / Snare / Hi-Hat / Clap / Tom / Rim）
- 👥 多人实时协作，同房间同步播放
- 🎚️ BPM（40-300）+ Swing 调节
- ↩️ 画笔/橡皮擦/吸管工具
- 💬 房间内聊天
- 📊 多 Pattern 管理

## 目录结构

```
src/
  app.js        — Express + Socket.IO 入口
  db.js         — SQLite 初始化
  rooms.js      — 房间与 Pattern 数据操作
  routes.js     — REST API
  socket.js     — Socket.IO 事件处理
public/
  index.html    — 首页（房间列表）
  sequencer.html — 节拍器页面
  css/style.css — 样式
  js/audio.js   — Web Audio 音色合成
  js/sequencer.js — 网格渲染 + 播放逻辑
  js/client.js  — Socket.IO 客户端
  js/chat.js    — 聊天功能
```

## 端口

默认 7927，如需修改在 `src/app.js` 中更改 `PORT` 变量。
