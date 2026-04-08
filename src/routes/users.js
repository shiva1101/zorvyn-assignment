const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { getAllUsers, getUserById, updateUser, deleteUser } = require('../models/User');

const router = express.Router();

router.use(authenticate);

// GET /api/users - admin only
router.get('/', requireRole('admin'), (req, res, next) => {
  try {
    const users = getAllUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id - admin or self
router.get('/:id', (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (req.user.role !== 'admin' && req.user.id !== id) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const user = getUserById(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id - admin only
router.patch(
  '/:id',
  requireRole('admin'),
  [
    body('role').optional().isIn(['viewer', 'analyst', 'admin']).withMessage('Invalid role'),
    body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty')
  ],
  (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const id = parseInt(req.params.id, 10);
      const existing = getUserById(id);
      if (!existing) return res.status(404).json({ error: 'User not found' });

      const user = updateUser(id, req.body);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/users/:id - admin only
router.delete('/:id', requireRole('admin'), (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = getUserById(id);
    if (!existing) return res.status(404).json({ error: 'User not found' });

    deleteUser(id);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
