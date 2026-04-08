process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';

const request = require('supertest');
const app = require('../src/app');
const { resetDB, closeDB } = require('../src/config/database');

let adminToken, analystToken, viewerToken;

beforeEach(async () => {
  resetDB();

  const adminRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'admin@example.com', password: 'password123', role: 'admin' });
  adminToken = adminRes.body.token;

  const analystRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Analyst', email: 'analyst@example.com', password: 'password123', role: 'analyst' });
  analystToken = analystRes.body.token;

  const viewerRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Viewer', email: 'viewer@example.com', password: 'password123', role: 'viewer' });
  viewerToken = viewerRes.body.token;

  // Seed transactions
  await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 5000, type: 'income', category: 'Salary', date: '2024-01-01' });

  await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 200, type: 'expense', category: 'Food', date: '2024-01-10' });

  await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 1500, type: 'income', category: 'Freelance', date: '2024-02-01' });

  await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ amount: 100, type: 'expense', category: 'Transport', date: '2024-02-05' });
});

afterAll(() => {
  closeDB();
});

describe('GET /api/dashboard/summary', () => {
  it('viewer can access summary', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.totalIncome).toBe(6500);
    expect(res.body.totalExpenses).toBe(300);
    expect(res.body.netBalance).toBe(6200);
    expect(res.body.transactionCount).toBe(4);
  });

  it('analyst can access summary', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/dashboard/categories', () => {
  it('viewer can access category totals', async () => {
    const res = await request(app)
      .get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.categories).toBeDefined();
    expect(Array.isArray(res.body.categories)).toBe(true);
    expect(res.body.categories.length).toBeGreaterThan(0);
  });

  it('returns category with correct totals', async () => {
    const res = await request(app)
      .get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const salary = res.body.categories.find(c => c.category === 'Salary');
    expect(salary).toBeDefined();
    expect(salary.total).toBe(5000);
  });
});

describe('GET /api/dashboard/trends', () => {
  it('analyst can access trends', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.trends).toBeDefined();
    expect(Array.isArray(res.body.trends)).toBe(true);
  });

  it('admin can access trends', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('viewer cannot access trends', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns monthly breakdown', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    // We have transactions in 2024-01 and 2024-02
    const months = res.body.trends.map(t => t.month);
    expect(months).toContain('2024-01');
    expect(months).toContain('2024-02');
  });
});

describe('GET /api/dashboard/recent', () => {
  it('viewer can access recent transactions', async () => {
    const res = await request(app)
      .get('/api/dashboard/recent')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.transactions).toBeDefined();
    expect(Array.isArray(res.body.transactions)).toBe(true);
    expect(res.body.transactions.length).toBeLessThanOrEqual(10);
  });

  it('returns at most 10 transactions', async () => {
    // Add more transactions to exceed 10
    for (let i = 0; i < 8; i++) {
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ amount: 10, type: 'expense', category: 'Misc', date: '2024-03-01' });
    }

    const res = await request(app)
      .get('/api/dashboard/recent')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.transactions).toHaveLength(10);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/dashboard/recent');
    expect(res.status).toBe(401);
  });
});
