process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';

const request = require('supertest');
const app = require('../src/app');
const { resetDB, closeDB } = require('../src/config/database');

let adminToken, viewerToken, adminId, viewerId;

beforeEach(async () => {
  resetDB();

  const adminRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'admin@example.com', password: 'password123', role: 'admin' });
  adminToken = adminRes.body.token;
  adminId = adminRes.body.user.id;

  const viewerRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Viewer', email: 'viewer@example.com', password: 'password123', role: 'viewer' });
  viewerToken = viewerRes.body.token;
  viewerId = viewerRes.body.user.id;
});

afterAll(() => {
  closeDB();
});

describe('GET /api/users', () => {
  it('admin can list all users', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
  });

  it('viewer cannot list all users', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/users/:id', () => {
  it('admin can get any user', async () => {
    const res = await request(app)
      .get(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(viewerId);
  });

  it('viewer can get own profile', async () => {
    const res = await request(app)
      .get(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(viewerId);
  });

  it("viewer cannot get another user's profile", async () => {
    const res = await request(app)
      .get(`/api/users/${adminId}`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for nonexistent user', async () => {
    const res = await request(app)
      .get('/api/users/99999')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/users/:id', () => {
  it('admin can update user role', async () => {
    const res = await request(app)
      .patch(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'analyst' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('analyst');
  });

  it('admin can deactivate a user', async () => {
    const res = await request(app)
      .patch(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'inactive' });

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('inactive');
  });

  it('viewer cannot update users', async () => {
    const res = await request(app)
      .patch(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ role: 'admin' });

    expect(res.status).toBe(403);
  });

  it('returns 400 for invalid role', async () => {
    const res = await request(app)
      .patch(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'superuser' });

    expect(res.status).toBe(400);
  });

  it('returns 404 for nonexistent user', async () => {
    const res = await request(app)
      .patch('/api/users/99999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'analyst' });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/users/:id', () => {
  it('admin can delete a user', async () => {
    const res = await request(app)
      .delete(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  it('viewer cannot delete users', async () => {
    const res = await request(app)
      .delete(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for nonexistent user', async () => {
    const res = await request(app)
      .delete('/api/users/99999')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});

describe('Inactive user auth', () => {
  it('inactive user cannot authenticate', async () => {
    await request(app)
      .patch(`/api/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'inactive' });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'viewer@example.com', password: 'password123' });

    expect(loginRes.status).toBe(401);
  });
});
