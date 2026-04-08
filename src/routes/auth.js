const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const { createUser, getUserByEmail, verifyPassword } = require('../models/User');

const router = express.Router();

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['viewer', 'analyst', 'admin']).withMessage('Invalid role')
];

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'default_secret', { expiresIn: '7d' });
}

router.post('/register', registerValidation, (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    const existing = getUserByEmail(email);
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const user = createUser({ name, email, password, role });
    const token = generateToken(user.id);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginValidation, (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;
    const userRecord = getUserByEmail(email);
    if (!userRecord) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!verifyPassword(password, userRecord.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (userRecord.status === 'inactive') {
      return res.status(401).json({ error: 'Account is inactive' });
    }

    const { password_hash, ...user } = userRecord;
    const token = generateToken(user.id);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
