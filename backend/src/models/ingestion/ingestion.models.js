'use strict';
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

// Data Source Model
const DataSource = sequelize.define('DataSource', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    source_type: { type: DataTypes.STRING(50), allowNull: false },
    description: { type: DataTypes.TEXT },
    ingestion_endpoint: { type: DataTypes.TEXT },
    api_key_required: { type: DataTypes.BOOLEAN, defaultValue: false },
    auth_config: { type: DataTypes.JSONB, defaultValue: {} },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    ingestion_frequency_minutes: { type: DataTypes.INTEGER, defaultValue: 60 },
    priority: { type: DataTypes.INTEGER, defaultValue: 5 },
    last_ingestion_at: { type: DataTypes.DATE },
    last_success_at: { type: DataTypes.DATE },
    last_error_at: { type: DataTypes.DATE },
    total_ingested: { type: DataTypes.BIGINT, defaultValue: 0 },
    total_failed: { type: DataTypes.BIGINT, defaultValue: 0 },
    config: { type: DataTypes.JSONB, defaultValue: {} }
}, { tableName: 'data_sources', timestamps: true });

// Raw Payload Model (Core Ingestion Bus)
const RawPayload = sequelize.define('RawPayload', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_id: { type: DataTypes.STRING(100), allowNull: false },
    source_record_id: { type: DataTypes.STRING(255) },
    raw_payload: { type: DataTypes.JSONB, allowNull: false },
    payload_hash: { type: DataTypes.STRING(64) },
    received_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    status: { 
        type: DataTypes.ENUM('pending', 'validating', 'processing', 'completed', 'failed', 'duplicate'),
        defaultValue: 'pending' 
    },
    validation_errors: { type: DataTypes.JSONB },
    pipeline_step: { 
        type: DataTypes.ENUM('collect', 'validate', 'clean', 'normalize', 'geo_tag', 'route', 'store'),
        defaultValue: 'collect' 
    },
    pipeline_step_error_msg: { type: DataTypes.TEXT },
    retry_count: { type: DataTypes.INTEGER, defaultValue: 0 },
    max_retries: { type: DataTypes.INTEGER, defaultValue: 3 },
    processed_at: { type: DataTypes.DATE },
    processing_time_ms: { type: DataTypes.INTEGER },
    geo_tag: { type: DataTypes.JSONB },
    metadata: { type: DataTypes.JSONB },
    ingested_by: { type: DataTypes.STRING(100) }
}, { tableName: 'raw_payload', timestamps: true, updatedAt: false });

// Data Quality Rule Model
const DataQualityRule = sequelize.define('DataQualityRule', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_type: { type: DataTypes.STRING(50), allowNull: false },
    field_path: { type: DataTypes.TEXT, allowNull: false },
    rule_type: { type: DataTypes.ENUM('required', 'range', 'pattern', 'enum', 'custom'), allowNull: false },
    rule_value: { type: DataTypes.JSONB, allowNull: false },
    error_message: { type: DataTypes.TEXT, allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    priority: { type: DataTypes.INTEGER, defaultValue: 5 }
}, { tableName: 'data_quality_rules', timestamps: true });

// Ingestion Log Model
const IngestionLog = sequelize.define('IngestionLog', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_id: { type: DataTypes.STRING(100) },
    payload_id: { type: DataTypes.UUID },
    event_type: { type: DataTypes.STRING(50), allowNull: false },
    message: { type: DataTypes.TEXT },
    details: { type: DataTypes.JSONB }
}, { tableName: 'ingestion_logs', timestamps: true, updatedAt: false });

// Processed Data Models
const WeatherReading = sequelize.define('WeatherReading', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_payload_id: { type: DataTypes.UUID },
    temperature_c: { type: DataTypes.DECIMAL(5,2) },
    humidity_pct: { type: DataTypes.DECIMAL(5,2) },
    wind_speed_kmh: { type: DataTypes.DECIMAL(6,2) },
    rainfall_mm: { type: DataTypes.DECIMAL(8,2) },
    pressure_hpa: { type: DataTypes.DECIMAL(8,2) },
    description: { type: DataTypes.TEXT },
    city: { type: DataTypes.STRING(100) },
    county: { type: DataTypes.STRING(100) },
    latitude: { type: DataTypes.DECIMAL(10,8) },
    longitude: { type: DataTypes.DECIMAL(11,8) },
    recorded_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'weather_readings', timestamps: true, updatedAt: false });

const SensorReadingProcessed = sequelize.define('SensorReadingProcessed', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_payload_id: { type: DataTypes.UUID },
    device_id: { type: DataTypes.UUID },
    farmer_id: { type: DataTypes.UUID },
    soil_moisture_pct: { type: DataTypes.DECIMAL(5,2) },
    soil_temperature_c: { type: DataTypes.DECIMAL(5,2) },
    soil_ph: { type: DataTypes.DECIMAL(4,2) },
    ec_us_per_cm: { type: DataTypes.DECIMAL(8,2) },
    nitrogen_ppm: { type: DataTypes.DECIMAL(8,2) },
    phosphorus_ppm: { type: DataTypes.DECIMAL(8,2) },
    potassium_ppm: { type: DataTypes.DECIMAL(8,2) },
    air_temperature_c: { type: DataTypes.DECIMAL(5,2) },
    air_humidity_pct: { type: DataTypes.DECIMAL(5,2) },
    recorded_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'sensor_readings_processed', timestamps: true, updatedAt: false });

const MarketPriceProcessed = sequelize.define('MarketPriceProcessed', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    source_payload_id: { type: DataTypes.UUID },
    crop_type: { type: DataTypes.STRING(100), allowNull: false },
    market_name: { type: DataTypes.STRING(100), allowNull: false },
    county: { type: DataTypes.STRING(100) },
    price_kes_per_unit: { type: DataTypes.DECIMAL(12,2), allowNull: false },
    unit: { type: DataTypes.STRING(20), defaultValue: 'kg' },
    quality_grade: { type: DataTypes.STRING(5) },
    recorded_date: { type: DataTypes.DATEONLY, allowNull: false }
}, { tableName: 'market_prices_processed', timestamps: true, updatedAt: false });

// Associations
RawPayload.hasMany(IngestionLog, { foreignKey: 'payload_id', as: 'logs' });
IngestionLog.belongsTo(RawPayload, { foreignKey: 'payload_id', as: 'payload' });

module.exports = {
    DataSource,
    RawPayload,
    DataQualityRule,
    IngestionLog,
    WeatherReading,
    SensorReadingProcessed,
    MarketPriceProcessed
};