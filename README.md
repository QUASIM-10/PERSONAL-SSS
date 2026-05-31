# Personal File Storage

A self-hosted personal file storage web app. Upload files via a password-protected admin panel and share/download them from any device via a public URL.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Edit `.env` (created automatically if missing) or create it manually:

```env
ADMIN_PASSWORD=your-secure-password-here
SESSION_SECRET=replace-with-a-long-random-string
PORT=3000
```

> **Important:** Change `ADMIN_PASSWORD` before running on a network-accessible machine.

### 3. Run the server

```bash
node server.js
```

The app will be available at `http://localhost:3000`.

## Usage

| URL | Description |
|-----|-------------|
| `http://localhost:3000/` | Public file listing — no login required |
| `http://localhost:3000/admin` | Admin panel — upload & delete files |

### Admin Panel

1. Navigate to `/admin`
2. Enter your `ADMIN_PASSWORD`
3. Drag & drop files onto the upload zone, or tap/click to browse
4. Uploaded files appear in the list with delete buttons

### Public Page

- Lists all uploaded files with filename, size, and upload date
- Each file has a **Download** button that forces a file download on any device/OS

## Features

- All file types supported (no MIME restrictions)
- Files up to 500 MB
- Upload progress indicator
- Works on iOS Safari, Android Chrome, Kali Linux, Windows
- Files persist across server restarts (SQLite + local disk)
- Rate-limited login (5 attempts per 15 minutes)
- Session expires when browser is closed

## Project Structure

```
personal-storage/
├── server.js        # Express app + all routes
├── database.js      # SQLite setup and queries
├── .env             # ADMIN_PASSWORD and SESSION_SECRET (gitignored)
├── .gitignore
├── package.json
├── README.md
├── uploads/         # Stored files (gitignored)
└── public/
    ├── index.html   # Public file listing page
    ├── admin.html   # Admin login + upload panel
    └── style.css    # Shared styles
```

## Configuration

All configuration is via `.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `ADMIN_PASSWORD` | `changeme` | Admin panel password |
| `SESSION_SECRET` | *(fallback)* | Secret for signing session cookies |
| `PORT` | `3000` | Port the server listens on |
