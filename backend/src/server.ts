import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import db from './db';

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

io.on('connection', (socket) => {
  console.log(`Device connected: ${socket.id}`);
});

app.post('/api/tickets/create', (req, res) => {
  const { category } = req.body;
  
  const row = db.prepare(`
    SELECT COUNT(*) as count FROM tickets 
    WHERE category = ? AND date(created_at) = date('now')
  `).get(category) as { count: number } | undefined;

  const count = row ? row.count : 0;
  const nextNumber = count + 1;
  const ticketNumber = `${category}-${String(nextNumber).padStart(3, '0')}`;

  const insertStmt = db.prepare(`
    INSERT INTO tickets (ticket_number, category) VALUES (?, ?)
  `);
  const result = insertStmt.run(ticketNumber, category) as { lastInsertRowid: number | bigint };

  const newTicket = {
    id: Number(result.lastInsertRowid),
    ticketNumber,
    category,
    status: 'waiting'
  };

  io.emit('QUEUE_UPDATED');
  return res.json(newTicket);
});

app.post('/api/tickets/call', (req, res) => {
  const { counterNumber, category } = req.body;

  const nextTicket = db.prepare(`
    SELECT * FROM tickets 
    WHERE category = ? AND status = 'waiting' 
    ORDER BY created_at ASC LIMIT 1
  `).get() as { id: number; ticket_number: string } | undefined;

  if (!nextTicket) {
    return res.status(404).json({ message: 'No citizens waiting.' });
  }

  db.prepare(`
    UPDATE tickets 
    SET status = 'called', counter = ?, called_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(counterNumber, nextTicket.id);

  const callPayload = {
    ticketNumber: nextTicket.ticket_number,
    counter: counterNumber
  };

  io.emit('TICKET_CALLED', callPayload);
  io.emit('QUEUE_UPDATED');

  return res.json(callPayload);
});

app.get('/api/tickets/active', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM tickets 
      WHERE date(created_at) = date('now') OR status IN ('waiting', 'called', 'serving')
    `).all() as any[];
    return res.json(rows);
  } catch (err: any) {
    console.error('Error fetching active tickets:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/tickets/start', (req, res) => {
  try {
    const { ticketNumber } = req.body;
    db.prepare(`
      UPDATE tickets 
      SET status = 'serving' 
      WHERE ticket_number = ?
    `).run(ticketNumber);
    
    io.emit('QUEUE_UPDATED');
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error starting ticket:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/tickets/complete', (req, res) => {
  try {
    const { ticketNumber } = req.body;
    db.prepare(`
      UPDATE tickets 
      SET status = 'completed' 
      WHERE ticket_number = ?
    `).run(ticketNumber);
    
    io.emit('QUEUE_UPDATED');
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error completing ticket:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/tickets/skip', (req, res) => {
  try {
    const { ticketNumber } = req.body;
    db.prepare(`
      UPDATE tickets 
      SET status = 'skipped' 
      WHERE ticket_number = ?
    `).run(ticketNumber);
    
    io.emit('QUEUE_UPDATED');
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error skipping ticket:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/metrics', (req, res) => {
  try {
    const totalTodayRow = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE date(created_at) = date('now')").get() as { c: number } | undefined;
    const waitingNowRow = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'waiting'").get() as { c: number } | undefined;
    
    return res.json({
      totalTicketsToday: totalTodayRow ? totalTodayRow.c : 0,
      currentlyWaiting: waitingNowRow ? waitingNowRow.c : 0
    });
  } catch (err: any) {
    console.error('Error fetching metrics:', err);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = 5000;
httpServer.listen(PORT, () => {
  console.log(`Backend running locally on port ${PORT}`);
});
