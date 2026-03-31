import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, 'todo.db');

let database;

// Wrapper that mimics better-sqlite3 API so routes don't need big changes
class DbWrapper {
  constructor(sqliteDb) {
    this._db = sqliteDb;
  }

  _save() {
    const data = this._db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  }

  exec(sql) {
    this._db.run(sql);
    this._save();
  }

  prepare(sql) {
    return {
      get: (...params) => {
        const stmt = this._db.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
          const row = stmt.getAsObject();
          stmt.free();
          return row;
        }
        stmt.free();
        return undefined;
      },
      all: (...params) => {
        const rows = [];
        const stmt = this._db.prepare(sql);
        stmt.bind(params);
        while (stmt.step()) {
          rows.push(stmt.getAsObject());
        }
        stmt.free();
        return rows;
      },
      run: (...params) => {
        const stmt = this._db.prepare(sql);
        stmt.bind(params);
        stmt.step();
        stmt.free();

        const idResult = this._db.exec("SELECT last_insert_rowid()");
        const lastInsertRowid = idResult.length > 0 ? idResult[0].values[0][0] : 0;
        const changes = this._db.getRowsModified();

        this._save();
        return { lastInsertRowid, changes };
      },
    };
  }
}

export async function initDb() {
  const SQL = await initSqlJs();

  let sqliteDb;
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    sqliteDb = new SQL.Database(buffer);
  } else {
    sqliteDb = new SQL.Database();
  }

  database = new DbWrapper(sqliteDb);

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  return database;
}

export function getDb() {
  if (!database) throw new Error('Database not initialized. Call initDb() first.');
  return database;
}
