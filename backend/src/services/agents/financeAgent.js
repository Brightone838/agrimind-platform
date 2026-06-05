'use strict';
/**
 * Finance Agent — Layer 5 Specialist Agent
 * Provides financial analysis, ROI calculations,
 * credit scoring, insurance recommendations, and input cost guidance
 */
const { get, set } = require('../../config/redis');

const INPUT_COSTS = {
  maize: {
    seeds_per_ha_kes:     2400,
    fertilizer_per_ha_kes:8000,
    pesticide_per_ha_kes: 3000,
    labor_per_ha_kes:     5000,
    irrigation_per_ha_kes:2000,
    total_per_ha_kes:     20400,
  },
  tomato: {
    seeds_per_ha_kes:     12000,
    fertilizer_per_ha_kes:15000,
    pesticide_per_ha_kes: 18000,
    labor_per_ha_kes:     20000,
    irrigation_per_ha_kes:8000,
    total_per_ha_kes:     73000,
  },
  beans: {
    seeds_per_ha_kes:     3000,
    fertilizer_per_ha_kes:5000,
    pesticide_per_ha_kes: 1500,
    labor_per_ha_kes:     4000,
    irrigation_per_ha_kes:1500,
    total_per_ha_kes:     15000,
  },
  kale: {
    seeds_per_ha_kes:     1500,
    fertilizer_per_ha_kes:6000,
    pesticide_per_ha_kes: 2000,
    labor_per_ha_kes:     8000,
    irrigation_per_ha_kes:3000,
    total_per_ha_kes:     20500,
  },
  potato: {
    seeds_per_ha_kes:     30000,
    fertilizer_per_ha_kes:12000,
    pesticide_per_ha_kes: 8000,
    labor_per_ha_kes:     10000,
    irrigation_per_ha_kes:4000,
    total_per_ha_kes:     64000,
  },
};

const MARKET_PRICES = {
  maize: 50, tomato: 82, beans: 90, kale: 30, potato: 52, coffee: 320, cassava: 28,
};

class FinanceAgent {
  constructor() {
    this.name    = 'FinanceAgent';
    this.version = '1.0.0';
  }

  async analyze({ farmerId, cropType, area_ha, yieldHistory = [], marketData = {} }) {
    const cacheKey = `agent:finance:${farmerId}:${cropType||'farm'}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const result = {
      agent:         this.name,
      crop:          cropType,
      area_ha,
      profitability: cropType && area_ha ? this._calcProfitability(cropType, area_ha, marketData) : null,
      crop_comparison: this._compareCropROI(area_ha || 1),
      budget_plan:    cropType && area_ha ? this._createBudgetPlan(cropType, area_ha) : null,
      credit_score:   yieldHistory.length ? this._calcCreditScore(farmerId, yieldHistory) : null,
      insurance_recs: this._insuranceRecommendations(cropType, area_ha),
      market_timing:  cropType ? this._marketTimingAdvice(cropType, marketData) : null,
      savings_tips:   this._costSavingTips(cropType),
      timestamp:      new Date().toISOString(),
    };

    await set(cacheKey, result, 3600);
    return result;
  }

  _calcProfitability(cropType, area_ha, marketData) {
    const crop     = cropType.toLowerCase();
    const costs    = INPUT_COSTS[crop] || INPUT_COSTS.maize;
    const price    = marketData?.best_price || MARKET_PRICES[crop] || 50;
    const yields   = { maize:3.5, tomato:18, beans:1.5, kale:8, potato:12 };
    const expected_yield_kg_per_ha = yields[crop] || 3;
    const expected_yield_total     = expected_yield_kg_per_ha * area_ha;
    const total_input_cost         = costs.total_per_ha_kes * area_ha;
    const expected_revenue         = expected_yield_total * price;
    const expected_profit          = expected_revenue - total_input_cost;
    const roi_pct                  = Math.round((expected_profit / total_input_cost) * 100);
    const break_even_yield         = total_input_cost / price;

    return {
      crop:                 cropType,
      area_ha,
      expected_yield_kg:    Math.round(expected_yield_total),
      price_per_kg_kes:     price,
      expected_revenue_kes: Math.round(expected_revenue),
      total_cost_kes:       Math.round(total_input_cost),
      expected_profit_kes:  Math.round(expected_profit),
      roi_pct,
      profitability: roi_pct >= 50 ? 'Excellent' : roi_pct >= 30 ? 'Good' : roi_pct >= 10 ? 'Fair' : 'Poor',
      break_even_yield_kg:  Math.round(break_even_yield),
      months_to_revenue:    { maize:4, tomato:3, beans:2, kale:1.5, potato:4 }[crop] || 3,
      advice: roi_pct >= 30
        ? `${cropType} is financially attractive at current prices. Expected ROI: ${roi_pct}%`
        : `${cropType} has thin margins at KES ${price}/kg. Consider value addition or direct market access.`,
    };
  }

  _compareCropROI(area_ha) {
    return Object.entries(INPUT_COSTS).map(([crop, costs]) => {
      const price    = MARKET_PRICES[crop] || 50;
      const yld      = { maize:3500, tomato:18000, beans:1500, kale:8000, potato:12000 }[crop] || 3500;
      const revenue  = yld * area_ha * price;
      const cost     = costs.total_per_ha_kes * area_ha;
      const profit   = revenue - cost;
      const roi      = Math.round((profit / cost) * 100);
      return { crop, roi_pct: roi, revenue_kes: Math.round(revenue), profit_kes: Math.round(profit), months: { maize:4, tomato:3, beans:2, kale:1.5, potato:4 }[crop] || 3 };
    }).sort((a,b) => b.roi_pct - a.roi_pct);
  }

  _createBudgetPlan(cropType, area_ha) {
    const crop  = cropType.toLowerCase();
    const costs = INPUT_COSTS[crop] || INPUT_COSTS.maize;
    return {
      crop: cropType, area_ha,
      phases: [
        { phase:'Pre-planting', timing:'4-6 weeks before', items:[
            { item:'Land preparation (plowing + harrowing)', cost_kes: Math.round(3000 * area_ha) },
            { item:'Basal fertilizer (DAP)',                 cost_kes: Math.round(costs.fertilizer_per_ha_kes * 0.4 * area_ha) },
            { item:'Seeds/seedlings',                        cost_kes: Math.round(costs.seeds_per_ha_kes * area_ha) },
          ]},
        { phase:'Planting & Early Growth', timing:'Weeks 1-3', items:[
            { item:'Planting labor',                         cost_kes: Math.round(costs.labor_per_ha_kes * 0.3 * area_ha) },
            { item:'Weeding (1st round)',                    cost_kes: Math.round(2000 * area_ha) },
            { item:'Irrigation setup/first watering',        cost_kes: Math.round(costs.irrigation_per_ha_kes * 0.5 * area_ha) },
          ]},
        { phase:'Growth & Management', timing:'Weeks 4-10', items:[
            { item:'Top-dress fertilizer (CAN)',             cost_kes: Math.round(costs.fertilizer_per_ha_kes * 0.6 * area_ha) },
            { item:'Pesticides/fungicides',                  cost_kes: Math.round(costs.pesticide_per_ha_kes * area_ha) },
            { item:'Irrigation (ongoing)',                   cost_kes: Math.round(costs.irrigation_per_ha_kes * 0.5 * area_ha) },
            { item:'Labor (weeding, scouting)',              cost_kes: Math.round(costs.labor_per_ha_kes * 0.4 * area_ha) },
          ]},
        { phase:'Harvest & Post-harvest', timing:'Final weeks', items:[
            { item:'Harvest labor',                          cost_kes: Math.round(costs.labor_per_ha_kes * 0.3 * area_ha) },
            { item:'Post-harvest handling/storage',          cost_kes: Math.round(2000 * area_ha) },
            { item:'Transport to market',                    cost_kes: Math.round(1500 * area_ha) },
          ]},
      ],
      total_budget_kes: Math.round(costs.total_per_ha_kes * area_ha),
      contingency_kes:  Math.round(costs.total_per_ha_kes * area_ha * 0.1),
      grand_total_kes:  Math.round(costs.total_per_ha_kes * area_ha * 1.1),
    };
  }

  _calcCreditScore(farmerId, yieldHistory) {
    let score = 500;
    const seasons = yieldHistory.length;
    if (seasons >= 5) score += 100;
    else if (seasons >= 3) score += 50;
    else if (seasons >= 1) score += 20;
    const avgROI = yieldHistory.reduce((s, y) => s + (y.roi_pct || 0), 0) / (seasons || 1);
    if (avgROI >= 50) score += 150;
    else if (avgROI >= 30) score += 80;
    else if (avgROI >= 10) score += 30;
    const aiUsed = yieldHistory.filter(y => y.ai_assisted).length;
    if (aiUsed >= 3) score += 50;
    score = Math.min(850, score);
    return {
      score,
      rating: score >= 750 ? 'Excellent' : score >= 650 ? 'Good' : score >= 550 ? 'Fair' : 'Building',
      max_loan_kes: score >= 750 ? 500000 : score >= 650 ? 200000 : score >= 550 ? 80000 : 30000,
      partners: ['KCB Agri-Loan','Equity Eazzy Loan','One Acre Fund','Apollo Agriculture'],
      improvement_tips: aiUsed < 3
        ? ['Use AI recommendations for 3+ seasons to improve score', 'Record all yields and outcomes in AgriMind']
        : ['Maintain consistent yield records', 'Diversify crops to reduce risk profile'],
    };
  }

  _insuranceRecommendations(cropType, area_ha) {
    const premiums = { maize:3500, tomato:8000, potato:9000, beans:2500 };
    const premPerHa = premiums[cropType?.toLowerCase()] || 3500;
    return {
      recommended: area_ha >= 1,
      products: [
        { provider:'Jubilee Insurance', product:'Crop Insurance Kenya', cover:'Drought, flood, pest outbreak', premium_kes_per_ha: premPerHa, contact:'+254 20 3281000' },
        { provider:'APA Insurance', product:'AgriInsure', cover:'Named perils including drought and disease', premium_kes_per_ha: premPerHa * 0.9, contact:'+254 711 039 000' },
        { provider:'ACRE Africa', product:'Index-based insurance', cover:'Rainfall shortfalls automatically paid', premium_kes_per_ha: premPerHa * 0.7, note:'No claim process — automatic payout based on weather data', contact:'aceafrica.org' },
      ],
      total_premium_kes: area_ha ? Math.round(premPerHa * (area_ha || 1)) : null,
      advice: 'Insurance is most cost-effective for commercial crops like tomato and potato where losses can be catastrophic.',
    };
  }

  _marketTimingAdvice(cropType, marketData) {
    const crop   = cropType.toLowerCase();
    const prices = { maize:{ best_month:'Jun-Jul', reason:'Pre-harvest low stock drives prices up' }, tomato:{ best_month:'Dec-Feb', reason:'Dry season shortage premium' }, beans:{ best_month:'Mar-Apr', reason:'End of long rains — strong demand' }, coffee:{ best_month:'Nov-Jan', reason:'International Arabica prices peak' } };
    const advice = prices[crop] || { best_month:'Check app for current prices', reason:'Monitor AgriMind marketplace' };
    return {
      crop:              cropType,
      best_selling_period: advice.best_month,
      reason:            advice.reason,
      storage_benefit:   'Properly stored grain can fetch 20-40% more price if held 4-8 weeks after harvest',
      direct_market:     'AgriMind Marketplace removes middlemen — typically 20-30% better prices',
      current_price_kes: marketData?.best_price || MARKET_PRICES[crop] || 50,
    };
  }

  _costSavingTips(cropType) {
    const general = [
      { tip:'Group buying', saving:'15-25% on inputs', detail:'Join farmer group to buy seeds and fertilizer in bulk. Cooperatives get wholesale rates.' },
      { tip:'Compost manure', saving:'KES 5,000-8,000/ha', detail:'Reduce chemical fertilizer by 50% through composting crop residues and animal manure.' },
      { tip:'Saved seeds', saving:'KES 1,500-3,000/ha', detail:'For open-pollinated varieties (not hybrids), save 10% of best seeds for next season.' },
      { tip:'Drip irrigation', saving:'40% water cost', detail:'Drip reduces water and electricity use vs flood irrigation. Pays back in 1-2 seasons.' },
      { tip:'Integrated pest management', saving:'30-50% pesticide cost', detail:'Biological controls, scouting, and threshold-based spraying instead of calendar spraying.' },
    ];
    return general;
  }
}

module.exports = new FinanceAgent();