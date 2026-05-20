const { getDb } = require('./db');
const { nanoid } = require('nanoid');

const DEFAULT_INSTRUMENTS = [
  { name: 'Kick', type: 'kick', sort: 0 },
  { name: 'Snare', type: 'snare', sort: 1 },
  { name: 'Hi-Hat', type: 'hihat', sort: 2 },
  { name: 'Clap', type: 'clap', sort: 3 },
  { name: 'Tom', type: 'tom', sort: 4 },
  { name: 'Rim', type: 'rim', sort: 5 },
];

function createRoom(name) {
  const db = getDb();
  const roomId = nanoid(8);
  const patternId = nanoid(8);

  const insertRoom = db.prepare(
    'INSERT INTO rooms (id, name) VALUES (?, ?)'
  );
  const insertPattern = db.prepare(
    'INSERT INTO patterns (id, room_id, name, steps) VALUES (?, ?, ?, ?)'
  );
  const insertCell = db.prepare(
    'INSERT INTO cells (pattern_id, instrument, step, active) VALUES (?, ?, ?, 0)'
  );
  const insertInstrument = db.prepare(
    'INSERT INTO instruments (room_id, name, type, sort_order) VALUES (?, ?, ?, ?)'
  );

  const transaction = db.transaction(() => {
    insertRoom.run(roomId, name);
    insertPattern.run(patternId, roomId, 'Pattern 1', 16);

    for (const inst of DEFAULT_INSTRUMENTS) {
      insertInstrument.run(roomId, inst.name, inst.type, inst.sort);
      for (let step = 0; step < 16; step++) {
        insertCell.run(patternId, inst.name, step);
      }
    }
  });

  transaction();
  return { roomId, patternId };
}

function getRoom(roomId) {
  const db = getDb();
  return db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
}

function getAllRooms() {
  const db = getDb();
  return db.prepare('SELECT * FROM rooms ORDER BY created_at DESC').all();
}

function getRoomPatterns(roomId) {
  const db = getDb();
  return db.prepare('SELECT * FROM patterns WHERE room_id = ? ORDER BY created_at').all(roomId);
}

function getPatternCells(patternId) {
  const db = getDb();
  return db.prepare('SELECT * FROM cells WHERE pattern_id = ?').all(patternId);
}

function getRoomInstruments(roomId) {
  const db = getDb();
  return db.prepare('SELECT * FROM instruments WHERE room_id = ? ORDER BY sort_order').all(roomId);
}

function toggleCell(patternId, instrument, step, active, velocity) {
  const db = getDb();
  db.prepare(
    'UPDATE cells SET active = ?, velocity = ? WHERE pattern_id = ? AND instrument = ? AND step = ?'
  ).run(active ? 1 : 0, velocity || 0.8, patternId, instrument, step);
}

function updateRoomBpm(roomId, bpm) {
  const db = getDb();
  db.prepare('UPDATE rooms SET bpm = ? WHERE id = ?').run(bpm, roomId);
}

function updateRoomSwing(roomId, swing) {
  const db = getDb();
  db.prepare('UPDATE rooms SET swing = ? WHERE id = ?').run(swing, roomId);
}

function addPattern(roomId, name, steps) {
  const db = getDb();
  const patternId = nanoid(8);
  const insertPattern = db.prepare(
    'INSERT INTO patterns (id, room_id, name, steps) VALUES (?, ?, ?, ?)'
  );
  const insertCell = db.prepare(
    'INSERT INTO cells (pattern_id, instrument, step, active) VALUES (?, ?, ?, 0)'
  );
  const instruments = getRoomInstruments(roomId);

  const transaction = db.transaction(() => {
    insertPattern.run(patternId, roomId, name, steps);
    for (const inst of instruments) {
      for (let step = 0; step < steps; step++) {
        insertCell.run(patternId, inst.name, step);
      }
    }
  });

  transaction();
  return patternId;
}

function saveChat(roomId, nickname, message) {
  const db = getDb();
  db.prepare(
    'INSERT INTO chat_messages (room_id, nickname, message) VALUES (?, ?, ?)'
  ).run(roomId, nickname, message);
}

function getChatHistory(roomId, limit = 50) {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM (SELECT * FROM chat_messages WHERE room_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id'
  ).all(roomId, limit);
}

module.exports = {
  createRoom, getRoom, getAllRooms,
  getRoomPatterns, getPatternCells, getRoomInstruments,
  toggleCell, updateRoomBpm, updateRoomSwing,
  addPattern, saveChat, getChatHistory
};
