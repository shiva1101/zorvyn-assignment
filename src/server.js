require('dotenv').config();
const app = require('./app');
const { getDB } = require('./config/database');

const PORT = process.env.PORT || 3000;

// Ensure DB is initialized on startup
getDB();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
