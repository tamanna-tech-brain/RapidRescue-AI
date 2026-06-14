const mongoose = require('mongoose');

const ImageReportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  imageUrl: { type: String, default: '' },
  detections: [
    {
      label: { type: String, required: true },
      confidence: { type: Number, required: true },
      box: {
        x: { type: Number },
        y: { type: Number },
        width: { type: Number },
        height: { type: Number }
      }
    }
  ],
  reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmergencyReport' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.ImageReport || mongoose.model('ImageReport', ImageReportSchema);
