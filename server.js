const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.get('/api/ip', (req, res) => {
  const interfaces = os.networkInterfaces();
  let localIP = 'localhost';

  for (const iface of Object.values(interfaces)) {
    if (!iface) continue;
    for (const alias of iface) {
      if (alias.family === 'IPv4' && !alias.internal) {
        localIP = alias.address;
        break;
      }
    }
    if (localIP !== 'localhost') break;
  }

  res.json({ ip: localIP, port: PORT });
});

// Socket.io connection handling - syncs timer state across devices
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('timer-start', (data) => {
    socket.broadcast.emit('timer-start', data);
  });

  socket.on('timer-pause', (data) => {
    socket.broadcast.emit('timer-pause', data);
  });

  socket.on('timer-reset', () => {
    socket.broadcast.emit('timer-reset');
  });

  socket.on('activities-reorder', (activities) => {
    socket.broadcast.emit('activities-reorder', activities);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Timer app running at http://localhost:${PORT}`);

  // Print all LAN addresses for convenience
  const interfaces = os.networkInterfaces();
  for (const [name, iface] of Object.entries(interfaces)) {
    if (!iface) continue;
    for (const alias of iface) {
      if (alias.family === 'IPv4' && !alias.internal) {
        console.log(`  LAN access: http://${alias.address}:${PORT} (${name})`);
      }
    }
  }
});

module.exports = app;