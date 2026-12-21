const User = require('./models/User');

async function seedDefaultAdmin() {
  const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'admin@authflow.dev';
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD || 'Admin@1234';

  const existing = await User.findOne({ email: adminEmail });
  if (!existing) {
    await User.create({
      name: 'System Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });
    console.log(`Seeded demo admin account: ${adminEmail}`);
  }
}

module.exports = { seedDefaultAdmin };
