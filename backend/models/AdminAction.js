const mongoose = require('mongoose');

const AdminActionSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actionType: { type: String, required: true }, // Verification, Banning, Assigning Agency, etc.
  targetId: { type: String, default: '' },
  details: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.models.AdminAction || mongoose.model('AdminAction', AdminActionSchema);
