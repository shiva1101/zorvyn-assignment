const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const {
  createTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
  softDeleteTransaction
} = require('../models/Transaction');

const router = express.Router();

router.use(authenticate);

const transactionBodyValidation = [
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be a positive number'),
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be in YYYY-MM-DD format'),
  body('notes').optional().isString()
];

// POST /api/transactions
router.post('/', requireRole('admin', 'analyst'), transactionBodyValidation, (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount, type, category, date, notes } = req.body;
    const transaction = createTransaction({ created_by: req.user.id, amount, type, category, date, notes });
    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
});

// GET /api/transactions
router.get(
  '/',
  [
    query('type').optional().isIn(['income', 'expense']).withMessage('Invalid type filter'),
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { type, category, startDate, endDate } = req.query;
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 20;

      const result = listTransactions({ type, category, startDate, endDate, page, limit });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/transactions/:id
router.get('/:id', (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const transaction = getTransactionById(id);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

// PUT /api/transactions/:id
router.put(
  '/:id',
  requireRole('admin', 'analyst'),
  [
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be a positive number'),
    body('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
    body('category').optional().trim().notEmpty().withMessage('Category is required'),
    body('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be in YYYY-MM-DD format'),
    body('notes').optional().isString()
  ],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const id = parseInt(req.params.id, 10);
      const existing = getTransactionById(id);
      if (!existing) return res.status(404).json({ error: 'Transaction not found' });

      const transaction = updateTransaction(id, req.body);
      res.json({ transaction });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/transactions/:id - admin only
router.delete('/:id', requireRole('admin'), (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = getTransactionById(id);
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    softDeleteTransaction(id);
    res.json({ message: 'Transaction deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
