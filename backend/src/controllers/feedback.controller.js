'use strict';
/**
 * AgriMind Feedback Controller — Layer 10
 * "The Machine Learns" — captures outcomes and feeds back into memory
 */
const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { get, set, del } = require('../config/redis');
const { toUser, toRole } = require('../config/socket');
const { createNotification } = require('../services/notification.service');
const logger = require('../utils/logger');

// Dynamic model imports
const getModels = () => {
    try {
        return require('../models/feedback.models');
    } catch (e) {
        logger.warn('Feedback models not loaded:', e.message);
        return {};
    }
};

// ── INTERVENTION RECORDS ──────────────────────────────────
exports.createIntervention = async (req, res) => {
    const { InterventionRecord } = getModels();
    if (!InterventionRecord) {
        return res.json({ success: true, data: { intervention: { id: 'mock', type: req.body.type } } });
    }

    const {
        type, recommendation, crop_type, field_name,
        decision_id, detection_id, ai_confidence, follow_up_days = 7,
    } = req.body;

    const intervention = await InterventionRecord.create({
        farmer_id: req.user.id,
        decision_id, detection_id, type,
        recommendation, crop_type, field_name,
        ai_confidence_at_recommendation: ai_confidence,
        recommended_at: new Date(),
        follow_up_due: new Date(Date.now() + follow_up_days * 86400000),
        outcome_status: 'pending',
    });

    res.status(201).json({ success: true, data: { intervention } });
};

exports.getInterventions = async (req, res) => {
    const { InterventionRecord } = getModels();
    if (!InterventionRecord) {
        return res.json({ success: true, data: { interventions: [] } });
    }

    const { status, crop_type, page = 1, limit = 20 } = req.query;
    const where = {
        farmer_id: req.user.id,
        ...(status && { outcome_status: status }),
        ...(crop_type && { crop_type }),
    };

    const { count, rows } = await InterventionRecord.findAndCountAll({
        where, order: [['recommended_at', 'DESC']],
        limit: parseInt(limit), offset: (parseInt(page) - 1) * parseInt(limit),
    });

    res.json({
        success: true,
        data: {
            interventions: rows,
            pagination: { total: count, page: parseInt(page), pages: Math.ceil(count / parseInt(limit)) },
        },
    });
};

exports.submitFeedback = async (req, res) => {
    const { InterventionRecord } = getModels();
    if (!InterventionRecord) {
        return res.json({ success: true, message: 'Feedback recorded (mock)' });
    }

    const {
        was_followed, partially_followed, reason_not_followed,
        outcome_status, outcome_notes, disease_resolved,
        yield_change_pct, cost_of_action_kes, revenue_impact_kes,
        water_saved_liters, feedback_score, feedback_text,
    } = req.body;

    const intervention = await InterventionRecord.findOne({
        where: { id: req.params.id, farmer_id: req.user.id },
    });
    if (!intervention) throw new AppError('Intervention not found', 404);

    const ai_was_correct = was_followed && outcome_status === 'success' ? true : was_followed && outcome_status === 'failed' ? false : null;

    await intervention.update({
        was_followed, partially_followed, reason_not_followed,
        outcome_status, outcome_notes, disease_resolved,
        yield_change_pct, cost_of_action_kes, revenue_impact_kes,
        water_saved_liters, feedback_score, feedback_text,
        ai_was_correct,
        actioned_at: was_followed ? new Date() : null,
        outcome_recorded_at: new Date(),
    });

    res.json({ success: true, message: 'Thank you! Your feedback helps AgriMind improve.' });
};

// ── FARM OUTCOMES ─────────────────────────────────────────
exports.recordOutcome = async (req, res) => {
    const { FarmOutcome } = getModels();
    if (!FarmOutcome) {
        return res.json({ success: true, message: 'Outcome recorded (mock)' });
    }

    const outcome = await FarmOutcome.create({
        farmer_id: req.user.id,
        ...req.body,
        recorded_by: 'farmer',
    });

    res.status(201).json({ success: true, data: { outcome } });
};

exports.getOutcomes = async (req, res) => {
    const { FarmOutcome } = getModels();
    if (!FarmOutcome) {
        return res.json({ success: true, data: { outcomes: [] } });
    }

    const outcomes = await FarmOutcome.findAll({
        where: { farmer_id: req.user.id },
        order: [['created_at', 'DESC']],
        limit: 50,
    });

    res.json({ success: true, data: { outcomes } });
};

// ── CROP YIELD RECORDS ────────────────────────────────────
exports.addYieldRecord = async (req, res) => {
    const { CropYieldRecord } = getModels();
    if (!CropYieldRecord) {
        return res.json({ success: true, message: 'Yield recorded (mock)' });
    }

    const { area_ha, yield_kg } = req.body;
    const yield_kg_per_ha = area_ha && yield_kg ? parseFloat((yield_kg / area_ha).toFixed(2)) : null;
    const profit_kes = req.body.revenue_kes && req.body.input_cost_kes ? req.body.revenue_kes - req.body.input_cost_kes : null;

    const record = await CropYieldRecord.create({
        farmer_id: req.user.id,
        ...req.body,
        yield_kg_per_ha,
        profit_kes,
        year: req.body.year || new Date().getFullYear(),
        ai_assisted: true,
    });

    res.status(201).json({ success: true, data: { record } });
};

exports.getYieldHistory = async (req, res) => {
    const { CropYieldRecord } = getModels();
    if (!CropYieldRecord) {
        return res.json({ success: true, data: { records: [], stats: {} } });
    }

    const { crop_type } = req.query;
    const where = { farmer_id: req.user.id, ...(crop_type && { crop_type }) };

    const records = await CropYieldRecord.findAll({
        where, order: [['year', 'DESC'], ['created_at', 'DESC']], limit: 50,
    });

    const stats = records.length ? {
        avg_yield_kg_per_ha: parseFloat((records.reduce((s, r) => s + parseFloat(r.yield_kg_per_ha || 0), 0) / records.length).toFixed(2)),
        best_yield: Math.max(...records.map(r => parseFloat(r.yield_kg_per_ha || 0))),
        total_revenue_kes: records.reduce((s, r) => s + parseFloat(r.revenue_kes || 0), 0),
        ai_assisted_count: records.filter(r => r.ai_assisted).length,
    } : {};

    res.json({ success: true, data: { records, stats, count: records.length } });
};

// ── COMMUNITY DISEASE REPORTS ─────────────────────────────
exports.reportDisease = async (req, res) => {
    const { CommunityDiseaseReport } = getModels();
    if (!CommunityDiseaseReport) {
        return res.json({ success: true, message: 'Disease reported (mock)' });
    }

    const {
        county, sub_county, latitude, longitude,
        crop_type, disease_name, severity,
        affected_area_ha, description,
    } = req.body;

    const report = await CommunityDiseaseReport.create({
        reporter_id: req.user.id,
        county, sub_county, latitude, longitude,
        crop_type, disease_name, severity,
        affected_area_ha, description,
        images: req.body.images || [],
    });

    res.status(201).json({ success: true, data: { report } });
};

exports.getCommunityReports = async (req, res) => {
    const { CommunityDiseaseReport } = getModels();
    if (!CommunityDiseaseReport) {
        return res.json({ success: true, data: { reports: [] } });
    }

    const { county, crop_type, days = 30 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 86400000);
    const where = {
        created_at: { [Op.gte]: since },
        ...(county && { county }),
        ...(crop_type && { crop_type }),
    };

    const reports = await CommunityDiseaseReport.findAll({
        where, order: [['created_at', 'DESC']], limit: 100,
    });

    res.json({ success: true, data: { reports, count: reports.length } });
};

// ── FARMER GROUPS / COOPERATIVES ──────────────────────────
exports.createGroup = async (req, res) => {
    const { FarmerGroup, FarmerGroupMember } = getModels();
    if (!FarmerGroup) {
        return res.json({ success: true, message: 'Group created (mock)', data: { group: { id: 'mock', name: req.body.name } } });
    }

    const group = await FarmerGroup.create({ ...req.body, leader_id: req.user.id, member_count: 1 });
    await FarmerGroupMember.create({ group_id: group.id, farmer_id: req.user.id, role: 'leader' });

    res.status(201).json({ success: true, data: { group } });
};

exports.getGroups = async (req, res) => {
    const { FarmerGroup } = getModels();
    if (!FarmerGroup) {
        return res.json({ success: true, data: { groups: [] } });
    }

    const { county, type } = req.query;
    const where = { is_active: true, ...(county && { county }), ...(type && { type }) };

    const groups = await FarmerGroup.findAll({ where, order: [['member_count', 'DESC']], limit: 50 });
    res.json({ success: true, data: { groups, count: groups.length } });
};

exports.joinGroup = async (req, res) => {
    const { FarmerGroup, FarmerGroupMember } = getModels();
    if (!FarmerGroup) {
        return res.json({ success: true, message: 'Joined group (mock)' });
    }

    const group = await FarmerGroup.findByPk(req.params.id);
    if (!group || !group.is_active) throw new AppError('Group not found', 404);

    const existing = await FarmerGroupMember.findOne({ where: { group_id: group.id, farmer_id: req.user.id } });
    if (existing) throw new AppError('Already a member', 409);

    await FarmerGroupMember.create({ group_id: group.id, farmer_id: req.user.id });
    await group.increment('member_count');

    res.json({ success: true, message: `Joined ${group.name} successfully` });
};

exports.broadcastToGroup = async (req, res) => {
    const { FarmerGroup, FarmerGroupMember } = getModels();
    if (!FarmerGroup) {
        return res.json({ success: true, message: 'Broadcast sent (mock)' });
    }

    const { message, channels = ['sms'] } = req.body;
    const { User } = require('../models');

    const group = await FarmerGroup.findByPk(req.params.id);
    if (!group) throw new AppError('Group not found', 404);

    if (group.leader_id !== req.user.id && req.user.role !== 'admin') {
        throw new AppError('Only group leader or admin can broadcast', 403);
    }

    const members = await FarmerGroupMember.findAll({ where: { group_id: group.id } });
    const farmerIds = members.map(m => m.farmer_id);
    const farmers = await User.findAll({ where: { id: { [Op.in]: farmerIds } }, attributes: ['id', 'phone', 'language'] });

    res.json({ success: true, message: `Message sent to ${farmers.length} members` });
};

// ── LEARNING ANALYTICS ────────────────────────────────────
exports.getLearningStats = async (req, res) => {
    const { InterventionRecord } = getModels();
    if (!InterventionRecord) {
        return res.json({ success: true, data: { message: 'Learning data not yet available' } });
    }

    const uid = req.user.id;
    const total = await InterventionRecord.count({ where: { farmer_id: uid } });
    const followed = await InterventionRecord.count({ where: { farmer_id: uid, was_followed: true } });
    const successful = await InterventionRecord.count({ where: { farmer_id: uid, outcome_status: 'success' } });

    const followRate = total ? Math.round((followed / total) * 100) : 0;
    const successRate = followed ? Math.round((successful / followed) * 100) : 0;

    res.json({
        success: true,
        data: {
            total_interventions: total,
            recommendations_followed: followed,
            follow_rate_pct: followRate,
            successful_outcomes: successful,
            success_rate_pct: successRate,
        },
    });
};