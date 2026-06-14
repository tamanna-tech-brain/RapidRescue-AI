const mongoose = require('mongoose');

const AudioReportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  audioUrl: { type: String, default: '' },
  detections: [
    {
      label: { type: String, required: true }, // Screams, Gunshot, etc.
      confidence: { type: Number, required: true }
    }
  ],
  reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmergencyReport' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.AudioReport || mongoose.model('AudioReport', AudioReportSchema);
