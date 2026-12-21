require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { seedDefaultAdmin } = require('./seed');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    await seedDefaultAdmin();

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Auth server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
