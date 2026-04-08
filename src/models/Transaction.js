const { getDB } = require('../config/database');

function createTransaction({ created_by, amount, type, category, date, notes }) {
  const db = getDB();
  const stmt = db.prepare(
    'INSERT INTO transactions (created_by, amount, type, category, date, notes) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const result = stmt.run(created_by, amount, type, category, date, notes || null);
  return getTransactionById(result.lastInsertRowid);
}

function getTransactionById(id) {
  const db = getDB();
  return db.prepare(
    'SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL'
  ).get(id);
}

function listTransactions({ type, category, startDate, endDate, page = 1, limit = 20 } = {}) {
  const db = getDB();
  const conditions = ['deleted_at IS NULL'];
  const params = [];

  if (type) { conditions.push('type = ?'); params.push(type); }
  if (category) { conditions.push('category = ?'); params.push(category); }
  if (startDate) { conditions.push('date >= ?'); params.push(startDate); }
  if (endDate) { conditions.push('date <= ?'); params.push(endDate); }

  const where = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  const rows = db.prepare(
    `SELECT * FROM transactions WHERE ${where} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);

  const { total } = db.prepare(
    `SELECT COUNT(*) as total FROM transactions WHERE ${where}`
  ).get(...params);

  return { data: rows, total, page, limit };
}

function updateTransaction(id, fields) {
  const db = getDB();
  const allowed = ['amount', 'type', 'category', 'date', 'notes'];
  const updates = Object.entries(fields).filter(([k]) => allowed.includes(k));
  if (updates.length === 0) return getTransactionById(id);

  const setClause = updates.map(([k]) => `${k} = ?`).join(', ');
  const values = updates.map(([, v]) => v);
  const result = db.prepare(
    `UPDATE transactions SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND deleted_at IS NULL`
  ).run(...values, id);

  if (result.changes === 0) return null;
  return getTransactionById(id);
}

function softDeleteTransaction(id) {
  const db = getDB();
  const result = db.prepare(
    'UPDATE transactions SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND deleted_at IS NULL'
  ).run(id);
  return result.changes > 0;
}

function getSummary() {
  const db = getDB();
  const row = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses,
      COUNT(*) AS transactionCount
    FROM transactions WHERE deleted_at IS NULL
  `).get();
  return {
    totalIncome: row.totalIncome,
    totalExpenses: row.totalExpenses,
    netBalance: row.totalIncome - row.totalExpenses,
    transactionCount: row.transactionCount
  };
}

function getCategoryTotals() {
  const db = getDB();
  return db.prepare(`
    SELECT category, type,
      COALESCE(SUM(amount), 0) AS total,
      COUNT(*) AS count
    FROM transactions WHERE deleted_at IS NULL
    GROUP BY category, type
    ORDER BY total DESC
  `).all();
}

function getMonthlyTrends() {
  const db = getDB();
  return db.prepare(`
    SELECT
      strftime('%Y-%m', date) AS month,
      type,
      COALESCE(SUM(amount), 0) AS total,
      COUNT(*) AS count
    FROM transactions WHERE deleted_at IS NULL
    GROUP BY month, type
    ORDER BY month DESC
  `).all();
}

function getRecentTransactions(limit = 10) {
  const db = getDB();
  return db.prepare(
    'SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY created_at DESC, id DESC LIMIT ?'
  ).all(limit);
}

module.exports = {
  createTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
  softDeleteTransaction,
  getSummary,
  getCategoryTotals,
  getMonthlyTrends,
  getRecentTransactions
};
