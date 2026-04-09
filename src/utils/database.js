const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class TicketDatabase {
    constructor() {
        // Ensure the data directory exists
        const dataDir = path.join(__dirname, '../../data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
            console.log('📁 Created data directory');
        }
        
        const dbPath = path.join(dataDir, 'tickets.db');
        this.db = new sqlite3.Database(dbPath);
        console.log('📊 Database connected successfully');
        this.init();
    }

    init() {
        // Create tickets table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS tickets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                channel_id TEXT UNIQUE NOT NULL,
                user_id TEXT NOT NULL,
                ticket_type TEXT NOT NULL,
                claimed_by TEXT,
                claimed_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                closed_at DATETIME,
                status TEXT DEFAULT 'open',
                form_data TEXT
            )
        `);

        // Create staff points table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS staff_points (
                user_id TEXT PRIMARY KEY,
                points INTEGER DEFAULT 0,
                last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create transcripts table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS transcripts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ticket_id INTEGER,
                channel_id TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        console.log('✅ Database tables initialized');
    }

    createTicket(channelId, userId, ticketType, formData = null) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `INSERT INTO tickets (channel_id, user_id, ticket_type, form_data) VALUES (?, ?, ?, ?)`,
                [channelId, userId, ticketType, JSON.stringify(formData)],
                function(err) {
                    if (err) reject(err);
                    else resolve({ lastInsertRowid: this.lastID });
                }
            );
        });
    }

    claimTicket(channelId, staffId) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `UPDATE tickets SET claimed_by = ?, claimed_at = CURRENT_TIMESTAMP WHERE channel_id = ?`,
                [staffId, channelId],
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });
    }

    getTicketByChannel(channelId) {
        return new Promise((resolve, reject) => {
            this.db.get(
                `SELECT * FROM tickets WHERE channel_id = ?`,
                [channelId],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    closeTicket(channelId, problemSolved = false) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `UPDATE tickets SET status = 'closed', closed_at = CURRENT_TIMESTAMP WHERE channel_id = ?`,
                [channelId],
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });
    }

    addPoints(userId, points = 1) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `INSERT INTO staff_points (user_id, points) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET points = points + ?, last_updated = CURRENT_TIMESTAMP`,
                [userId, points, points],
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });
    }

    getStaffPoints(userId) {
        return new Promise((resolve, reject) => {
            this.db.get(
                `SELECT points FROM staff_points WHERE user_id = ?`,
                [userId],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row ? row.points : 0);
                }
            );
        });
    }

    getUserOpenTickets(userId) {
        return new Promise((resolve, reject) => {
            this.db.all(
                `SELECT * FROM tickets WHERE user_id = ? AND status = 'open'`,
                [userId],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    saveTranscriptMessage(ticketId, channelId, content) {
        return new Promise((resolve, reject) => {
            this.db.run(
                `INSERT INTO transcripts (ticket_id, channel_id, content) VALUES (?, ?, ?)`,
                [ticketId, channelId, content],
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
        });
    }

    getTicketTranscript(ticketId) {
        return new Promise((resolve, reject) => {
            this.db.all(
                `SELECT * FROM transcripts WHERE ticket_id = ? ORDER BY created_at ASC`,
                [ticketId],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }
}

module.exports = TicketDatabase;