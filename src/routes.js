const express = require('express');
const router = express.Router();
const rooms = require('./rooms');

// 房间列表
router.get('/rooms', (req, res) => {
  const allRooms = rooms.getAllRooms();
  res.json(allRooms);
});

// 创建房间
router.post('/rooms', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: '房间名不能为空' });
  }
  const result = rooms.createRoom(name.trim());
  res.json(result);
});

// 房间详情
router.get('/rooms/:id', (req, res) => {
  const room = rooms.getRoom(req.params.id);
  if (!room) return res.status(404).json({ error: '房间不存在' });
  const patterns = rooms.getRoomPatterns(req.params.id);
  const instruments = rooms.getRoomInstruments(req.params.id);
  res.json({ room, patterns, instruments });
});

// Pattern 详情（含 cells）
router.get('/patterns/:id', (req, res) => {
  const cells = rooms.getPatternCells(req.params.id);
  res.json(cells);
});

// 聊天历史
router.get('/rooms/:id/chat', (req, res) => {
  const messages = rooms.getChatHistory(req.params.id);
  res.json(messages);
});

module.exports = router;
