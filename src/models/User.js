const bcrypt = require('bcryptjs');
const { getDB } = require('../config/database');

function createUser({ name, email, password, role = 'viewer' }) {
  const db = getDB();
  const password_hash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(name, email, password_hash, role);
  return getUserById(result.lastInsertRowid);
}

function getUserById(id) {
  const db = getDB();
  return db.prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?').get(id);
}

function getUserByEmail(email) {
  const db = getDB();
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function getAllUsers() {
  const db = getDB();
  return db.prepare('SELECT id, name, email, role, status, created_at FROM users').all();
}

function updateUser(id, fields) {
  const db = getDB();
  const allowed = ['name', 'email', 'role', 'status'];
  const updates = Object.entries(fields).filter(([k]) => allowed.includes(k));
  if (updates.length === 0) return getUserById(id);

  const setClause = updates.map(([k]) => `${k} = ?`).join(', ');
  const values = updates.map(([, v]) => v);
  try {
    db.prepare(`UPDATE users SET ${setClause} WHERE id = ?`).run(...values, id);
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      const error = new Error('Email already in use');
      error.status = 400;
      throw error;
    }
    throw err;
  }
  return getUserById(id);
}

function deleteUser(id) {
  const db = getDB();
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return result.changes > 0;
}

function verifyPassword(plaintext, hash) {
  return bcrypt.compareSync(plaintext, hash);
}

module.exports = { createUser, getUserById, getUserByEmail, getAllUsers, updateUser, deleteUser, verifyPassword };
