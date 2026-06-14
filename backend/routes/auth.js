const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getModel } = require('../db');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

// POST /signup
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Please provide all required fields.' });
    }

    const User = getModel('User');
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      username,
      email,
      password: hashedPassword,
      role: role || 'citizen',
      medicalInfo: { bloodType: '', allergies: '', conditions: '' },
      contacts: [],
      language: 'en',
      theme: 'dark'
    });

    // Create JWT
    const token = jwt.sign({ id: newUser._id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
        role: newUser.role,
        medicalInfo: newUser.medicalInfo,
        contacts: newUser.contacts,
        language: newUser.language,
        theme: newUser.theme
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during signup.' });
  }
});

// POST /login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password.' });
    }

    const User = getModel('User');
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials.' });
    }

    // Direct password verification or check hashed password
    const isMatch = await bcrypt.compare(password, user.password).catch(() => false) || (password === user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials.' });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        medicalInfo: user.medicalInfo,
        contacts: user.contacts,
        language: user.language,
        theme: user.theme
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

// POST /google-login (Google authentication mock)
router.post('/google-login', async (req, res) => {
  try {
    const { email, name, googleId } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Google authentication failed.' });
    }

    const User = getModel('User');
    let user = await User.findOne({ email });

    if (!user) {
      // Create user
      user = await User.create({
        username: name || email.split('@')[0],
        email,
        password: uuidv4(), // random password
        role: 'citizen',
        medicalInfo: { bloodType: '', allergies: '', conditions: '' },
        contacts: []
      });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        medicalInfo: user.medicalInfo,
        contacts: user.contacts,
        language: user.language,
        theme: user.theme
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during Google Login.' });
  }
});

// GET /me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        role: req.user.role,
        medicalInfo: req.user.medicalInfo,
        contacts: req.user.contacts,
        language: req.user.language,
        theme: req.user.theme
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error getting profile.' });
  }
});

// PUT /profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { username, medicalInfo, contacts, language, theme } = req.body;
    
    const User = getModel('User');
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        username: username || req.user.username,
        medicalInfo: medicalInfo || req.user.medicalInfo,
        contacts: contacts || req.user.contacts,
        language: language || req.user.language,
        theme: theme || req.user.theme
      },
      { new: true }
    );

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        medicalInfo: updatedUser.medicalInfo,
        contacts: updatedUser.contacts,
        language: updatedUser.language,
        theme: updatedUser.theme
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating profile.' });
  }
});

module.exports = router;
