process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';

const request = require('supertest');
const app = require('../src/app');
const { resetDB, closeDB } = require('../src/config/database');

let adminToken, analystToken, viewerToken, adminId;

beforeEach(async () => {
  resetDB();

  const adminRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'admin@example.com', password: 'password123', role: 'admin' });
  adminToken = adminRes.body.token;
  adminId = adminRes.body.user.id;

  const analystRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Analyst', email: 'analyst@example.com', password: 'password123', role: 'analyst' });
  analystToken = analystRes.body.token;

  const viewerRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Viewer', email: 'viewer@example.com', password: 'password123', role: 'viewer' });
  viewerToken = viewerRes.body.token;
});

afterAll(() => {
  closeDB();
});

const validTransaction = {
  amount: 100.50,
  type: 'income',
  category: 'Salary',
  date: '2024-01-15',
  notes: 'Monthly salary'
};

describe('POST /api/transactions', () => {
  it('admin can create a transaction', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validTransaction);

    expect(res.status).toBe(201);
    expect(res.body.transaction).toMatchObject({
      amount: 100.50,
      type: 'income',
      category: 'Salary'
    });
  });

  it('analyst can create a transaction', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${analystToken}`)
      .send(validTransaction);

    expect(res.status).toBe(201);
  });

  it('viewer cannot create a transaction', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send(validTransaction);

    expect(res.status).toBe(403);
  });

  it('returns 400 for negative amount', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...validTransaction, amount: -50 });

    expect(res.status).toBe(400);
  });

  it('returns 400 for zero amount', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...validTransaction, amount: 0 });

    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid type', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...validTransaction, type: 'transfer' });

    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid date format', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...validTransaction, date: '15-01-2024' });

    expect(res.status).toBe(400);
  });

  it('returns 401 without token', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .send(validTransaction);

    expect(res.status).toBe(401);
  });
});

describe('GET /api/transactions', () => {
  beforeEach(async () => {
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 200, type: 'income', category: 'Salary', date: '2024-01-01' });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 50, type: 'expense', category: 'Food', date: '2024-01-05' });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 30, type: 'expense', category: 'Transport', date: '2024-02-01' });
  });

  it('viewer can list transactions', async () => {
    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.total).toBe(3);
  });

  it('filters by type', async () => {
    const res = await request(app)
      .get('/api/transactions?type=expense')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.every(t => t.type === 'expense')).toBe(true);
  });

  it('filters by category', async () => {
    const res = await request(app)
      .get('/api/transactions?category=Food')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('filters by date range', async () => {
    const res = await request(app)
      .get('/api/transactions?startDate=2024-01-01&endDate=2024-01-31')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });

  it('paginates results', async () => {
    const res = await request(app)
      .get('/api/transactions?page=1&limit=2')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.page).toBe(1);
    expect(res.body.limit).toBe(2);
    expect(res.body.total).toBe(3);
  });

  it('returns 400 for invalid type filter', async () => {
    const res = await request(app)
      .get('/api/transactions?type=invalid')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(400);
  });
});

describe('GET /api/transactions/:id', () => {
  let transactionId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validTransaction);
    transactionId = res.body.transaction.id;
  });

  it('viewer can get a transaction', async () => {
    const res = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.transaction.id).toBe(transactionId);
  });

  it('returns 404 for nonexistent transaction', async () => {
    const res = await request(app)
      .get('/api/transactions/99999')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(404);
  });
});

describe('PUT /api/transactions/:id', () => {
  let transactionId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validTransaction);
    transactionId = res.body.transaction.id;
  });

  it('admin can update a transaction', async () => {
    const res = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 200, category: 'Bonus' });

    expect(res.status).toBe(200);
    expect(res.body.transaction.amount).toBe(200);
    expect(res.body.transaction.category).toBe('Bonus');
  });

  it('analyst can update a transaction', async () => {
    const res = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 150 });

    expect(res.status).toBe(200);
    expect(res.body.transaction.amount).toBe(150);
  });

  it('viewer cannot update a transaction', async () => {
    const res = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ amount: 150 });

    expect(res.status).toBe(403);
  });

  it('returns 404 for nonexistent transaction', async () => {
    const res = await request(app)
      .put('/api/transactions/99999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 100 });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/transactions/:id', () => {
  let transactionId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validTransaction);
    transactionId = res.body.transaction.id;
  });

  it('admin can soft delete a transaction', async () => {
    const deleteRes = await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getRes.status).toBe(404);
  });

  it('analyst cannot delete a transaction', async () => {
    const res = await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(403);
  });

  it('viewer cannot delete a transaction', async () => {
    const res = await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for nonexistent transaction', async () => {
    const res = await request(app)
      .delete('/api/transactions/99999')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it('deleted transactions do not appear in list', async () => {
    await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const listRes = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(listRes.body.data).toHaveLength(0);
  });
});
