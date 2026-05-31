require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || __dirname;
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Hash admin password once at startup
const adminPasswordHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'changeme', 10);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback-secret-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    // Set secure: true if serving over HTTPS
  },
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function sanitizeFilename(filename) {
  // Keep only safe filesystem characters
  return path.basename(filename).replace(/[^a-zA-Z0-9._\-]/g, '_') || 'file';
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const sanitized = sanitizeFilename(file.originalname);
    const dest = path.join(UPLOADS_DIR, sanitized);
    cb(null, fs.existsSync(dest) ? `${Date.now()}_${sanitized}` : sanitized);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB
});

function requireAuth(req, res, next) {
  if (req.session.authenticated) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// ── Public routes ─────────────────────────────────────────────────────────────

app.get('/api/files', (req, res) => {
  try {
    res.json(db.getAllFiles());
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/download/:id', (req, res) => {
  try {
    const file = db.getFileById(parseInt(req.params.id, 10));
    if (!file) return res.status(404).send('File not found');

    // Prevent path traversal — stored_filename is our own value but be safe
    const storedName = path.basename(file.stored_filename);
    const filePath = path.join(UPLOADS_DIR, storedName);
    if (!fs.existsSync(filePath)) return res.status(404).send('File not found on disk');

    // RFC 5987-encoded filename so any character works in any browser
    const asciiFallback = file.original_filename.replace(/[^\x20-\x7e]/g, '_');
    const encodedName = encodeURIComponent(file.original_filename);

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
    );
    res.sendFile(filePath);
  } catch {
    res.status(500).send('Server error');
  }
});

// ── Auth routes ───────────────────────────────────────────────────────────────

app.get('/api/me', (req, res) => {
  res.json({ authenticated: !!req.session.authenticated });
});

app.post('/api/login', loginLimiter, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'Password required' });
    const valid = await bcrypt.compare(password, adminPasswordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });
    req.session.authenticated = true;
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

// ── Admin routes ──────────────────────────────────────────────────────────────

app.post('/api/upload', requireAuth, upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    const result = db.insertFile({
      original_filename: req.file.originalname,
      stored_filename: req.file.filename,
      file_size: req.file.size,
      mime_type: req.file.mimetype || 'application/octet-stream',
    });
    res.json({ success: true, id: result.lastInsertRowid });
  } catch {
    res.status(500).json({ error: 'Upload failed' });
  }
});

app.delete('/api/files/:id', requireAuth, (req, res) => {
  try {
    const file = db.getFileById(parseInt(req.params.id, 10));
    if (!file) return res.status(404).json({ error: 'File not found' });

    const filePath = path.join(UPLOADS_DIR, path.basename(file.stored_filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    db.deleteFile(file.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Delete failed' });
  }
});

// ── Admin page ────────────────────────────────────────────────────────────────

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.listen(PORT, () => {
  console.log(`Personal Storage running at http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
});
