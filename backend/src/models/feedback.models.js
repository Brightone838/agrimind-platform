'use strict';
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Intervention Record Model
const InterventionRecord = sequelize.define('InterventionRecord', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    decision_id: { type: DataTypes.STRING(100) },
    detection_id: { type: DataTypes.UUID },
    type: { type: DataTypes.ENUM('disease', 'pest', 'irrigation', 'fertilizer', 'harvest', 'market'), allowNull: false },
    recommendation: { type: DataTypes.TEXT, allowNull: false },
    crop_type: { type: DataTypes.STRING(100) },
    field_name: { type: DataTypes.STRING(100) },
    ai_confidence_at_recommendation: { type: DataTypes.INTEGER },
    recommended_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    follow_up_due: { type: DataTypes.DATE },
    outcome_status: { type: DataTypes.ENUM('pending', 'success', 'partial', 'failed'), defaultValue: 'pending' },
    was_followed: { type: DataTypes.BOOLEAN },
    partially_followed: { type: DataTypes.BOOLEAN },
    reason_not_followed: { type: DataTypes.TEXT },
    outcome_notes: { type: DataTypes.TEXT },
    disease_resolved: { type: DataTypes.BOOLEAN },
    yield_change_pct: { type: DataTypes.INTEGER },
    cost_of_action_kes: { type: DataTypes.DECIMAL(12,2) },
    revenue_impact_kes: { type: DataTypes.DECIMAL(12,2) },
    water_saved_liters: { type: DataTypes.INTEGER },
    feedback_score: { type: DataTypes.INTEGER },
    feedback_text: { type: DataTypes.TEXT },
    ai_was_correct: { type: DataTypes.BOOLEAN },
    actioned_at: { type: DataTypes.DATE },
    outcome_recorded_at: { type: DataTypes.DATE },
}, { tableName: 'intervention_records', timestamps: true, underscored: true });

// Farm Outcome Model
const FarmOutcome = sequelize.define('FarmOutcome', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    outcome_type: { type: DataTypes.STRING(50), allowNull: false },
    metric_name: { type: DataTypes.STRING(100), allowNull: false },
    metric_value: { type: DataTypes.DECIMAL(12,2), allowNull: false },
    unit: { type: DataTypes.STRING(20) },
    recorded_by: { type: DataTypes.STRING(50), defaultValue: 'farmer' },
    recorded_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'farm_outcomes', timestamps: true, underscored: true });

// Crop Yield Record Model
const CropYieldRecord = sequelize.define('CropYieldRecord', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    crop_type: { type: DataTypes.STRING(100), allowNull: false },
    variety: { type: DataTypes.STRING(100) },
    season: { type: DataTypes.STRING(50) },
    year: { type: DataTypes.INTEGER, allowNull: false },
    area_ha: { type: DataTypes.DECIMAL(10,2), allowNull: false },
    yield_kg: { type: DataTypes.DECIMAL(12,2) },
    yield_kg_per_ha: { type: DataTypes.DECIMAL(10,2) },
    revenue_kes: { type: DataTypes.DECIMAL(14,2) },
    input_cost_kes: { type: DataTypes.DECIMAL(14,2) },
    profit_kes: { type: DataTypes.DECIMAL(14,2) },
    notes: { type: DataTypes.TEXT },
    ai_assisted: { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'crop_yield_records', timestamps: true, underscored: true });

// Community Disease Report Model
const CommunityDiseaseReport = sequelize.define('CommunityDiseaseReport', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    reporter_id: { type: DataTypes.UUID, allowNull: false },
    county: { type: DataTypes.STRING(100), allowNull: false },
    sub_county: { type: DataTypes.STRING(100) },
    latitude: { type: DataTypes.DECIMAL(10,8) },
    longitude: { type: DataTypes.DECIMAL(11,8) },
    crop_type: { type: DataTypes.STRING(100), allowNull: false },
    disease_name: { type: DataTypes.STRING(200), allowNull: false },
    severity: { type: DataTypes.ENUM('low', 'medium', 'high', 'critical'), defaultValue: 'medium' },
    affected_area_ha: { type: DataTypes.DECIMAL(10,2) },
    description: { type: DataTypes.TEXT },
    images: { type: DataTypes.ARRAY(DataTypes.TEXT), defaultValue: [] },
    is_verified: { type: DataTypes.BOOLEAN, defaultValue: false },
    verified_by: { type: DataTypes.UUID },
    alert_sent: { type: DataTypes.BOOLEAN, defaultValue: false },
    nearby_farmers_alerted: { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'community_disease_reports', timestamps: true, underscored: true });

// Farmer Group Model
const FarmerGroup = sequelize.define('FarmerGroup', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT },
    type: { type: DataTypes.ENUM('cooperative', 'self_help', 'farmer_group'), defaultValue: 'farmer_group' },
    county: { type: DataTypes.STRING(100) },
    leader_id: { type: DataTypes.UUID, allowNull: false },
    member_count: { type: DataTypes.INTEGER, defaultValue: 1 },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'farmer_groups', timestamps: true, underscored: true });

// Farmer Group Member Model
const FarmerGroupMember = sequelize.define('FarmerGroupMember', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    group_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    role: { type: DataTypes.ENUM('member', 'leader'), defaultValue: 'member' },
    joined_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'farmer_group_members', timestamps: false, underscored: true });

// Associations
FarmerGroup.hasMany(FarmerGroupMember, { foreignKey: 'group_id', as: 'members' });
FarmerGroupMember.belongsTo(FarmerGroup, { foreignKey: 'group_id', as: 'group' });

module.exports = {
    InterventionRecord,
    FarmOutcome,
    CropYieldRecord,
    CommunityDiseaseReport,
    FarmerGroup,
    FarmerGroupMember,
};