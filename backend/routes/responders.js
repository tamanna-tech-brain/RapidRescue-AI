const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authMiddleware } = require('../middleware/auth');

// Calculate distance between two coordinates in meters
const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // in meters
};

// GET /nearby (Retrieve nearby active responders)
router.get('/nearby', authMiddleware, async (req, res) => {
  try {
    const { lat, lng, radius } = req.query; // radius in meters: 100, 500, 1000, 5000
    
    if (!lat || !lng) {
      return res.status(400).json({ message: 'GPS coordinates (lat, lng) are required.' });
    }

    const searchRadius = radius ? parseFloat(radius) : 5000;
    const userLat = parseFloat(lat);
    const userLng = parseFloat(lng);

    const ResponderNetwork = getModel('ResponderNetwork');
    const allResponders = await ResponderNetwork.find({ isAvailable: true, status: 'Active' });

    // Filter manually by distance to guarantee compatibility with JSON fallback
    const populatedResponders = [];
    const User = getModel('User');

    for (let resp of allResponders) {
      const distance = getDistanceInMeters(userLat, userLng, resp.liveLocation.lat, resp.liveLocation.lng);
      if (distance <= searchRadius) {
        // Retrieve User profile info
        const userDetails = await User.findById(resp.user);
        if (userDetails) {
          populatedResponders.push({
            ...resp,
            userDetails: {
              username: userDetails.username,
              email: userDetails.email,
              language: userDetails.language
            },
            distance: Math.round(distance) // distance in meters
          });
        }
      }
    }

    // Sort by distance ascending
    populatedResponders.sort((a, b) => a.distance - b.distance);

    res.json(populatedResponders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to search nearby responders.' });
  }
});

// GET /all (Admin/All viewing)
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const ResponderNetwork = getModel('ResponderNetwork');
    const responders = await ResponderNetwork.find();
    
    const User = getModel('User');
    const populated = [];
    for (let r of responders) {
      const u = await User.findById(r.user);
      if (u) {
        populated.push({
          ...r,
          userDetails: {
            username: u.username,
            email: u.email
          }
        });
      }
    }
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to retrieve responders.' });
  }
});

// POST /register (Register to join the network)
router.post('/register', authMiddleware, async (req, res) => {
  try {
    const { profession, certificateUrl, lat, lng } = req.body;

    if (!profession) {
      return res.status(400).json({ message: 'Profession is required.' });
    }

    const ResponderNetwork = getModel('ResponderNetwork');
    const existing = await ResponderNetwork.findOne({ user: req.user._id });
    if (existing) {
      return res.status(400).json({ message: 'User is already registered in the Responder Network.' });
    }

    const User = getModel('User');
    // Set user role to 'responder'
    await User.findByIdAndUpdate(req.user._id, { role: 'responder' });

    const responder = await ResponderNetwork.create({
      user: req.user._id,
      profession,
      certificateUrl: certificateUrl || 'cert_pending.pdf',
      isAvailable: true,
      liveLocation: {
        lat: lat ? parseFloat(lat) : 37.7749,
        lng: lng ? parseFloat(lng) : -122.4194
      },
      status: 'Active',
      rating: 5.0
    });

    res.status(201).json(responder);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error registering responder profile.' });
  }
});

// PUT /toggle-status (Update availability, location and offline mode)
router.put('/toggle-status', authMiddleware, async (req, res) => {
  try {
    const { isAvailable, liveLocation, status } = req.body;
    const ResponderNetwork = getModel('ResponderNetwork');
    
    const responder = await ResponderNetwork.findOne({ user: req.user._id });
    if (!responder) {
      return res.status(404).json({ message: 'Responder profile not found.' });
    }

    const updates = {};
    if (isAvailable !== undefined) updates.isAvailable = isAvailable;
    if (status) updates.status = status;
    if (liveLocation && liveLocation.lat !== undefined && liveLocation.lng !== undefined) {
      updates.liveLocation = {
        lat: parseFloat(liveLocation.lat),
        lng: parseFloat(liveLocation.lng)
      };
    }

    const updated = await ResponderNetwork.findByIdAndUpdate(responder._id, updates, { new: true });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update availability.' });
  }
});

module.exports = router;
