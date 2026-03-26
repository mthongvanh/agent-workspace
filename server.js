import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import low from 'lowdb';
import FileSync from 'lowdb/adapters/FileSync.js';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const port = 3005;

const adapter = new FileSync('db.json');
const db = low(adapter);

// Initial database setup
db.defaults({ tasks: [], agents: [], worktrees: [] }).write();

app.use(cors());
app.use(bodyParser.json());

let clients = [];

// API Endpoints
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = { id: clientId, res };
  clients.push(newClient);

  req.on('close', () => {
    clients = clients.filter(c => c.id !== clientId);
  });
});

const broadcast = (data) => {
  clients.forEach(c => c.res.write(`data: ${JSON.stringify(data)}\n\n`));
};

app.get('/api/data', (req, res) => {
  res.json(db.value());
});

app.post('/api/tasks', (req, res) => {
  const newTask = {
    status: 'backlog',
    ...req.body,
    id: uuidv4(),
    createdAt: new Date().toISOString(),
    statusChangedAt: new Date().toISOString()
  };
  db.get('tasks').push(newTask).write();
  broadcast({ type: 'update' });
  res.status(201).json(newTask);
});

app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const currentTask = db.get('tasks').find({ id }).value();
  const updateData = { ...req.body };
  
  // If status is being changed, update the timestamp
  if (updateData.status && updateData.status !== currentTask.status) {
    updateData.statusChangedAt = new Date().toISOString();
  }
  
  db.get('tasks')
    .find({ id })
    .assign(updateData)
    .write();
    
  broadcast({ type: 'update' });
  res.json(db.get('tasks').find({ id }).value());
});

app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  db.get('tasks').remove({ id }).write();
  broadcast({ type: 'update' });
  res.status(204).send();
});

app.listen(port, () => {
  console.log(`NoSQL Backend running at http://localhost:${port}`);
});
