const mongoose = require('mongoose');

const VideoReportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  videoUrl: { type: String, default: '' },
  detections: [
    {
      label: { type: String, required: true },
      confidence: { type: Number, required: true }
    }
  ],
  timeline: [
    {
      timestamp: { type: String, required: true }, // e.g. "00:05"
      event: { type: String, required: true }      // e.g. "Smoke detected"
    }
  ],
  reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmergencyReport' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.VideoReport || mongoose.model('VideoReport', VideoReportSchema);
