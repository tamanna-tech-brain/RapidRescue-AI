const mongoose = require('mongoose');

const ResponderNetworkSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  profession: { type: String, required: true }, // Doctor, Volunteer, Security Guard
  certificateUrl: { type: String, default: '' },
  isAvailable: { type: Boolean, default: true },
  rating: { type: Number, default: 5.0 },
  liveLocation: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  status: { type: String, enum: ['Active', 'Responding', 'Offline'], default: 'Active' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.ResponderNetwork || mongoose.model('ResponderNetwork', ResponderNetworkSchema);
