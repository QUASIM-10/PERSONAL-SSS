const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(process.env.DATA_DIR || __dirname, 'files.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original_filename TEXT NOT NULL,
    stored_filename TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    upload_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  )
`);

const stmts = {
  insert: db.prepare(`
    INSERT INTO files (original_filename, stored_filename, file_size, mime_type)
    VALUES (?, ?, ?, ?)
  `),
  getAll: db.prepare('SELECT * FROM files ORDER BY upload_date DESC'),
  getById: db.prepare('SELECT * FROM files WHERE id = ?'),
  delete: db.prepare('DELETE FROM files WHERE id = ?'),
};

module.exports = {
  insertFile: ({ original_filename, stored_filename, file_size, mime_type }) =>
    stmts.insert.run(original_filename, stored_filename, file_size, mime_type),
  getAllFiles: () => stmts.getAll.all(),
  getFileById: (id) => stmts.getById.get(id),
  deleteFile: (id) => stmts.delete.run(id),
};
