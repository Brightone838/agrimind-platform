'use strict';
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// ── USER ──────────────────────────────────────────────────
const User = sequelize.define('User', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  email:       { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
  phone:       { type: DataTypes.STRING(20), unique: true, allowNull: true },
  password_hash: { type: DataTypes.STRING, allowNull: false },
  first_name:  { type: DataTypes.STRING(100), allowNull: false },
  last_name:   { type: DataTypes.STRING(100), allowNull: false },
  role:        { type: DataTypes.ENUM('farmer','buyer','admin','extension_worker'), defaultValue: 'farmer' },
  avatar_url:  { type: DataTypes.TEXT, allowNull: true },
  country:     { type: DataTypes.STRING(3), defaultValue: 'KEN' },
  language:    { type: DataTypes.STRING(10), defaultValue: 'en' },
  is_verified: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_active:   { type: DataTypes.BOOLEAN, defaultValue: true },
  last_login:  { type: DataTypes.DATE, allowNull: true },
  refresh_token_hash: { type: DataTypes.TEXT, allowNull: true },
  verification_token: { type: DataTypes.STRING(64), allowNull: true },
  reset_token: { type: DataTypes.STRING(64), allowNull: true },
  reset_token_expires: { type: DataTypes.DATE, allowNull: true },
  notification_prefs: { type: DataTypes.JSONB, defaultValue: {} },
}, { tableName: 'users' });

// ── FARMER PROFILE ────────────────────────────────────────
const FarmerProfile = sequelize.define('FarmerProfile', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id:      { type: DataTypes.UUID, allowNull: false, unique: true },
  farm_name:    { type: DataTypes.STRING(200), allowNull: true },
  farm_size_ha: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  farm_location:{ type: DataTypes.STRING(255), allowNull: true },
  latitude:     { type: DataTypes.DECIMAL(10,8), allowNull: true },
  longitude:    { type: DataTypes.DECIMAL(11,8), allowNull: true },
  primary_crops:{ type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
  farming_type: { type: DataTypes.ENUM('subsistence','commercial','mixed'), defaultValue: 'mixed' },
  soil_type:    { type: DataTypes.STRING(100), allowNull: true },
  irrigation_type: { type: DataTypes.STRING(100), allowNull: true },
  mpesa_number: { type: DataTypes.STRING(20), allowNull: true },
  bank_account: { type: DataTypes.JSONB, allowNull: true },
  rating:       { type: DataTypes.DECIMAL(3,2), defaultValue: 0 },
  total_reviews:{ type: DataTypes.INTEGER, defaultValue: 0 },
  verified_farmer: { type: DataTypes.BOOLEAN, defaultValue: false },
  bio:          { type: DataTypes.TEXT, allowNull: true },
  total_scans:  { type: DataTypes.INTEGER, defaultValue: 0 },
  total_sales:  { type: DataTypes.DECIMAL(14,2), defaultValue: 0 },
}, { tableName: 'farmer_profiles', paranoid: false });

// ── DISEASE ───────────────────────────────────────────────
const Disease = sequelize.define('Disease', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:         { type: DataTypes.STRING(200), allowNull: false },
  scientific_name: { type: DataTypes.STRING(200), allowNull: true },
  description:  { type: DataTypes.TEXT, allowNull: false },
  severity:     { type: DataTypes.ENUM('low','medium','high','critical'), defaultValue: 'medium' },
  affected_crops: { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
  symptoms:     { type: DataTypes.TEXT, allowNull: true },
  causes:       { type: DataTypes.TEXT, allowNull: true },
  treatments:   { type: DataTypes.JSONB, defaultValue: [] },
  prevention_tips: { type: DataTypes.JSONB, defaultValue: [] },
  favorable_conditions: { type: DataTypes.JSONB, allowNull: true },
  model_class_name: { type: DataTypes.STRING(100), allowNull: true, unique: true },
  image_url:    { type: DataTypes.TEXT, allowNull: true },
  is_active:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'diseases' });

// ── DETECTION ─────────────────────────────────────────────
const Detection = sequelize.define('Detection', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:    { type: DataTypes.UUID, allowNull: false },
  crop_type:    { type: DataTypes.STRING(100), allowNull: false },
  image_url:    { type: DataTypes.TEXT, allowNull: false },
  image_key:    { type: DataTypes.TEXT, allowNull: true },
  status:       { type: DataTypes.ENUM('pending','processing','completed','failed'), defaultValue: 'pending' },
  ai_result:    { type: DataTypes.JSONB, allowNull: true },
  detected_disease_id: { type: DataTypes.UUID, allowNull: true },
  confidence_score: { type: DataTypes.DECIMAL(5,2), allowNull: true },
  all_predictions: { type: DataTypes.JSONB, defaultValue: [] },
  processing_time_ms: { type: DataTypes.INTEGER, allowNull: true },
  model_version:{ type: DataTypes.STRING(50), allowNull: true },
  notes:        { type: DataTypes.TEXT, allowNull: true },
  location:     { type: DataTypes.JSONB, allowNull: true },
  field_id:     { type: DataTypes.UUID, allowNull: true },
  is_confirmed: { type: DataTypes.BOOLEAN, defaultValue: false },
  confirmed_by: { type: DataTypes.UUID, allowNull: true },
}, { tableName: 'detections' });

// ── PRODUCT ───────────────────────────────────────────────
const Product = sequelize.define('Product', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:   { type: DataTypes.UUID, allowNull: false },
  name:        { type: DataTypes.STRING(200), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  category:    { type: DataTypes.ENUM('grains','vegetables','fruits','legumes','tubers','cash_crops','livestock','dairy','other'), allowNull: false },
  crop_type:   { type: DataTypes.STRING(100), allowNull: false },
  price_per_unit: { type: DataTypes.DECIMAL(12,2), allowNull: false },
  currency:    { type: DataTypes.STRING(3), defaultValue: 'KES' },
  unit:        { type: DataTypes.ENUM('kg','ton','bag','bunch','piece','liter','crate','tray'), defaultValue: 'kg' },
  quantity_available: { type: DataTypes.DECIMAL(12,2), allowNull: false, defaultValue: 0 },
  minimum_order: { type: DataTypes.DECIMAL(10,2), defaultValue: 1 },
  images:      { type: DataTypes.ARRAY(DataTypes.TEXT), defaultValue: [] },
  is_organic:  { type: DataTypes.BOOLEAN, defaultValue: false },
  is_active:   { type: DataTypes.BOOLEAN, defaultValue: true },
  harvest_date:{ type: DataTypes.DATE, allowNull: true },
  expiry_date: { type: DataTypes.DATE, allowNull: true },
  location:    { type: DataTypes.STRING(255), allowNull: true },
  delivery_available: { type: DataTypes.BOOLEAN, defaultValue: true },
  pickup_available: { type: DataTypes.BOOLEAN, defaultValue: true },
  views_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  rating:      { type: DataTypes.DECIMAL(3,2), defaultValue: 0 },
  total_reviews: { type: DataTypes.INTEGER, defaultValue: 0 },
  certification: { type: DataTypes.JSONB, allowNull: true },
}, { tableName: 'products' });

// ── ORDER ─────────────────────────────────────────────────
const Order = sequelize.define('Order', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  order_number: { type: DataTypes.STRING(30), unique: true, allowNull: false },
  buyer_id:     { type: DataTypes.UUID, allowNull: false },
  farmer_id:    { type: DataTypes.UUID, allowNull: false },
  product_id:   { type: DataTypes.UUID, allowNull: false },
  quantity:     { type: DataTypes.DECIMAL(12,2), allowNull: false },
  unit_price:   { type: DataTypes.DECIMAL(12,2), allowNull: false },
  total_amount: { type: DataTypes.DECIMAL(14,2), allowNull: false },
  currency:     { type: DataTypes.STRING(3), defaultValue: 'KES' },
  status:       { type: DataTypes.ENUM('pending','confirmed','processing','shipped','delivered','cancelled','refunded'), defaultValue: 'pending' },
  payment_status: { type: DataTypes.ENUM('unpaid','paid','partial','refunded'), defaultValue: 'unpaid' },
  payment_method: { type: DataTypes.STRING(50), allowNull: true },
  delivery_type:{ type: DataTypes.ENUM('delivery','pickup'), defaultValue: 'delivery' },
  delivery_address: { type: DataTypes.JSONB, allowNull: true },
  notes:        { type: DataTypes.TEXT, allowNull: true },
  estimated_delivery: { type: DataTypes.DATE, allowNull: true },
  delivered_at: { type: DataTypes.DATE, allowNull: true },
  platform_fee: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  farmer_payout:{ type: DataTypes.DECIMAL(12,2), allowNull: true },
}, { tableName: 'orders' });

// ── PAYMENT ───────────────────────────────────────────────
const Payment = sequelize.define('Payment', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  order_id:     { type: DataTypes.UUID, allowNull: false },
  user_id:      { type: DataTypes.UUID, allowNull: false },
  amount:       { type: DataTypes.DECIMAL(14,2), allowNull: false },
  currency:     { type: DataTypes.STRING(3), defaultValue: 'KES' },
  gateway:      { type: DataTypes.ENUM('mpesa','stripe','bank_transfer','cash'), allowNull: false },
  gateway_transaction_id: { type: DataTypes.STRING(200), unique: true, allowNull: true },
  gateway_response: { type: DataTypes.JSONB, allowNull: true },
  status:       { type: DataTypes.ENUM('pending','processing','completed','failed','refunded'), defaultValue: 'pending' },
  phone_number: { type: DataTypes.STRING(20), allowNull: true },
  merchant_request_id: { type: DataTypes.STRING(200), allowNull: true },
  completed_at: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'payments', paranoid: false });

// ── NOTIFICATION ──────────────────────────────────────────
const Notification = sequelize.define('Notification', {
  id:       { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id:  { type: DataTypes.UUID, allowNull: false },
  type:     { type: DataTypes.ENUM('disease_alert','weather_alert','pest_alert','order_update','payment','market_price','system','chat'), allowNull: false },
  title:    { type: DataTypes.STRING(200), allowNull: false },
  message:  { type: DataTypes.TEXT, allowNull: false },
  data:     { type: DataTypes.JSONB, allowNull: true },
  is_read:  { type: DataTypes.BOOLEAN, defaultValue: false },
  read_at:  { type: DataTypes.DATE, allowNull: true },
  priority: { type: DataTypes.ENUM('low','medium','high','urgent'), defaultValue: 'medium' },
  channel:  { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: ['in_app'] },
  sent_at:  { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'notifications', paranoid: false, updatedAt: false });

// ── SOIL READING ──────────────────────────────────────────
const SoilReading = sequelize.define('SoilReading', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:    { type: DataTypes.UUID, allowNull: false },
  field_name:   { type: DataTypes.STRING(100), allowNull: true },
  ph:           { type: DataTypes.DECIMAL(4,2), allowNull: true },
  nitrogen:     { type: DataTypes.DECIMAL(8,2), allowNull: true },
  phosphorus:   { type: DataTypes.DECIMAL(8,2), allowNull: true },
  potassium:    { type: DataTypes.DECIMAL(8,2), allowNull: true },
  calcium:      { type: DataTypes.DECIMAL(8,2), allowNull: true },
  magnesium:    { type: DataTypes.DECIMAL(8,2), allowNull: true },
  organic_matter: { type: DataTypes.DECIMAL(6,2), allowNull: true },
  moisture:     { type: DataTypes.DECIMAL(5,2), allowNull: true },
  temperature:  { type: DataTypes.DECIMAL(5,2), allowNull: true },
  ec:           { type: DataTypes.DECIMAL(8,2), allowNull: true },
  ai_recommendations: { type: DataTypes.JSONB, allowNull: true },
  reading_date: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'soil_readings', paranoid: false, updatedAt: false });

// ── STORAGE FACILITY ──────────────────────────────────────
const StorageFacility = sequelize.define('StorageFacility', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:    { type: DataTypes.UUID, allowNull: false },
  name:         { type: DataTypes.STRING(200), allowNull: false },
  location:     { type: DataTypes.STRING(255), allowNull: true },
  capacity_kg:  { type: DataTypes.DECIMAL(14,2), allowNull: false },
  current_stock_kg: { type: DataTypes.DECIMAL(14,2), defaultValue: 0 },
  temperature:  { type: DataTypes.DECIMAL(5,2), allowNull: true },
  humidity:     { type: DataTypes.DECIMAL(5,2), allowNull: true },
  pest_status:  { type: DataTypes.ENUM('clear','alert','critical'), defaultValue: 'clear' },
  stocks:       { type: DataTypes.JSONB, defaultValue: [] },
  sensor_data:  { type: DataTypes.JSONB, allowNull: true },
  last_inspection: { type: DataTypes.DATE, allowNull: true },
  is_active:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'storage_facilities' });

// ── ASSOCIATIONS ──────────────────────────────────────────
User.hasOne(FarmerProfile,   { foreignKey: 'user_id',   as: 'farmerProfile' });
FarmerProfile.belongsTo(User,{ foreignKey: 'user_id',   as: 'user' });
User.hasMany(Detection,      { foreignKey: 'farmer_id', as: 'detections' });
Detection.belongsTo(User,    { foreignKey: 'farmer_id', as: 'farmer' });
Detection.belongsTo(Disease, { foreignKey: 'detected_disease_id', as: 'disease' });
User.hasMany(Product,        { foreignKey: 'farmer_id', as: 'products' });
Product.belongsTo(User,      { foreignKey: 'farmer_id', as: 'farmer' });
Order.belongsTo(User,        { foreignKey: 'buyer_id',  as: 'buyer' });
Order.belongsTo(User,        { foreignKey: 'farmer_id', as: 'farmer' });
Order.belongsTo(Product,     { foreignKey: 'product_id',as: 'product' });
Order.hasMany(Payment,       { foreignKey: 'order_id',  as: 'payments' });
Payment.belongsTo(Order,     { foreignKey: 'order_id',  as: 'order' });
User.hasMany(Notification,   { foreignKey: 'user_id',   as: 'notifications' });
User.hasMany(SoilReading,    { foreignKey: 'farmer_id', as: 'soilReadings' });
User.hasMany(StorageFacility,{ foreignKey: 'farmer_id', as: 'storages' });

module.exports = {
  User, FarmerProfile, Disease, Detection, Product,
  Order, Payment, Notification, SoilReading, StorageFacility,
};