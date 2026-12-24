require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { getAllowedOrigins } = require('./config/cors');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/rooms');
const initSocket = require('./sockets');

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'coderoom-api',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);

const io = initSocket(httpServer);
app.set('io', io);

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET environment variable.');
    process.exit(1);
  }

  await connectDB();
  httpServer.listen(PORT, () => {
    console.log(`CodeRoom API running on port ${PORT}`);
  });
};

startServer();
