const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const SALT_ROUNDS = 12;

const config = {
  user: 'postgres',
  password: 'Bright123',
  host: 'localhost',
  port: 5432,
  database: 'agriai_db',
};

const client = new Client(config);

async function seed() {
  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Hash password
    const hash = await bcrypt.hash('Demo_Password2025!', SALT_ROUNDS);

    // ── Insert Users ─────────────────────────────────────────
    const users = [
      { email: 'james.kimani@demo.com', phone: '+254712345678', first_name: 'James', last_name: 'Kimani', role: 'farmer', country: 'KEN', language: 'en' },
      { email: 'amara.asante@demo.com', phone: '+233241234567', first_name: 'Amara', last_name: 'Asante', role: 'buyer', country: 'GHA', language: 'en' },
      { email: 'fatima.langa@demo.com', phone: '+255784567890', first_name: 'Fatima', last_name: 'Langa', role: 'farmer', country: 'TZA', language: 'sw' },
    ];

    for (const u of users) {
      const id = uuidv4();
      await client.query(`
        INSERT INTO users (id, email, phone, password_hash, first_name, last_name, role, country, language, is_verified, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, true)
        ON CONFLICT (email) DO NOTHING
      `, [id, u.email, u.phone, hash, u.first_name, u.last_name, u.role, u.country, u.language]);
    }
    console.log('✅ Users seeded');

    // ── Insert Products ──────────────────────────────────────
    const farmerIds = await client.query(`SELECT id FROM users WHERE role = 'farmer' LIMIT 1`);
    if (farmerIds.rows.length > 0) {
      const farmerId = farmerIds.rows[0].id;
      const products = [
        { name: 'White Maize — Grade A', category: 'grains', crop_type: 'Maize', price: 48, unit: 'kg', qty: 5000, min: 50 },
        { name: 'Roma Tomatoes — Fresh', category: 'vegetables', crop_type: 'Tomato', price: 85, unit: 'kg', qty: 800, min: 20 },
        { name: 'Fresh Kale Bundles', category: 'vegetables', crop_type: 'Kale', price: 30, unit: 'bunch', qty: 500, min: 50 },
        { name: 'Black Beans — Dry', category: 'legumes', crop_type: 'Beans', price: 90, unit: 'kg', qty: 1500, min: 20 },
      ];

      for (const p of products) {
        await client.query(`
          INSERT INTO products (id, farmer_id, name, category, crop_type, price_per_unit, unit, quantity_available, minimum_order, is_active)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
          ON CONFLICT DO NOTHING
        `, [uuidv4(), farmerId, p.name, p.category, p.crop_type, p.price, p.unit, p.qty, p.min]);
      }
      console.log('✅ Products seeded');
    }

    // ── Insert Sensor Devices ─────────────────────────────────
    if (farmerIds.rows.length > 0) {
      const farmerId = farmerIds.rows[0].id;
      const devices = [
        { uid: 'AM-SENSOR-001', name: 'Multi-Sensor Field A', type: 'multi_sensor', field: 'Field A', battery: 87 },
        { uid: 'AM-SENSOR-002', name: 'Soil pH Sensor B', type: 'soil_ph', field: 'Field B', battery: 54 },
        { uid: 'AM-SENSOR-003', name: 'NPK Sensor C', type: 'npk', field: 'Field A', battery: 31 },
      ];

      for (const d of devices) {
        await client.query(`
          INSERT INTO sensor_devices (id, farmer_id, device_uid, name, type, field_name, battery_level, is_active, is_online)
          VALUES ($1, $2, $3, $4, $5, $6, $7, true, true)
          ON CONFLICT (device_uid) DO NOTHING
        `, [uuidv4(), farmerId, d.uid, d.name, d.type, d.field, d.battery]);
      }
      console.log('✅ IoT devices seeded');
    }

    console.log('\n🎉 Seed complete!');
    console.log('Test credentials:');
    console.log('  Farmer:  james.kimani@demo.com / Demo_Password2025!');
    console.log('  Buyer:   amara.asante@demo.com / Demo_Password2025!');

    await client.end();
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    await client.end();
  }
}

seed();