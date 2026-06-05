'use strict';
/**
 * LAYER 1: RESEARCH SERVICE
 * Academic research papers ingestion and RAG pipeline
 */
const { get, set } = require('../../config/redis');
const { sequelize } = require('../../config/database');
const logger = require('../../utils/logger');

class ResearchService {
    constructor() {
        this.researchSources = [
            'CGIAR', 'ICRAF', 'CIMMYT', 'ILRI', 'KALRO', 'FAO', 'World Bank'
        ];
    }

    async searchPapers(query, filters = {}) {
        const cacheKey = `research:search:${query}:${JSON.stringify(filters)}`;
        const cached = await get(cacheKey);
        if (cached) return cached;

        let sql = `
            SELECT id, title, authors, publication_date, journal, category,
                   crop_types, disease_types, key_findings, recommendations, confidence_score
            FROM research_papers
            WHERE (title ILIKE $1 OR abstract ILIKE $1)
        `;
        const params = [`%${query}%`];

        if (filters.category) {
            params.push(filters.category);
            sql += ` AND category = $${params.length}`;
        }
        if (filters.crop_type) {
            params.push(filters.crop_type);
            sql += ` AND $${params.length} = ANY(crop_types)`;
        }
        if (filters.min_confidence) {
            params.push(filters.min_confidence);
            sql += ` AND confidence_score >= $${params.length}`;
        }

        sql += ` ORDER BY confidence_score DESC, publication_date DESC LIMIT 20`;

        const papers = await sequelize.query(sql, { 
            replacements: params, 
            type: sequelize.QueryTypes.SELECT 
        });

        await set(cacheKey, papers, 3600);
        return papers;
    }

    async ingestPaper(paperData) {
        const result = await sequelize.query(`
            INSERT INTO research_papers (
                title, authors, abstract, publication_date, journal, doi, url,
                category, crop_types, disease_types, key_findings, recommendations,
                confidence_score, is_verified
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
            ON CONFLICT (doi) DO UPDATE SET
                title = EXCLUDED.title,
                abstract = EXCLUDED.abstract,
                key_findings = EXCLUDED.key_findings,
                updated_at = NOW()
            RETURNING id
        `, {
            replacements: [
                paperData.title, paperData.authors, paperData.abstract, paperData.publication_date,
                paperData.journal, paperData.doi, paperData.url, paperData.category,
                paperData.crop_types || [], paperData.disease_types || [],
                paperData.key_findings, paperData.recommendations,
                paperData.confidence_score || 50, paperData.is_verified || false
            ]
        });

        logger.info(`Research paper ingested: ${paperData.title}`);
        return { id: result[0][0].id };
    }

    async getPapersByCrop(cropType, limit = 10) {
        const papers = await sequelize.query(`
            SELECT title, authors, publication_date, journal, key_findings, recommendations, confidence_score
            FROM research_papers
            WHERE $1 = ANY(crop_types) AND is_verified = true
            ORDER BY confidence_score DESC
            LIMIT $2
        `, { replacements: [cropType, limit], type: sequelize.QueryTypes.SELECT });
        
        return papers;
    }

    async getPapersByDisease(diseaseName, limit = 10) {
        const papers = await sequelize.query(`
            SELECT title, authors, publication_date, journal, key_findings, recommendations, confidence_score
            FROM research_papers
            WHERE $1 = ANY(disease_types) AND is_verified = true
            ORDER BY confidence_score DESC
            LIMIT $2
        `, { replacements: [diseaseName, limit], type: sequelize.QueryTypes.SELECT });
        
        return papers;
    }

    async getVerifiedRecommendations(cropType, diseaseType = null) {
        let sql = `
            SELECT recommendations, confidence_score, source, publication_date
            FROM research_papers
            WHERE $1 = ANY(crop_types) AND is_verified = true AND confidence_score >= 70
        `;
        const params = [cropType];
        
        if (diseaseType) {
            params.push(diseaseType);
            sql += ` AND $2 = ANY(disease_types)`;
        }
        
        sql += ` ORDER BY confidence_score DESC, publication_date DESC LIMIT 5`;
        
        const recommendations = await sequelize.query(sql, { 
            replacements: params, 
            type: sequelize.QueryTypes.SELECT 
        });
        
        return recommendations;
    }
}

module.exports = new ResearchService();