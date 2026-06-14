const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// GET /summary (Admin-only stats dashboard)
router.get('/summary', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const EmergencyReport = getModel('EmergencyReport');
    const User = getModel('User');
    const ResponderNetwork = getModel('ResponderNetwork');

    const totalIncidents = await EmergencyReport.countDocuments();
    const pendingIncidents = await EmergencyReport.countDocuments({ status: 'Pending' });
    const verifyingIncidents = await EmergencyReport.countDocuments({ status: 'Verifying' });
    const dispatchingIncidents = await EmergencyReport.countDocuments({ status: 'Dispatching' });
    const resolvedIncidents = await EmergencyReport.countDocuments({ status: 'Resolved' });
    
    // Count false alerts based on summary contents
    const db = require('../db').localDb.read();
    const reportsList = db.reports || [];
    const falseAlarms = reportsList.filter(r => r.aiSummary && r.aiSummary.includes('FALSE ALARM')).length;
    
    const falseAlarmRate = totalIncidents > 0 ? Math.round((falseAlarms / totalIncidents) * 100) : 0;
    
    const totalUsers = await User.countDocuments({ role: 'citizen' });
    const activeResponders = await ResponderNetwork.countDocuments({ isAvailable: true });

    // Compile incidents by categories
    const categoriesCount = {
      'Fire Emergency': 0,
      'Road Accident': 0,
      'Medical Emergency': 0,
      'Crime Incident': 0,
      'Railway Emergency': 0,
      'Natural Disaster': 0
    };

    reportsList.forEach(r => {
      if (categoriesCount[r.type] !== undefined) {
        categoriesCount[r.type]++;
      } else {
        categoriesCount[r.type] = (categoriesCount[r.type] || 0) + 1;
      }
    });

    // Simulated response times
    const averageResponseTime = "4m 22s";

    res.json({
      metrics: {
        totalIncidents,
        pendingIncidents,
        verifyingIncidents,
        dispatchingIncidents,
        resolvedIncidents,
        falseAlarms,
        falseAlarmRate,
        totalUsers,
        activeResponders,
        averageResponseTime
      },
      categoryDistribution: Object.entries(categoriesCount).map(([name, value]) => ({ name, value })),
      timeline: [
        { name: '08:00', alerts: 2 },
        { name: '10:00', alerts: 5 },
        { name: '12:00', alerts: 8 },
        { name: '14:00', alerts: 4 },
        { name: '16:00', alerts: 7 },
        { name: '18:00', alerts: 11 },
        { name: '20:00', alerts: 3 }
      ]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error compiling analytics dashboard data.' });
  }
});

module.exports = router;
