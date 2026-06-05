'use strict';
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SensorDevice = sequelize.define('SensorDevice', {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:      { type: DataTypes.UUID, allowNull: false },
  device_uid:     { type: DataTypes.STRING(64), allowNull: false, unique: true },
  name:           { type: DataTypes.STRING(200), allowNull: false },
  type:           { type: DataTypes.ENUM('soil_moisture','soil_ph','temperature_humidity','npk','ec_conductivity','light','co2','water_flow','weather_station','multi_sensor'), allowNull: false },
  field_name:     { type: DataTypes.STRING(100), allowNull: true },
  latitude:       { type: DataTypes.DECIMAL(10,8), allowNull: true },
  longitude:      { type: DataTypes.DECIMAL(11,8), allowNull: true },
  firmware_version: { type: DataTypes.STRING(20), allowNull: true },
  battery_level:  { type: DataTypes.SMALLINT, allowNull: true },
  signal_strength:{ type: DataTypes.SMALLINT, allowNull: true },
  is_active:      { type: DataTypes.BOOLEAN, defaultValue: true },
  is_online:      { type: DataTypes.BOOLEAN, defaultValue: false },
  last_seen:      { type: DataTypes.DATE, allowNull: true },
  calibration:    { type: DataTypes.JSONB, defaultValue: {} },
  config:         { type: DataTypes.JSONB, defaultValue: {} },
  alert_thresholds: { type: DataTypes.JSONB, defaultValue: { soil_moisture:{min:30,max:80}, temperature:{min:10,max:38}, humidity:{min:40,max:90}, ph:{min:5.5,max:7.5} } },
}, { tableName: 'sensor_devices' });

const SensorReading = sequelize.define('SensorReading', {
  id:               { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  device_id:        { type: DataTypes.UUID, allowNull: false },
  farmer_id:        { type: DataTypes.UUID, allowNull: false },
  soil_moisture:    { type: DataTypes.DECIMAL(5,2) },
  soil_temperature: { type: DataTypes.DECIMAL(5,2) },
  soil_ph:          { type: DataTypes.DECIMAL(4,2) },
  ec:               { type: DataTypes.DECIMAL(8,2) },
  nitrogen:         { type: DataTypes.DECIMAL(8,2) },
  phosphorus:       { type: DataTypes.DECIMAL(8,2) },
  potassium:        { type: DataTypes.DECIMAL(8,2) },
  calcium:          { type: DataTypes.DECIMAL(8,2) },
  magnesium:        { type: DataTypes.DECIMAL(8,2) },
  organic_matter:   { type: DataTypes.DECIMAL(5,2) },
  air_temperature:  { type: DataTypes.DECIMAL(5,2) },
  air_humidity:     { type: DataTypes.DECIMAL(5,2) },
  air_pressure:     { type: DataTypes.DECIMAL(8,2) },
  wind_speed:       { type: DataTypes.DECIMAL(6,2) },
  wind_direction:   { type: DataTypes.SMALLINT },
  rainfall:         { type: DataTypes.DECIMAL(6,2) },
  uv_index:         { type: DataTypes.DECIMAL(4,2) },
  light_lux:        { type: DataTypes.INTEGER },
  co2_ppm:          { type: DataTypes.INTEGER },
  water_flow_lpm:   { type: DataTypes.DECIMAL(8,2) },
  water_level_pct:  { type: DataTypes.DECIMAL(5,2) },
  vpd:              { type: DataTypes.DECIMAL(5,3) },
  heat_index:       { type: DataTypes.DECIMAL(5,2) },
  dew_point:        { type: DataTypes.DECIMAL(5,2) },
  raw_payload:      { type: DataTypes.JSONB },
  battery_at_read:  { type: DataTypes.SMALLINT },
  recorded_at:      { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'sensor_readings', timestamps: false });

const AIFarmDecision = sequelize.define('AIFarmDecision', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:       { type: DataTypes.UUID, allowNull: false },
  device_id:       { type: DataTypes.UUID },
  reading_id:      { type: DataTypes.UUID },
  decision_type:   { type: DataTypes.ENUM('irrigation','fertilization','pesticide','soil_correction','planting_advice','harvest_alert','disease_risk','climate_response','full_analysis') },
  priority:        { type: DataTypes.ENUM('low','medium','high','critical'), defaultValue: 'medium' },
  status:          { type: DataTypes.ENUM('active','acknowledged','dismissed','resolved'), defaultValue: 'active' },
  sensor_snapshot: { type: DataTypes.JSONB, allowNull: false },
  weather_snapshot:{ type: DataTypes.JSONB },
  summary:         { type: DataTypes.TEXT, allowNull: false },
  actions:         { type: DataTypes.JSONB, defaultValue: [] },
  crop_suitability:{ type: DataTypes.JSONB, defaultValue: [] },
  risk_scores:     { type: DataTypes.JSONB, defaultValue: {} },
  confidence:      { type: DataTypes.DECIMAL(5,2) },
  model_version:   { type: DataTypes.STRING(20) },
  irrigation_needed: { type: DataTypes.BOOLEAN },
  water_quantity_liters: { type: DataTypes.DECIMAL(10,2) },
  irrigation_duration_min: { type: DataTypes.INTEGER },
  irrigation_timing: { type: DataTypes.STRING(50) },
  farmer_feedback: { type: DataTypes.STRING(20) },
  resolved_at:     { type: DataTypes.DATE },
}, { tableName: 'ai_farm_decisions', updatedAt: false });

const IrrigationSchedule = sequelize.define('IrrigationSchedule', {
  id:               { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:        { type: DataTypes.UUID, allowNull: false },
  field_name:       { type: DataTypes.STRING(100) },
  device_id:        { type: DataTypes.UUID },
  schedule_type:    { type: DataTypes.ENUM('ai_recommended','manual','fixed'), defaultValue: 'ai_recommended' },
  is_active:        { type: DataTypes.BOOLEAN, defaultValue: true },
  cron_expression:  { type: DataTypes.STRING(50) },
  next_run:         { type: DataTypes.DATE },
  last_run:         { type: DataTypes.DATE },
  duration_minutes: { type: DataTypes.INTEGER, defaultValue: 30 },
  water_quantity_liters: { type: DataTypes.DECIMAL(10,2) },
  trigger_conditions: { type: DataTypes.JSONB, defaultValue: {} },
  override_active:  { type: DataTypes.BOOLEAN, defaultValue: false },
  total_runs:       { type: DataTypes.INTEGER, defaultValue: 0 },
  total_water_used_liters: { type: DataTypes.DECIMAL(12,2), defaultValue: 0 },
}, { tableName: 'irrigation_schedules' });

const CropSuitabilityAnalysis = sequelize.define('CropSuitabilityAnalysis', {
  id:                 { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:          { type: DataTypes.UUID, allowNull: false },
  field_name:         { type: DataTypes.STRING(100) },
  input_data:         { type: DataTypes.JSONB, allowNull: false },
  results:            { type: DataTypes.JSONB, allowNull: false },
  top_recommendation: { type: DataTypes.STRING(100) },
  ai_narrative:       { type: DataTypes.TEXT },
  valid_until:        { type: DataTypes.DATE },
}, { tableName: 'crop_suitability_analyses', updatedAt: false });

const PestTrapEvent = sequelize.define('PestTrapEvent', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  farmer_id:       { type: DataTypes.UUID, allowNull: false },
  device_id:       { type: DataTypes.UUID },
  pest_detected:   { type: DataTypes.STRING(100) },
  count:           { type: DataTypes.INTEGER, defaultValue: 0 },
  severity:        { type: DataTypes.ENUM('low','medium','high','critical'), defaultValue: 'low' },
  image_url:       { type: DataTypes.TEXT },
  ai_confidence:   { type: DataTypes.DECIMAL(5,2) },
  recommendations: { type: DataTypes.JSONB, defaultValue: [] },
  recorded_at:     { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'pest_trap_events', timestamps: false });

SensorDevice.hasMany(SensorReading,  { foreignKey: 'device_id', as: 'readings' });
SensorReading.belongsTo(SensorDevice,{ foreignKey: 'device_id', as: 'device' });
AIFarmDecision.belongsTo(SensorDevice,  { foreignKey: 'device_id',  as: 'device' });
AIFarmDecision.belongsTo(SensorReading, { foreignKey: 'reading_id', as: 'reading' });

module.exports = { SensorDevice, SensorReading, AIFarmDecision, IrrigationSchedule, CropSuitabilityAnalysis, PestTrapEvent };