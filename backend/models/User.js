const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['citizen', 'responder', 'admin'], default: 'citizen' },
  medicalInfo: {
    bloodType: { type: String, default: '' },
    allergies: { type: String, default: '' },
    conditions: { type: String, default: '' }
  },
  contacts: [
    {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      relationship: { type: String, required: true }
    }
  ],
  language: { type: String, default: 'en' },
  theme: { type: String, default: 'dark' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
