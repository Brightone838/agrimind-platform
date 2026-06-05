'use strict';
/**
 * Sensor Data Validator - Specific validation rules for IoT sensor data
 */
class SensorValidator {
    validate(payload) {
        const errors = [];
        
        // Soil moisture validation
        const moisture = payload.soil_moisture_pct || payload.moisture;
        if (moisture !== undefined && (moisture < 0 || moisture > 100)) {
            errors.push({ field: 'soil_moisture', message: `Soil moisture ${moisture}% out of range (0-100)`, value: moisture });
        }
        
        // Soil pH validation
        const ph = payload.soil_ph || payload.ph;
        if (ph !== undefined && (ph < 0 || ph > 14)) {
            errors.push({ field: 'soil_ph', message: `Soil pH ${ph} out of range (0-14)`, value: ph });
        }
        
        // NPK validation
        const nitrogen = payload.nitrogen_ppm || payload.nitrogen;
        if (nitrogen !== undefined && (nitrogen < 0 || nitrogen > 500)) {
            errors.push({ field: 'nitrogen', message: `Nitrogen ${nitrogen} ppm out of range (0-500)`, value: nitrogen });
        }
        
        const phosphorus = payload.phosphorus_ppm || payload.phosphorus;
        if (phosphorus !== undefined && (phosphorus < 0 || phosphorus > 500)) {
            errors.push({ field: 'phosphorus', message: `Phosphorus ${phosphorus} ppm out of range (0-500)`, value: phosphorus });
        }
        
        const potassium = payload.potassium_ppm || payload.potassium;
        if (potassium !== undefined && (potassium < 0 || potassium > 500)) {
            errors.push({ field: 'potassium', message: `Potassium ${potassium} ppm out of range (0-500)`, value: potassium });
        }
        
        // EC validation
        const ec = payload.ec_us_per_cm || payload.ec;
        if (ec !== undefined && (ec < 0 || ec > 10000)) {
            errors.push({ field: 'ec', message: `EC ${ec} µS/cm out of range (0-10000)`, value: ec });
        }
        
        // Temperature validation
        const temp = payload.soil_temperature_c || payload.temperature;
        if (temp !== undefined && (temp < -10 || temp > 60)) {
            errors.push({ field: 'temperature', message: `Temperature ${temp}°C out of range (-10 to 60)`, value: temp });
        }
        
        return {
            isValid: errors.length === 0,
            errors,
            cleaned: payload
        };
    }
}

module.exports = new SensorValidator();