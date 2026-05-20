const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'beatforge.db');

let db;

function getDb() {
  if (!db) {
    const fs = require('fs');
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initTables();
  }
  return db;
}

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      bpm INTEGER DEFAULT 120,
      swing REAL DEFAULT 0,
      master_volume REAL DEFAULT 0.8,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS patterns (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      name TEXT DEFAULT 'Pattern 1',
      steps INTEGER DEFAULT 16,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );

    CREATE TABLE IF NOT EXISTS cells (
      pattern_id TEXT NOT NULL,
      instrument TEXT NOT NULL,
      step INTEGER NOT NULL,
      active INTEGER DEFAULT 0,
      velocity REAL DEFAULT 0.8,
      PRIMARY KEY (pattern_id, instrument, step),
      FOREIGN KEY (pattern_id) REFERENCES patterns(id)
    );

    CREATE TABLE IF NOT EXISTS instruments (
      room_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      volume REAL DEFAULT 0.8,
      muted INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      PRIMARY KEY (room_id, name),
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );
  `);
}

module.exports = { getDb };
