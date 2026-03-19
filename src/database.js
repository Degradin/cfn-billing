const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'vpn_costs.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

const initializeDatabase = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS servers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          monthly_cost REAL NOT NULL,
          currency TEXT NOT NULL,
          purchase_date DATE,
          payment_day INTEGER DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) reject(err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS payments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          server_id INTEGER NOT NULL,
          amount REAL NOT NULL,
          currency TEXT NOT NULL,
          date DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) reject(err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS exchange_rates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          from_currency TEXT NOT NULL,
          to_currency TEXT NOT NULL,
          rate REAL NOT NULL,
          source TEXT DEFAULT 'api',
          date DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(from_currency, to_currency, source)
        )
      `, (err) => {
        if (err) reject(err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS price_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          server_id INTEGER NOT NULL,
          old_cost REAL NOT NULL,
          new_cost REAL NOT NULL,
          currency TEXT NOT NULL,
          change_date DATE DEFAULT CURRENT_DATE,
          change_type TEXT CHECK(change_type IN ('increase', 'decrease')),
          FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) reject(err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS settings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          report_day INTEGER DEFAULT 1,
          last_report_date DATETIME
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          db.get('SELECT COUNT(*) as count FROM settings', (err, row) => {
            if (err) {
              reject(err);
            } else if (row.count === 0) {
              db.run('INSERT INTO settings (report_day) VALUES (1)', (err) => {
                if (err) reject(err);
                else resolve();
              });
            } else {
              resolve();
            }
          });
        }
      });
    });
  });
};

module.exports = {
  db,
  initializeDatabase
};
