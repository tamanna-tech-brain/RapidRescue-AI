const mongoose = require('mongoose');

const EmergencyLogSchema = new mongoose.Schema({
  reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmergencyReport', required: true },
  message: { type: String, required: true },
  actor: { type: String, default: 'System' }, // Admin, System, Responder Name
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.models.EmergencyLog || mongoose.model('EmergencyLog', EmergencyLogSchema);
