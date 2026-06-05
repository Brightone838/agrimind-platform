'use strict';
/**
 * Market Data Validator - Specific validation rules for market price data
 */
class MarketValidator {
    validate(payload) {
        const errors = [];
        
        // Crop type is required
        if (!payload.crop_type && !payload.crop) {
            errors.push({ field: 'crop_type', message: 'Crop type is required' });
        }
        
        // Market name is required
        if (!payload.market_name && !payload.market) {
            errors.push({ field: 'market_name', message: 'Market name is required' });
        }
        
        // Price validation
        const price = payload.price_kes_per_unit || payload.price;
        if (price !== undefined) {
            if (price < 0) {
                errors.push({ field: 'price', message: `Price KES ${price} cannot be negative`, value: price });
            }
            if (price > 10000) {
                errors.push({ field: 'price', message: `Price KES ${price} seems unrealistic (>10,000)`, value: price });
            }
        } else {
            errors.push({ field: 'price', message: 'Price is required' });
        }
        
        // Unit validation
        const validUnits = ['kg', 'ton', 'bag', 'bunch', 'piece', 'liter', 'crate', 'tray'];
        const unit = payload.unit || 'kg';
        if (!validUnits.includes(unit)) {
            errors.push({ field: 'unit', message: `Unit '${unit}' not recognized. Valid: ${validUnits.join(', ')}`, value: unit });
        }
        
        // Quality grade validation
        const validGrades = ['A', 'B', 'C', 'mixed'];
        const grade = payload.quality_grade;
        if (grade && !validGrades.includes(grade)) {
            errors.push({ field: 'quality_grade', message: `Grade '${grade}' not recognized. Valid: ${validGrades.join(', ')}`, value: grade });
        }
        
        // Date validation
        if (payload.recorded_date) {
            const date = new Date(payload.recorded_date);
            if (isNaN(date.getTime())) {
                errors.push({ field: 'recorded_date', message: `Invalid date format: ${payload.recorded_date}`, value: payload.recorded_date });
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors,
            cleaned: payload
        };
    }
}

module.exports = new MarketValidator();