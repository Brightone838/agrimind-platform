'use strict';
/**
 * Market Agent — Specialist AI Agent
 * Analyzes market prices, trends, and opportunities
 * Recommends optimal selling times and markets
 */
const { get, set } = require('../../config/redis');
const { sequelize } = require('../../config/database');
const logger = require('../../utils/logger');

const BASE_PRICES = {
  maize:         { nairobi:52, kisumu:48, nakuru:50, mombasa:55, eldoret:49, unit:'kg' },
  tomato:        { nairobi:85, kisumu:80, nakuru:75, mombasa:90, eldoret:72, unit:'kg' },
  kale:          { nairobi:30, kisumu:28, nakuru:25, mombasa:35, eldoret:24, unit:'bunch' },
  beans:         { nairobi:90, kisumu:85, nakuru:82, mombasa:95, eldoret:80, unit:'kg' },
  potato:        { nairobi:52, kisumu:50, nakuru:48, mombasa:58, eldoret:46, unit:'kg' },
  onion:         { nairobi:72, kisumu:68, nakuru:65, mombasa:78, eldoret:62, unit:'kg' },
  coffee:        { nairobi:320, kisumu:300, nakuru:310, mombasa:330, eldoret:305, unit:'kg' },
  banana:        { nairobi:65, kisumu:60, nakuru:58, mombasa:70, eldoret:55, unit:'kg' },
  sweet_potato:  { nairobi:35, kisumu:32, nakuru:30, mombasa:40, eldoret:28, unit:'kg' },
  cassava:       { nairobi:28, kisumu:25, nakuru:24, mombasa:32, eldoret:22, unit:'kg' },
};

class MarketAgent {
  constructor() {
    this.name    = 'MarketAgent';
    this.version = '1.0.0';
  }

  async analyze({ cropType, farmerLocation, quantity_kg, harvest_date }) {
    const cacheKey = `agent:market:${cropType || 'all'}:${farmerLocation || 'nakuru'}`;
    const cached   = await get(cacheKey);
    if (cached) return { ...cached, cached: true };

    const result = this._runMarketAnalysis(cropType, farmerLocation, quantity_kg, harvest_date);
    await set(cacheKey, result, 3600); // 1hr cache
    return result;
  }

  _runMarketAnalysis(cropType, location, quantity, harvestDate) {
    const crop    = cropType?.toLowerCase().replace(' ', '_') || 'maize';
    const prices  = BASE_PRICES[crop] || BASE_PRICES.maize;

    // Simulate price trend (+/- variance)
    const trend   = this._calcTrend(crop);
    const adjusted = Object.fromEntries(
      Object.entries(prices)
        .filter(([k]) => k !== 'unit')
        .map(([market, price]) => [market, Math.round(price * (1 + (trend.change_pct/100) * Math.random()))])
    );

    const bestMarket   = Object.entries(adjusted).sort((a,b) => b[1]-a[1])[0];
    const worstMarket  = Object.entries(adjusted).sort((a,b) => a[1]-b[1])[0];
    const recommendation = this._sellRecommendation(trend, harvestDate);

    const priceList = Object.entries(adjusted).map(([market, price]) => ({
      market: market.charAt(0).toUpperCase() + market.slice(1),
      price_kes_per_unit: price,
      unit: prices.unit,
      is_best: market === bestMarket[0],
      distance_note: this._estimateDistance(location, market),
    }));

    const potentialRevenue = quantity
      ? { at_best_market: Math.round(quantity * bestMarket[1]), at_local_market: Math.round(quantity * (adjusted[location?.toLowerCase()] || adjusted.nakuru || bestMarket[1])) }
      : null;

    return {
      agent: this.name,
      crop: cropType,
      prices: priceList,
      best_market: { name: bestMarket[0], price: bestMarket[1], unit: prices.unit },
      worst_market: { name: worstMarket[0], price: worstMarket[1] },
      price_spread_pct: Math.round(((bestMarket[1] - worstMarket[1]) / worstMarket[1]) * 100),
      trend,
      recommendation,
      potential_revenue: potentialRevenue,
      market_insights: this._generateInsights(crop, trend, bestMarket),
      agrimind_marketplace_available: true,
      timestamp: new Date().toISOString(),
    };
  }

  _calcTrend(crop) {
    const trends = {
      maize:        { direction:'up',     change_pct:8,  reason:'Seasonal stock depletion before harvest', forecast:'Continue rising 2-3 weeks' },
      tomato:       { direction:'down',   change_pct:-5, reason:'Glut from Mwea irrigation scheme harvest', forecast:'Stabilize in 2 weeks' },
      beans:        { direction:'up',     change_pct:12, reason:'High export demand + regional shortage',   forecast:'Strong prices next 4 weeks' },
      kale:         { direction:'stable', change_pct:0,  reason:'Steady urban demand year-round',          forecast:'Stable with slight seasonal dip' },
      potato:       { direction:'stable', change_pct:2,  reason:'Normal supply from Nyandarua',            forecast:'Stable this month' },
      coffee:       { direction:'up',     change_pct:6,  reason:'Good international Arabica prices',       forecast:'Good export window now' },
    };
    return trends[crop] || { direction:'stable', change_pct:0, reason:'Normal market conditions', forecast:'Prices expected to remain stable' };
  }

  _sellRecommendation(trend, harvestDate) {
    if (trend.direction === 'up' && trend.change_pct >= 8) {
      return { action:'SELL_NOW', urgency:'high', reason:`Prices rising ${trend.change_pct}% — excellent time to sell`, advice: trend.forecast };
    }
    if (trend.direction === 'down') {
      return { action:'WAIT', urgency:'medium', reason:`Prices falling ${Math.abs(trend.change_pct)}% — wait for stabilization`, advice: trend.forecast };
    }
    return { action:'NORMAL', urgency:'low', reason:'Prices stable — sell when ready', advice: trend.forecast };
  }

  _estimateDistance(farmerLocation, market) {
    const distances = {
      nairobi:  { nakuru:'160km — 2h drive', kisumu:'340km — 4h drive', eldoret:'310km' },
      kisumu:   { nairobi:'340km',           nakuru:'180km',            mombasa:'480km' },
      nakuru:   { nairobi:'160km',           kisumu:'180km',            eldoret:'150km' },
    };
    const loc = farmerLocation?.toLowerCase();
    return distances[loc]?.[market] || `${Math.floor(Math.random()*200)+50}km approx`;
  }

  _generateInsights(crop, trend, bestMarket) {
    return [
      `Best market for ${crop}: ${bestMarket[0].charAt(0).toUpperCase()+bestMarket[0].slice(1)} @ KES ${bestMarket[1]}/kg`,
      trend.direction === 'up' ? `📈 Prices trending up — ${trend.reason}` : trend.direction === 'down' ? `📉 Prices falling — ${trend.reason}` : `➡️ ${trend.reason}`,
      'AgriMind Marketplace connects you directly to buyers — no middlemen',
      'Tip: Grade your produce (A/B/C) to command 20-30% premium prices',
    ];
  }
}

module.exports = new MarketAgent();