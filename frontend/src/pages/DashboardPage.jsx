import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chart, registerables } from 'chart.js';
import { AppLayout } from '../components/layout';
import { StatCard, AlertCard, Badge, Button, Spinner, EmptyState } from '../components/ui';
import { useAuth, useDashboard, useWeather, useIoT, useNotifications } from '../hooks';
import { motion } from 'framer-motion';

Chart.register(...registerables);

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, delay },
});

// Helper functions for risk indices
const calculateTempIndex = (temp) => {
  const optimalTemp = 26;
  const minTemp = 10;
  if (temp >= optimalTemp) {
    return Math.min(100, Math.round(((temp - minTemp) / (optimalTemp - minTemp)) * 100));
  } else {
    return Math.max(0, Math.round(((optimalTemp - temp) / (optimalTemp - minTemp)) * 100));
  }
};

const calculateRainIndex = (rainfall) => {
  const maxRiskRain = 50;
  return Math.min(100, Math.round((rainfall / maxRiskRain) * 100));
};

const getRiskLevel = (temp, humidity, rainfall) => {
  let score = 0;
  if (temp >= 18 && temp <= 26) score += 30;
  if (humidity > 75) score += 40;
  if (rainfall > 10) score += 30;
  
  if (score >= 70) return { level: 'HIGH', color: '#ef4444', bg: 'bg-red-500' };
  if (score >= 40) return { level: 'MODERATE', color: '#f59e0b', bg: 'bg-amber-500' };
  return { level: 'LOW', color: '#22c55e', bg: 'bg-green-500' };
};

export default function DashboardPage() {
  const navigate   = useNavigate();
  const { user }   = useAuth();
  const { data: stats, isLoading: statsLoading } = useDashboard();
  const { data: weather } = useWeather({ city: user?.city || 'Nakuru', country: 'KE' });
  const { dashboard, aggregated, onlineCount, devices, activeAlerts } = useIoT();
  const { data: notifData } = useNotifications();
  const yieldChartRef       = useRef(null);
  const yieldChartInstance  = useRef(null);
  const diseaseChartRef     = useRef(null);
  const diseaseChartInstance= useRef(null);

  // Get weather values for risk calculations
  const temp = weather?.current?.temp ?? 24;
  const humidity = weather?.current?.humidity ?? 74;
  const rainfall = weather?.current?.rain_24h ?? 6.2;
  
  // Calculate indices
  const tempIndex = calculateTempIndex(temp);
  const rainIndex = calculateRainIndex(rainfall);
  const risk = getRiskLevel(temp, humidity, rainfall);

  useEffect(() => {
    if (!yieldChartRef.current) return;
    yieldChartInstance.current?.destroy();
    const isDark     = document.documentElement.classList.contains('dark');
    const gridColor  = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const tickColor  = isDark ? '#6b7280' : '#9ca3af';
    yieldChartInstance.current = new Chart(yieldChartRef.current, {
      type: 'line',
      data: {
        labels: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
        datasets: [
          {
            label: '2025 Actual',
            data: [2.1,2.4,3.2,4.1,4.8,5.4,null,null,null,null,null,null],
            borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.08)',
            fill: true, tension: 0.4, borderWidth: 2.5, pointRadius: 4,
            pointBackgroundColor: '#16a34a',
          },
          {
            label: '2024 Baseline',
            data: [1.8,1.9,2.6,3.2,3.8,4.1,5.2,5.8,4.2,3.6,2.8,2.1],
            borderColor: 'rgba(148,163,184,0.6)', backgroundColor: 'rgba(148,163,184,0.04)',
            fill: true, tension: 0.4, borderWidth: 2, borderDash: [5,3], pointRadius: 3,
            pointBackgroundColor: 'rgba(148,163,184,0.8)',
          },
          {
            label: 'AI Forecast',
            data: [null,null,null,null,4.8,5.4,6.1,6.8,6.0,5.2,4.0,3.2],
            borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.04)',
            fill: false, tension: 0.4, borderWidth: 2, borderDash: [4,4], pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: {
              color: tickColor,
              font: { family: 'Space Grotesk, sans-serif', size: 12 },
              usePointStyle: true, pointStyleWidth: 8,
            },
          },
          tooltip: {
            backgroundColor: isDark ? '#1f2937' : '#fff',
            titleColor: isDark ? '#f9fafb' : '#111827',
            bodyColor:  isDark ? '#d1d5db' : '#374151',
            borderColor: isDark ? '#374151' : '#e5e7eb',
            borderWidth: 1,
          },
        },
        scales: {
          x: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 11 } } },
          y: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 11 }, callback: v => v + 't' } },
        },
      },
    });
    return () => yieldChartInstance.current?.destroy();
  }, [stats]);

  useEffect(() => {
    if (!diseaseChartRef.current) return;
    diseaseChartInstance.current?.destroy();
    diseaseChartInstance.current = new Chart(diseaseChartRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Late Blight','Early Blight','Armyworm','Bean Rust','Healthy'],
        datasets: [{
          data: [32, 21, 18, 14, 15],
          backgroundColor: ['#ef4444','#f97316','#f59e0b','#8b5cf6','#22c55e'],
          borderWidth: 0, hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#6b7280', font: { size: 12, family: 'Space Grotesk' }, padding: 14, usePointStyle: true },
          },
        },
      },
    });
    return () => diseaseChartInstance.current?.destroy();
  }, []);

  const notifications = notifData?.notifications || [];
  const greetingHour  = new Date().getHours();
  const greeting      = greetingHour < 12 ? 'Good morning' : greetingHour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <AppLayout
      title={`${greeting}, ${user?.first_name || 'Farmer'} 👋`}
      subtitle={`Farm Intelligence Dashboard · ${new Date().toLocaleDateString('en-KE', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}`}
      actions={
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-full text-sm font-semibold text-green-700 dark:text-green-400">
            <span className="pulse-dot" /> {onlineCount} Sensors Online
          </div>
          <Button onClick={() => navigate('/detection')} icon="🔬">New Scan</Button>
        </div>
      }
    >
      {/* RISK BANNER - Like your group member's design */}
      <motion.div {...fadeUp(0)} className="mb-6">
        <div className="rounded-2xl p-5" style={{ background: `${risk.color}10`, border: `1px solid ${risk.color}30` }}>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: risk.color }}>
                Disease Risk
              </div>
              <div className="text-3xl font-black" style={{ color: risk.color }}>
                {risk.level} RISK
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Updated {new Date().toLocaleTimeString()}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-600 dark:text-gray-400">LIVE WEATHER</div>
              <div className="text-2xl font-bold">{temp}°C</div>
              <div className="text-xs text-gray-500 capitalize">{weather?.current?.description || 'scattered clouds'}</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
            {risk.level === 'HIGH' 
              ? 'High risk detected. Immediate action recommended - apply preventive fungicide within 24 hours.'
              : risk.level === 'MODERATE'
              ? 'Moderate risk detected. Monitor tomatoes fields and maintain preventive measures.'
              : 'Low risk. Continue regular monitoring.'}
          </p>
        </div>
      </motion.div>

      {/* RISK INDEX CARDS - Rain Index % and Temperature Index % */}
      <motion.div {...fadeUp(0.05)} className="grid grid-cols-2 gap-4 mb-6">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Rain Index</span>
            <span className="text-2xl">🌧️</span>
          </div>
          <div className="text-3xl font-black text-blue-600">{rainIndex}%</div>
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${rainIndex}%` }} />
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {rainfall}mm rainfall · {rainIndex > 60 ? 'Elevated risk' : rainIndex > 30 ? 'Moderate' : 'Low risk'}
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Temperature Index</span>
            <span className="text-2xl">🌡️</span>
          </div>
          <div className="text-3xl font-black text-amber-600">{tempIndex}%</div>
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${tempIndex}%` }} />
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {temp}°C · {temp >= 18 && temp <= 26 ? 'Optimal for disease' : 'Less favorable'}
          </div>
        </div>
      </motion.div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statsLoading ? Array(4).fill(0).map((_, i) => (
          <div key={i} className="card p-5 h-36 flex items-center justify-center"><Spinner /></div>
        )) : (
          <>
            <motion.div {...fadeUp(0.1)}>
              <StatCard icon="🌱" label="Hectares Active"
                value="12.4 ha" change="2.1 ha this season" color="green" />
            </motion.div>
            <motion.div {...fadeUp(0.15)}>
              <StatCard icon="🔬" label="AI Scans Total"
                value={(stats?.total_scans || 1247).toLocaleString()} change="14% vs last month" color="amber" />
            </motion.div>
            <motion.div {...fadeUp(0.2)}>
              <StatCard icon="💰" label="Revenue (Month)"
                value={`KES ${((stats?.total_revenue || 312000)/1000).toFixed(0)}K`} change="22% growth" color="blue" />
            </motion.div>
            <motion.div {...fadeUp(0.25)}>
              <StatCard icon="⚠️" label="Active Alerts"
                value={activeAlerts?.length || 3} change="2 new today" changeUp={false} color="red" />
            </motion.div>
          </>
        )}
      </div>

      {/* LIVE SENSOR STRIP */}
      <motion.div {...fadeUp(0.3)} className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-6">
        {[
          { label:'Moisture', value: aggregated?.soil_moisture ?? 62,  unit:'%',   icon:'💧', color:'bg-blue-500',   max:100  },
          { label:'Soil pH',  value: aggregated?.soil_ph        ?? 6.8, unit:'',    icon:'🧪', color:'bg-green-500',  max:14   },
          { label:'Temp',     value: aggregated?.air_temperature ?? 24,  unit:'°C',  icon:'🌡️', color:'bg-amber-500',  max:50   },
          { label:'Humidity', value: aggregated?.air_humidity   ?? 74,  unit:'%',   icon:'💦', color:'bg-blue-400',   max:100  },
          { label:'EC',       value: aggregated?.ec             ?? 1240, unit:'µS',  icon:'⚡', color:'bg-purple-500', max:3000 },
          { label:'Nitrogen', value: aggregated?.nitrogen       ?? 72,  unit:'%',   icon:'🌿', color:'bg-green-400',  max:100  },
        ].map((s, i) => (
          <div key={i} className="card p-3 text-center">
            <div className="text-lg mb-1">{s.icon}</div>
            <div className="text-lg font-extrabold text-gray-900 dark:text-white leading-none">{s.value}{s.unit}</div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{s.label}</div>
            <div className="mt-2 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${s.color}`}
                style={{ width:`${Math.min((s.value/s.max)*100,100)}%`, transition:'width 1s ease' }} />
            </div>
          </div>
        ))}
      </motion.div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Yield Chart */}
        <motion.div {...fadeUp(0.35)} className="xl:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Yield Performance & AI Forecast</h3>
              <p className="text-xs text-gray-500 mt-0.5">2025 season vs 2024 baseline (tonnes/ha)</p>
            </div>
            <select className="form-input !w-auto !py-1.5 text-xs">
              <option>All Crops</option><option>Maize</option><option>Tomatoes</option><option>Kale</option>
            </select>
          </div>
          <canvas ref={yieldChartRef} />
        </motion.div>

        {/* Weather + Quick Actions */}
        <motion.div {...fadeUp(0.4)} className="flex flex-col gap-4">
          <div className="rounded-2xl p-5 bg-gradient-to-br from-blue-800 to-blue-600 text-white relative overflow-hidden flex-1">
            <div className="absolute -top-6 -right-6 text-8xl opacity-10">☁️</div>
            <div className="text-xs font-semibold opacity-75 mb-3 flex items-center gap-1.5">
              📍 {weather?.location?.city || 'Nakuru'}, Kenya
              <span className="ml-auto bg-white/20 px-2 py-0.5 rounded-full text-xs">
                🤖 {risk.level} risk
              </span>
            </div>
            <div className="text-5xl font-black leading-none">{temp}°C</div>
            <div className="text-base opacity-90 mt-1.5 capitalize">{weather?.current?.description || '🌤️ Partly Cloudy'}</div>
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <div className="bg-white/15 rounded-xl p-2.5">
                <div className="text-base font-bold">{humidity}%</div>
                <div className="text-[11px] opacity-75">💧 Humidity</div>
                <div className="text-[10px] opacity-60 mt-0.5">{humidity > 75 ? '⚠️ High — disease risk elevated' : 'Normal'}</div>
              </div>
              <div className="bg-white/15 rounded-xl p-2.5">
                <div className="text-base font-bold">{rainIndex}%</div>
                <div className="text-[11px] opacity-75">🌧️ Rain Index</div>
                <div className="text-[10px] opacity-60 mt-0.5">{rainfall}mm rainfall</div>
              </div>
              <div className="bg-white/15 rounded-xl p-2.5">
                <div className="text-base font-bold">{tempIndex}%</div>
                <div className="text-[11px] opacity-75">🌡️ Temp Index</div>
                <div className="text-[10px] opacity-60 mt-0.5">Disease-favorable range</div>
              </div>
              <div className="bg-white/15 rounded-xl p-2.5">
                <div className="text-base font-bold">{weather?.current?.wind_speed ?? 12} km/h</div>
                <div className="text-[11px] opacity-75">💨 Wind Speed</div>
              </div>
            </div>
          </div>

          <div className="card p-4 space-y-2.5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white mb-1">⚡ Quick Actions</h3>
            {[
              { label:'🔬 Scan Crop Disease', path:'/detection',   color:'btn-primary' },
              { label:'💧 Check Irrigation',  path:'/smart-farm',  color:'btn-outline' },
              { label:'📡 View IoT Sensors',  path:'/iot',         color:'btn-outline' },
              { label:'🛒 List Product',      path:'/marketplace', color:'btn-outline' },
            ].map(({ label, path, color }) => (
              <button key={path} onClick={() => navigate(path)}
                className={`${color} w-full justify-center text-sm py-2.5`}>
                {label}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* BOTTOM GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* AI Alerts */}
        <motion.div {...fadeUp(0.45)} className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">🤖 AI Farm Alerts</h3>
            <Badge variant="red">{activeAlerts?.length || 3} active</Badge>
          </div>
          <div className="space-y-3">
            <AlertCard priority="high" title="High Humidity — Disease Risk"
              message={`${humidity}% humidity + ${temp}°C = ideal late blight conditions. Scout tomatoes immediately.`}
              actions={[{ label: 'View Details', onClick: () => navigate('/smart-farm') }]} />
            <AlertCard priority="medium" title="💧 Irrigation Recommended"
              message="Field B moisture at 52%. Irrigate 2,400L within 12 hours. Best time: 6 AM." />
            <AlertCard priority="low" title="🌱 Fertilizer Due — Maize"
              message="Nitrogen at 38ppm (low). Apply CAN 100kg/ha as top-dress this week." />
          </div>
          <Button variant="ghost" fullWidth className="mt-4 text-xs" onClick={() => navigate('/smart-farm')}>
            View All AI Decisions →
          </Button>
        </motion.div>

        {/* Disease breakdown */}
        <motion.div {...fadeUp(0.5)} className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">🦠 Disease Detections</h3>
            <Badge variant="gray">Last 30 days</Badge>
          </div>
          <canvas ref={diseaseChartRef} className="max-h-48" />
        </motion.div>

        {/* Notifications */}
        <motion.div {...fadeUp(0.55)} className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">🔔 Notifications</h3>
            {notifData?.unread_count > 0 && <Badge variant="red">{notifData.unread_count} new</Badge>}
          </div>
          {notifications.length === 0 ? (
            <EmptyState icon="🔕" title="All caught up!" message="No new notifications." />
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 5).map((n) => (
                <div key={n.id} className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-colors ${
                  n.is_read ? 'bg-gray-50 dark:bg-gray-800/50' : 'bg-green-50 dark:bg-green-900/20'
                }`}>
                  <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                    n.priority === 'critical' ? 'bg-red-500' :
                    n.priority === 'high'     ? 'bg-amber-500' : 'bg-green-500'
                  }`} />
                  <div>
                    <div className="text-sm font-semibold text-gray-900 dark:text-white leading-tight">{n.title}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{n.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button variant="ghost" fullWidth className="mt-4 text-xs">View All →</Button>
        </motion.div>
      </div>

      {/* CROP HEALTH */}
      <motion.div {...fadeUp(0.6)} className="card p-6 mt-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-gray-900 dark:text-white">🌾 Crop Health Overview</h3>
          <Badge variant="green">Real-time</Badge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { emoji:'🌽', name:'Maize',    area:'4.2 ha', health:87, status:'healthy',   badge:'green' },
            { emoji:'🍅', name:'Tomatoes', area:'2.8 ha', health:72, status:'monitor',   badge:'amber' },
            { emoji:'🥦', name:'Kale',     area:'1.6 ha', health:92, status:'excellent', badge:'green' },
            { emoji:'🫘', name:'Beans',    area:'2.0 ha', health:80, status:'healthy',   badge:'green' },
            { emoji:'🥔', name:'Potato',   area:'1.8 ha', health:65, status:'warning',   badge:'red'   },
          ].map((crop) => (
            <div key={crop.name} className="text-center p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
              <div className="text-3xl mb-2">{crop.emoji}</div>
              <div className="font-bold text-sm text-gray-900 dark:text-white">{crop.name}</div>
              <div className="text-xs text-gray-500 mb-2">{crop.area}</div>
              <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full mb-2">
                <div className={`h-full rounded-full ${
                  crop.health > 80 ? 'bg-green-500' : crop.health > 65 ? 'bg-amber-500' : 'bg-red-500'
                }`} style={{ width:`${crop.health}%` }} />
              </div>
              <div className="text-xs font-semibold text-gray-600 dark:text-gray-400">{crop.health}% health</div>
              <Badge variant={crop.badge} className="mt-2">{crop.status}</Badge>
            </div>
          ))}
        </div>
      </motion.div>
    </AppLayout>
  );
}