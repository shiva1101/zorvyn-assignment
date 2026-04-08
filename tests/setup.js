process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';

const { resetDB, closeDB } = require('../src/config/database');

beforeEach(() => {
  resetDB();
});

afterAll(() => {
  closeDB();
});
