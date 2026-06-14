const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authMiddleware } = require('../middleware/auth');

// Helper to create notifications
const createNotification = async (userId, title, message, type = 'alert') => {
  try {
    const Notification = getModel('Notification');
    await Notification.create({
      recipient: userId,
      title,
      message,
      type
    });
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
};

// Helper to create emergency log
const createEmergencyLog = async (reportId, message, actor = 'System') => {
  try {
    const EmergencyLog = getModel('EmergencyLog');
    await EmergencyLog.create({
      reportId,
      message,
      actor
    });
  } catch (err) {
    console.error('Failed to create emergency log:', err);
  }
};

// GET /all (All reports, visible to responders/admins)
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const EmergencyReport = getModel('EmergencyReport');
    const reports = await EmergencyReport.find().sort('-createdAt');
    res.json(reports);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error retrieving reports.' });
  }
});

// GET /my (Reports submitted by current user)
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const EmergencyReport = getModel('EmergencyReport');
    const reports = await EmergencyReport.find({ reporter: req.user._id }).sort('-createdAt');
    res.json(reports);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error retrieving user reports.' });
  }
});

// POST /create (File a new emergency report)
router.post('/create', authMiddleware, async (req, res) => {
  try {
    const { type, severity, location, evidenceUrl, evidenceType, aiSummary, priority } = req.body;

    if (!type || !location || location.lat === undefined || location.lng === undefined) {
      return res.status(400).json({ message: 'Type and location coordinates are required.' });
    }

    const EmergencyReport = getModel('EmergencyReport');
    
    // Auto determine agency if blank
    let recommendedAgency = '';
    let responsePriority = priority || 'MEDIUM';
    const cleanType = type.toLowerCase();
    
    if (cleanType.includes('fire') || cleanType.includes('smoke')) {
      recommendedAgency = 'Municipal Fire & Rescue Dept';
      responsePriority = 'HIGH';
    } else if (cleanType.includes('accident') || cleanType.includes('crash')) {
      recommendedAgency = 'Highway Patrol & Paramedics';
      responsePriority = 'HIGH';
    } else if (cleanType.includes('medical') || cleanType.includes('injury') || cleanType.includes('heart')) {
      recommendedAgency = 'City General Ambulance Service';
      responsePriority = 'CRITICAL';
    } else if (cleanType.includes('crime') || cleanType.includes('violence') || cleanType.includes('gunshot')) {
      recommendedAgency = 'Local District Police Station';
      responsePriority = 'CRITICAL';
    } else if (cleanType.includes('rail') || cleanType.includes('train')) {
      recommendedAgency = 'Railway Security Force & Rescue';
      responsePriority = 'HIGH';
    } else if (cleanType.includes('disaster') || cleanType.includes('flood') || cleanType.includes('earthquake')) {
      recommendedAgency = 'National Disaster Response Force';
      responsePriority = 'HIGH';
    } else {
      recommendedAgency = 'Standard Emergency Services';
    }

    const cleanSeverity = severity ? parseInt(severity) : 5;
    if (cleanSeverity >= 8) {
      responsePriority = 'CRITICAL';
    }

    const report = await EmergencyReport.create({
      reporter: req.user._id,
      type,
      severity: cleanSeverity,
      location,
      evidenceUrl: evidenceUrl || '',
      evidenceType: evidenceType || 'none',
      aiSummary: aiSummary || `Report of ${type} at user location.`,
      assignedAgency: recommendedAgency,
      priority: responsePriority,
      status: 'Pending'
    });

    // Create entry in logs
    await createEmergencyLog(report._id, `SOS alert triggered for ${type}.`, req.user.username);
    await createEmergencyLog(report._id, `AI Engine assigned agency: ${recommendedAgency} (Priority: ${responsePriority}).`);

    // Notify administrators & nearby responders
    const User = getModel('User');
    const admins = await User.find({ role: 'admin' });
    admins.forEach(admin => {
      createNotification(admin._id, `NEW SOS ALERT: ${type}`, `A severity level ${cleanSeverity} ${type} was reported. Action required.`, 'alert');
    });

    // Notify citizens nearby (simulation)
    res.status(201).json(report);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to create emergency report.' });
  }
});

// GET /:id (Get single report and its logs)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const EmergencyReport = getModel('EmergencyReport');
    const EmergencyLog = getModel('EmergencyLog');
    
    const report = await EmergencyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Emergency report not found.' });
    }

    // Populate reporter user details manually for json fallback
    const User = getModel('User');
    const reporterUser = await User.findById(report.reporter);
    const reportData = { ...report, reporter: reporterUser };

    const logs = await EmergencyLog.find({ reportId: req.params.id }).sort('timestamp');

    res.json({ report: reportData, logs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error retrieving report details.' });
  }
});

// PUT /:id/verify (Verify or dismiss report)
router.put('/:id/verify', authMiddleware, async (req, res) => {
  try {
    const { status, remarks, isFalseAlarm } = req.body;
    const EmergencyReport = getModel('EmergencyReport');
    
    const report = await EmergencyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    let nextStatus = status || report.status;
    if (isFalseAlarm) {
      nextStatus = 'Resolved';
    }

    const updated = await EmergencyReport.findByIdAndUpdate(
      req.params.id,
      {
        status: nextStatus,
        aiSummary: isFalseAlarm ? `Dismissed as FALSE ALARM: ${remarks || ''}` : report.aiSummary
      },
      { new: true }
    );

    // Audit logs
    const auditMsg = isFalseAlarm
      ? `Report flagged as FALSE ALARM. Reason: ${remarks || 'Unverified request'}.`
      : `Report status updated to ${nextStatus}. Remarks: ${remarks || 'None'}.`;
    await createEmergencyLog(req.params.id, auditMsg, req.user.username);

    // Log admin audit action
    const AdminAction = getModel('AdminAction');
    await AdminAction.create({
      adminId: req.user._id,
      actionType: isFalseAlarm ? 'False Alert Flagged' : 'Status Verification',
      targetId: req.params.id,
      details: auditMsg
    });

    // Notify user
    if (report.reporter) {
      await createNotification(
        report.reporter,
        `Emergency Report Update`,
        isFalseAlarm
          ? `Your incident report was reviewed and marked as unverified/false alarm.`
          : `Your emergency status is now: ${nextStatus}. Responders are notified.`,
        isFalseAlarm ? 'info' : 'dispatch'
      );
    }

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error verifying incident report.' });
  }
});

// PUT /:id/assign (Assign agency or specific responder)
router.put('/:id/assign', authMiddleware, async (req, res) => {
  try {
    const { agency, responderIds } = req.body;
    const EmergencyReport = getModel('EmergencyReport');
    
    const report = await EmergencyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const updates = {};
    if (agency) updates.assignedAgency = agency;
    if (responderIds) updates.responders = responderIds;
    updates.status = 'Dispatching';

    const updated = await EmergencyReport.findByIdAndUpdate(req.params.id, updates, { new: true });

    // Log the assignment
    let logMsg = '';
    if (agency && responderIds) {
      logMsg = `Dispatched agency: "${agency}" and assigned ${responderIds.length} volunteer responders.`;
    } else if (agency) {
      logMsg = `Dispatched agency: "${agency}".`;
    } else if (responderIds) {
      logMsg = `Assigned ${responderIds.length} volunteer responders to the scene.`;
    }
    await createEmergencyLog(req.params.id, logMsg, req.user.username);

    // Notify responders
    if (responderIds && responderIds.length > 0) {
      responderIds.forEach(id => {
        createNotification(id, `EMERGENCY DISPATCH ASSIGNMENT`, `You have been assigned to help a nearby citizen. Incident Type: ${report.type}.`, 'dispatch');
      });
    }

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error assigning responders.' });
  }
});

module.exports = router;
