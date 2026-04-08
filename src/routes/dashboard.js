const express = require('express');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const {
  getSummary,
  getCategoryTotals,
  getMonthlyTrends,
  getRecentTransactions
} = require('../models/Transaction');

const router = express.Router();

router.use(authenticate);

// GET /api/dashboard/summary - all roles
router.get('/summary', (req, res, next) => {
  try {
    const summary = getSummary();
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/categories - all roles
router.get('/categories', (req, res, next) => {
  try {
    const categories = getCategoryTotals();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/trends - analyst and admin
router.get('/trends', requireRole('analyst', 'admin'), (req, res, next) => {
  try {
    const trends = getMonthlyTrends();
    res.json({ trends });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/recent - all roles
router.get('/recent', (req, res, next) => {
  try {
    const transactions = getRecentTransactions(10);
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
