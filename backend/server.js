require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB } = require('./db');

// Import routes
const authRoutes = require('./routes/auth');
const reportsRoutes = require('./routes/reports');
const responderRoutes = require('./routes/responders');
const aiRoutes = require('./routes/ai');
const analyticsRoutes = require('./routes/analytics');

const app = express();
const PORT = process.env.PORT || 5050;

// Middleware configuration (increase limit for image/audio base64 payloads)
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health Check API
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    dbType: require('./db').isUsingMongoDB() ? 'MongoDB' : 'Local Fallback JSON Store'
  });
});

// Register routes
app.use('/api/auth', authRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/responders', responderRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/analytics', analyticsRoutes);

// Error Handler Middleware
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err.stack);
  res.status(500).json({ message: 'Internal Server Error. Please contact support.' });
});

// Initialize connection and start listening
const startServer = async () => {
  // Connect to DB (will fallback gracefully if Mongo is not running)
  await connectDB();

  app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(` RapidRescue AI Backend Server running on port ${PORT}`);
    console.log(` Health check URL: http://localhost:${PORT}/health`);
    console.log(` Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log(`=======================================================`);
  });
};

startServer();
