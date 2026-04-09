const Database = require('better-sqlite3');
const path = require('path');

class TicketDatabase {
    constructor() {
        this.db = new Database(path.join(__dirname, '../../data/tickets.db'));
        this.init();
    }

    init() {
        // Create tickets table
        this.db.exec(`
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
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS staff_points (
                user_id TEXT PRIMARY KEY,
                points INTEGER DEFAULT 0,
                last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create transcripts table
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS transcripts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ticket_id INTEGER,
                channel_id TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
    }

    createTicket(channelId, userId, ticketType, formData = null) {
        const stmt = this.db.prepare(`
            INSERT INTO tickets (channel_id, user_id, ticket_type, form_data)
            VALUES (?, ?, ?, ?)
        `);
        return stmt.run(channelId, userId, ticketType, JSON.stringify(formData));
    }

    claimTicket(channelId, staffId) {
        const stmt = this.db.prepare(`
            UPDATE tickets 
            SET claimed_by = ?, claimed_at = CURRENT_TIMESTAMP 
            WHERE channel_id = ?
        `);
        return stmt.run(staffId, channelId);
    }

    getTicketByChannel(channelId) {
        const stmt = this.db.prepare(`
            SELECT * FROM tickets WHERE channel_id = ?
        `);
        return stmt.get(channelId);
    }

    closeTicket(channelId, problemSolved = false) {
        const stmt = this.db.prepare(`
            UPDATE tickets 
            SET status = 'closed', closed_at = CURRENT_TIMESTAMP 
            WHERE channel_id = ?
        `);
        return stmt.run(channelId);
    }

    addPoints(userId, points = 1) {
        const stmt = this.db.prepare(`
            INSERT INTO staff_points (user_id, points) 
            VALUES (?, ?)
            ON CONFLICT(user_id) DO UPDATE SET 
            points = points + ?,
            last_updated = CURRENT_TIMESTAMP
        `);
        return stmt.run(userId, points, points);
    }

    getStaffPoints(userId) {
        const stmt = this.db.prepare(`
            SELECT points FROM staff_points WHERE user_id = ?
        `);
        const result = stmt.get(userId);
        return result ? result.points : 0;
    }

    getUserOpenTickets(userId) {
        const stmt = this.db.prepare(`
            SELECT * FROM tickets 
            WHERE user_id = ? AND status = 'open'
        `);
        return stmt.all(userId);
    }

    saveTranscriptMessage(ticketId, channelId, content) {
        const stmt = this.db.prepare(`
            INSERT INTO transcripts (ticket_id, channel_id, content)
            VALUES (?, ?, ?)
        `);
        return stmt.run(ticketId, channelId, content);
    }

    getTicketTranscript(ticketId) {
        const stmt = this.db.prepare(`
            SELECT * FROM transcripts WHERE ticket_id = ? ORDER BY created_at ASC
        `);
        return stmt.all(ticketId);
    }
}

module.exports = TicketDatabase;