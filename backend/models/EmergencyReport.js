const mongoose = require('mongoose');

const EmergencyReportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
  type: { type: String, required: true }, // Fire, Road Accident, Medical, etc.
  severity: { type: Number, default: 5 }, // 1 to 10
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, default: '' }
  },
  status: { type: String, enum: ['Pending', 'Verifying', 'Dispatching', 'Resolved'], default: 'Pending' },
  evidenceUrl: { type: String, default: '' },
  evidenceType: { type: String, enum: ['image', 'video', 'audio', 'none'], default: 'none' },
  aiSummary: { type: String, default: '' },
  assignedAgency: { type: String, default: '' },
  responders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  priority: { type: String, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.EmergencyReport || mongoose.model('EmergencyReport', EmergencyReportSchema);
