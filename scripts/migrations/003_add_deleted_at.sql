-- Add deleted_at column for soft delete support
-- This enables paranoid mode in Sequelize

-- Users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Detections table
ALTER TABLE detections ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Storage facilities table
ALTER TABLE storage_facilities ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Farmer profiles table (if needed)
ALTER TABLE farmer_profiles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Create indexes for better query performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_deleted_at ON users(deleted_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_detections_deleted_at ON detections(deleted_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_deleted_at ON products(deleted_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_deleted_at ON orders(deleted_at);

-- Add helpful comment
COMMENT ON COLUMN users.deleted_at IS 'Soft delete timestamp - when present, record is considered deleted';
COMMENT ON COLUMN detections.deleted_at IS 'Soft delete timestamp - when present, record is considered deleted';
COMMENT ON COLUMN products.deleted_at IS 'Soft delete timestamp - when present, record is considered deleted';
COMMENT ON COLUMN orders.deleted_at IS 'Soft delete timestamp - when present, record is considered deleted';