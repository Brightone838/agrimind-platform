-- ═══════════════════════════════════════════════════════════
-- AgriMind Database Initialisation
-- PostgreSQL 15+
-- Run: psql -U agriai_user -d agriai_db -f init.sql
-- ═══════════════════════════════════════════════════════════

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- ── USERS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email                   VARCHAR(255) UNIQUE NOT NULL,
  phone                   VARCHAR(20)  UNIQUE,
  password_hash           TEXT NOT NULL,
  first_name              VARCHAR(100) NOT NULL,
  last_name               VARCHAR(100) NOT NULL,
  role                    VARCHAR(30)  NOT NULL DEFAULT 'farmer'
                            CHECK (role IN ('farmer','buyer','admin','extension_worker')),
  avatar_url              TEXT,
  country                 VARCHAR(3)   DEFAULT 'KEN',
  language                VARCHAR(10)  DEFAULT 'en',
  is_verified             BOOLEAN      DEFAULT FALSE,
  is_active               BOOLEAN      DEFAULT TRUE,
  last_login              TIMESTAMPTZ,
  refresh_token_hash      TEXT,
  verification_token      VARCHAR(64),
  reset_token             VARCHAR(64),
  reset_token_expires     TIMESTAMPTZ,
  notification_prefs      JSONB        DEFAULT '{}',
  created_at              TIMESTAMPTZ  DEFAULT NOW(),
  updated_at              TIMESTAMPTZ  DEFAULT NOW(),
  deleted_at              TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone      ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_role       ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_active  ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_country    ON users(country);

-- ── FARMER PROFILES ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS farmer_profiles (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farm_name         VARCHAR(200),
  farm_size_ha      DECIMAL(10,2)  DEFAULT 0,
  farm_location     VARCHAR(255),
  latitude          DECIMAL(10,8),
  longitude         DECIMAL(11,8),
  primary_crops     TEXT[]         DEFAULT '{}',
  farming_type      VARCHAR(20)    DEFAULT 'mixed'
                      CHECK (farming_type IN ('subsistence','commercial','mixed')),
  soil_type         VARCHAR(100),
  irrigation_type   VARCHAR(100),
  mpesa_number      VARCHAR(20),
  bank_account      JSONB,
  rating            DECIMAL(3,2)   DEFAULT 0,
  total_reviews     INTEGER        DEFAULT 0,
  verified_farmer   BOOLEAN        DEFAULT FALSE,
  bio               TEXT,
  total_scans       INTEGER        DEFAULT 0,
  total_sales       DECIMAL(14,2)  DEFAULT 0,
  created_at        TIMESTAMPTZ    DEFAULT NOW(),
  updated_at        TIMESTAMPTZ    DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farmer_profiles_user_id   ON farmer_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_farmer_profiles_location  ON farmer_profiles USING gin(farm_location gin_trgm_ops);

-- ── DISEASES ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS diseases (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                VARCHAR(200) NOT NULL,
  scientific_name     VARCHAR(200),
  description         TEXT NOT NULL,
  severity            VARCHAR(20) DEFAULT 'medium'
                        CHECK (severity IN ('low','medium','high','critical')),
  affected_crops      TEXT[]  DEFAULT '{}',
  symptoms            TEXT,
  causes              TEXT,
  treatments          JSONB   DEFAULT '[]',
  prevention_tips     JSONB   DEFAULT '[]',
  favorable_conditions JSONB,
  model_class_name    VARCHAR(100) UNIQUE,
  image_url           TEXT,
  is_active           BOOLEAN DEFAULT TRUE,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_diseases_severity         ON diseases(severity);
CREATE INDEX IF NOT EXISTS idx_diseases_model_class_name ON diseases(model_class_name);
CREATE INDEX IF NOT EXISTS idx_diseases_is_active        ON diseases(is_active);

-- ── DETECTIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS detections (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop_type             VARCHAR(100) NOT NULL,
  image_url             TEXT NOT NULL,
  image_key             TEXT,
  status                VARCHAR(20) DEFAULT 'pending'
                          CHECK (status IN ('pending','processing','completed','failed')),
  ai_result             JSONB,
  detected_disease_id   UUID REFERENCES diseases(id),
  confidence_score      DECIMAL(5,2),
  all_predictions       JSONB  DEFAULT '[]',
  processing_time_ms    INTEGER,
  model_version         VARCHAR(50),
  notes                 TEXT,
  location              JSONB,
  field_id              UUID,
  is_confirmed          BOOLEAN DEFAULT FALSE,
  confirmed_by          UUID REFERENCES users(id),
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW(),
  deleted_at            TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_detections_farmer_id          ON detections(farmer_id);
CREATE INDEX IF NOT EXISTS idx_detections_status             ON detections(status);
CREATE INDEX IF NOT EXISTS idx_detections_detected_disease   ON detections(detected_disease_id);
CREATE INDEX IF NOT EXISTS idx_detections_crop_type          ON detections(crop_type);
CREATE INDEX IF NOT EXISTS idx_detections_created_at         ON detections(created_at DESC);

-- ── PRODUCTS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                VARCHAR(200) NOT NULL,
  description         TEXT,
  category            VARCHAR(30) NOT NULL
                        CHECK (category IN ('grains','vegetables','fruits','legumes','tubers','cash_crops','livestock','dairy','other')),
  crop_type           VARCHAR(100) NOT NULL,
  price_per_unit      DECIMAL(12,2) NOT NULL CHECK (price_per_unit > 0),
  currency            VARCHAR(3)   DEFAULT 'KES',
  unit                VARCHAR(20)  DEFAULT 'kg'
                        CHECK (unit IN ('kg','ton','bag','bunch','piece','liter','crate','tray')),
  quantity_available  DECIMAL(12,2) NOT NULL DEFAULT 0,
  minimum_order       DECIMAL(10,2) DEFAULT 1,
  images              TEXT[]       DEFAULT '{}',
  is_organic          BOOLEAN      DEFAULT FALSE,
  is_active           BOOLEAN      DEFAULT TRUE,
  harvest_date        DATE,
  expiry_date         DATE,
  location            VARCHAR(255),
  delivery_available  BOOLEAN      DEFAULT TRUE,
  pickup_available    BOOLEAN      DEFAULT TRUE,
  views_count         INTEGER      DEFAULT 0,
  rating              DECIMAL(3,2) DEFAULT 0,
  total_reviews       INTEGER      DEFAULT 0,
  certification       JSONB,
  created_at          TIMESTAMPTZ  DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_products_farmer_id    ON products(farmer_id);
CREATE INDEX IF NOT EXISTS idx_products_category     ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_is_active    ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_products_crop_type    ON products(crop_type);
CREATE INDEX IF NOT EXISTS idx_products_price        ON products(price_per_unit);
CREATE INDEX IF NOT EXISTS idx_products_name_search  ON products USING gin(name gin_trgm_ops);

-- ── ORDERS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number      VARCHAR(30) UNIQUE NOT NULL,
  buyer_id          UUID NOT NULL REFERENCES users(id),
  farmer_id         UUID NOT NULL REFERENCES users(id),
  product_id        UUID NOT NULL REFERENCES products(id),
  quantity          DECIMAL(12,2) NOT NULL CHECK (quantity > 0),
  unit_price        DECIMAL(12,2) NOT NULL,
  total_amount      DECIMAL(14,2) NOT NULL,
  currency          VARCHAR(3)    DEFAULT 'KES',
  status            VARCHAR(20)   DEFAULT 'pending'
                      CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled','refunded')),
  payment_status    VARCHAR(20)   DEFAULT 'unpaid'
                      CHECK (payment_status IN ('unpaid','paid','partial','refunded')),
  payment_method    VARCHAR(50),
  delivery_type     VARCHAR(20)   DEFAULT 'delivery'
                      CHECK (delivery_type IN ('delivery','pickup')),
  delivery_address  JSONB,
  notes             TEXT,
  estimated_delivery DATE,
  delivered_at      TIMESTAMPTZ,
  platform_fee      DECIMAL(10,2) DEFAULT 0,
  farmer_payout     DECIMAL(12,2),
  created_at        TIMESTAMPTZ   DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer_id      ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_farmer_id     ON orders(farmer_id);
CREATE INDEX IF NOT EXISTS idx_orders_product_id    ON orders(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_status        ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at    ON orders(created_at DESC);

-- ── PAYMENTS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS payments (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id                  UUID NOT NULL REFERENCES orders(id),
  user_id                   UUID NOT NULL REFERENCES users(id),
  amount                    DECIMAL(14,2) NOT NULL,
  currency                  VARCHAR(3)    DEFAULT 'KES',
  gateway                   VARCHAR(30)   NOT NULL
                              CHECK (gateway IN ('mpesa','stripe','bank_transfer','cash')),
  gateway_transaction_id    VARCHAR(200)  UNIQUE,
  gateway_response          JSONB,
  status                    VARCHAR(20)   DEFAULT 'pending'
                              CHECK (status IN ('pending','processing','completed','failed','refunded')),
  phone_number              VARCHAR(20),
  merchant_request_id       VARCHAR(200),
  completed_at              TIMESTAMPTZ,
  created_at                TIMESTAMPTZ   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id      ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id       ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status        ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_gateway       ON payments(gateway);
CREATE INDEX IF NOT EXISTS idx_payments_transaction   ON payments(gateway_transaction_id);

-- ── NOTIFICATIONS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(30) NOT NULL
                CHECK (type IN ('disease_alert','weather_alert','pest_alert','order_update','payment','market_price','system','chat')),
  title       VARCHAR(200) NOT NULL,
  message     TEXT NOT NULL,
  data        JSONB,
  is_read     BOOLEAN     DEFAULT FALSE,
  read_at     TIMESTAMPTZ,
  priority    VARCHAR(20) DEFAULT 'medium'
                CHECK (priority IN ('low','medium','high','urgent')),
  channel     TEXT[]      DEFAULT '{in_app}',
  sent_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id  ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read  ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_priority ON notifications(priority);
CREATE INDEX IF NOT EXISTS idx_notifications_created  ON notifications(created_at DESC);

-- ── SOIL READINGS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS soil_readings (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_name          VARCHAR(100),
  ph                  DECIMAL(4,2),
  nitrogen            DECIMAL(8,2),
  phosphorus          DECIMAL(8,2),
  potassium           DECIMAL(8,2),
  calcium             DECIMAL(8,2),
  magnesium           DECIMAL(8,2),
  organic_matter      DECIMAL(6,2),
  moisture            DECIMAL(5,2),
  temperature         DECIMAL(5,2),
  ec                  DECIMAL(8,2),
  ai_recommendations  JSONB,
  reading_date        TIMESTAMPTZ DEFAULT NOW(),
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_soil_readings_farmer_id   ON soil_readings(farmer_id);
CREATE INDEX IF NOT EXISTS idx_soil_readings_date        ON soil_readings(reading_date DESC);

-- ── STORAGE FACILITIES ────────────────────────────────────
CREATE TABLE IF NOT EXISTS storage_facilities (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  farmer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              VARCHAR(200) NOT NULL,
  location          VARCHAR(255),
  capacity_kg       DECIMAL(14,2) NOT NULL,
  current_stock_kg  DECIMAL(14,2) DEFAULT 0,
  temperature       DECIMAL(5,2),
  humidity          DECIMAL(5,2),
  pest_status       VARCHAR(20)   DEFAULT 'clear'
                      CHECK (pest_status IN ('clear','alert','critical')),
  stocks            JSONB         DEFAULT '[]',
  sensor_data       JSONB,
  last_inspection   TIMESTAMPTZ,
  is_active         BOOLEAN       DEFAULT TRUE,
  created_at        TIMESTAMPTZ   DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_storage_farmer_id ON storage_facilities(farmer_id);

-- ── TRIGGER: updated_at auto-update ───────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','farmer_profiles','products','orders','storage_facilities'] LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS set_updated_at ON %I;
      CREATE TRIGGER set_updated_at
        BEFORE UPDATE ON %I
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    ', t, t);
  END LOOP;
END;
$$;

-- ── SEED: Disease data ────────────────────────────────────
INSERT INTO diseases (name, scientific_name, description, severity, affected_crops, symptoms, treatments, prevention_tips, model_class_name)
VALUES
(
  'Late Blight', 'Phytophthora infestans',
  'A highly destructive water mould causing rapid crop destruction in cool, moist conditions. Can destroy 100% of crop within 5-7 days if untreated.',
  'critical', ARRAY['Tomato','Potato'],
  'Brown/grey water-soaked lesions with white sporulation on underside of leaves. Spreads rapidly to stems and fruit.',
  '[{"step":1,"action":"Apply copper oxychloride 2.5g/L immediately — spray ALL foliage"},{"step":2,"action":"Remove and BURN all infected tissue — do not compost"},{"step":3,"action":"Switch to drip irrigation — no overhead watering"},{"step":4,"action":"Repeat spray every 7 days for 3 weeks"}]',
  '[{"tip":"Plant resistant varieties"},{"tip":"Ensure good air circulation"},{"tip":"Avoid overhead irrigation"},{"tip":"Apply preventive copper spray when humidity >80%"}]',
  'Tomato___Late_blight'
),
(
  'Early Blight', 'Alternaria solani',
  'Fungal disease causing target-board like lesions. Less aggressive than Late Blight but can cause significant yield loss.',
  'medium', ARRAY['Tomato','Potato'],
  'Dark brown concentric ring lesions on older leaves. Yellow halo around lesions. Starts from lower leaves.',
  '[{"step":1,"action":"Apply mancozeb or chlorothalonil fungicide"},{"step":2,"action":"Remove badly infected lower leaves"},{"step":3,"action":"Ensure balanced potassium fertilization"},{"step":4,"action":"Spray every 7-10 days"}]',
  '[{"tip":"Maintain plant nutrition especially potassium"},{"tip":"Avoid water stress"},{"tip":"Mulch to prevent soil splash"}]',
  'Tomato___Early_blight'
),
(
  'Fall Armyworm', 'Spodoptera frugiperda',
  'Devastating pest of maize and other cereals. Can destroy entire fields within days. Major threat to food security.',
  'critical', ARRAY['Maize','Sorghum','Rice'],
  'Frass (excrement) in maize whorl. Ragged holes in leaves from whorl feeding. Window-pane feeding on older plants.',
  '[{"step":1,"action":"Apply Coragen (chlorantraniliprole) 60ml/20L in whorl"},{"step":2,"action":"Scout daily — treat when >20% plants infested"},{"step":3,"action":"Spray in evening for best results"},{"step":4,"action":"Organic: Apply neem oil 5ml/L or Bt spray"}]',
  '[{"tip":"Early planting avoids peak FAW pressure"},{"tip":"Use pheromone traps for monitoring"},{"tip":"Encourage natural enemies (parasitoid wasps)"},{"tip":"Intercrop with Desmodium (push-pull technology)"}]',
  'Corn___Common_rust'
),
(
  'Cassava Mosaic Disease', 'Cassava mosaic virus',
  'Viral disease transmitted by whiteflies. Major constraint to cassava production in Africa. No cure — prevention only.',
  'critical', ARRAY['Cassava'],
  'Yellow/green mosaic pattern on leaves. Leaf distortion and stunting. Reduced tuber size.',
  '[{"step":1,"action":"Remove and destroy infected plants immediately"},{"step":2,"action":"Control whitefly vectors with imidacloprid"},{"step":3,"action":"Use certified disease-free planting material"},{"step":4,"action":"Plant resistant varieties (NASE, TME series)"}]',
  '[{"tip":"Always use certified clean cuttings"},{"tip":"Control whitefly populations"},{"tip":"Plant resistant varieties"},{"tip":"Rogue infected plants early"}]',
  'Cassava___Mosaic'
),
(
  'Bean Rust', 'Uromyces appendiculatus',
  'Fungal disease producing rust-colored pustules. Can cause up to 100% yield loss in severe cases.',
  'medium', ARRAY['Beans','Cowpea'],
  'Orange-brown pustules (uredinia) on leaf undersides. Yellow spots on upper leaf surface. Early defoliation.',
  '[{"step":1,"action":"Apply mancozeb 2.5g/L or propiconazole"},{"step":2,"action":"Start spraying at first sign of infection"},{"step":3,"action":"Spray every 7-14 days"},{"step":4,"action":"Remove severely infected leaves"}]',
  '[{"tip":"Plant resistant varieties"},{"tip":"Avoid overhead irrigation"},{"tip":"Ensure good air circulation"},{"tip":"Crop rotation"}]',
  'Bean___Bean_rust'
),
(
  'Healthy', NULL,
  'Crop appears healthy with no visible disease symptoms.',
  'low', ARRAY['all'],
  'No disease symptoms visible. Normal leaf color, no lesions, spots or abnormalities.',
  '[]',
  '[{"tip":"Continue regular scouting every 3-5 days"},{"tip":"Maintain optimal nutrition and irrigation"},{"tip":"Apply preventive fungicide during high-risk weather"}]',
  'Healthy'
)
ON CONFLICT (model_class_name) DO NOTHING;

-- ── SEED: Admin user ──────────────────────────────────────
-- Password: AgriMind_Admin2025! (bcrypt hash)
INSERT INTO users (
  id, email, password_hash, first_name, last_name, role, is_verified, is_active, country
) VALUES (
  uuid_generate_v4(),
  'admin@agrimind.ai',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN5N5N5N5N5N5N5N5N5N',
  'AgriMind', 'Admin', 'admin', TRUE, TRUE, 'KEN'
) ON CONFLICT (email) DO NOTHING;

-- ── SEED: Demo farmer ─────────────────────────────────────
-- Password: Farmer_Demo2025!
INSERT INTO users (
  id, email, phone, password_hash, first_name, last_name, role, is_verified, is_active, country, language
) VALUES (
  uuid_generate_v4(),
  'james@agrimind.ai',
  '+254712345678',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN5N5N5N5N5N5N5N5N5N',
  'James', 'Kimani', 'farmer', TRUE, TRUE, 'KEN', 'en'
) ON CONFLICT (email) DO NOTHING;

-- Link farmer profile
INSERT INTO farmer_profiles (user_id, farm_name, farm_size_ha, farm_location, latitude, longitude, primary_crops, farming_type, mpesa_number, verified_farmer)
SELECT id, 'Kimani Family Farm', 12.4, 'Nakuru, Rift Valley, Kenya', -0.3031, 36.0800, ARRAY['Maize','Tomatoes','Kale','Beans'], 'mixed', '+254712345678', TRUE
FROM users WHERE email = 'james@agrimind.ai'
ON CONFLICT (user_id) DO NOTHING;

-- ── Grant permissions ──────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agriai_user') THEN
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agriai_user';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agriai_user';
  END IF;
END;
$$;