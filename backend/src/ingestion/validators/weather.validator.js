'use strict';
/**
 * Weather Data Validator - Specific validation rules for weather data
 */
class WeatherValidator {
    validate(payload) {
        const errors = [];
        
        // Required fields
        if (!payload.temp_c && !payload.temperature && !payload.temp && !payload.temp_f) {
            errors.push({ field: 'temperature', message: 'Temperature is required' });
        }
        
        // Validate temperature range
        let temp = payload.temp_c || payload.temperature || payload.temp;
        if (temp && (temp < -10 || temp > 50)) {
            errors.push({ field: 'temperature', message: `Temperature ${temp}°C out of valid range (-10 to 50)`, value: temp });
        }
        
        // Validate humidity range
        let humidity = payload.humidity_pct || payload.humidity;
        if (humidity !== undefined && (humidity < 0 || humidity > 100)) {
            errors.push({ field: 'humidity', message: `Humidity ${humidity}% out of range (0-100)`, value: humidity });
        }
        
        // Validate wind speed
        let windSpeed = payload.wind_speed_kmh || payload.wind_speed;
        if (windSpeed !== undefined && (windSpeed < 0 || windSpeed > 200)) {
            errors.push({ field: 'wind_speed', message: `Wind speed ${windSpeed} km/h out of range`, value: windSpeed });
        }
        
        // Validate rainfall
        let rainfall = payload.rainfall_mm || payload.rain;
        if (rainfall !== undefined && (rainfall < 0 || rainfall > 500)) {
            errors.push({ field: 'rainfall', message: `Rainfall ${rainfall}mm out of reasonable range`, value: rainfall });
        }
        
        return {
            isValid: errors.length === 0,
            errors,
            cleaned: payload
        };
    }
}

module.exports = new WeatherValidator();