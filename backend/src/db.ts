import { DatabaseSync } from 'node:sqlite';
import path from 'path';

// Create a new database in the backend directory
const dbPath = path.join(__dirname, '../qms.db');
const db = new DatabaseSync(dbPath);

// Initialize schema automatically
db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_number TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    called_at DATETIME,
    counter INTEGER
  );
`);

export default db;
