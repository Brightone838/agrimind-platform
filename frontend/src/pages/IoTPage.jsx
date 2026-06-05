import React, { useEffect, useRef, useState } from 'react';
import { Chart, registerables } from 'chart.js';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, StatCard, AlertCard, SensorGauge, MetricBar, Spinner } from '../components/ui';
import { useIoT, useAIDecisions } from '../hooks';
import { iotAPI } from '../api';
import toast from 'react-hot-toast';

Chart.register(...registerables);

export default function IoTPage() {
  const { dashboard, aggregated, devices, onlineCount, isLoading, runAnalysis, isAnalyzing } = useIoT();
  const { data: decisionsData } = useAIDecisions({ status: 'active', limit: 5 });
  const [manualReading, setManualReading] = useState({});
  const [showManual,    setShowManual]    = useState(false);
  const trendRef   = useRef(null);
  const trendChart = useRef(null);

  useEffect(() => {
    if (!trendRef.current) return;
    trendChart.current?.destroy();
    const isDark = document.documentElement.classList.contains('dark');
    const gc = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    const tc = isDark ? '#6b7280' : '#9ca3af';
    const hours   = Array.from({ length: 24 }, (_, i) => `${23 - i}h ago`).reverse();
    const moisture = Array.from({ length: 24 }, () => 55 + Math.random() * 20 - 5);
    const temp     = Array.from({ length: 24 }, () => 22 + Math.random() * 6  - 2);
    trendChart.current = new Chart(trendRef.current, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          {
            label: 'Soil Moisture (%)',
            data: moisture, borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.06)',
            fill: true, tension: 0.4, borderWidth: 2, pointRadius: 0, yAxisID: 'y',
          },
          {
            label: 'Air Temp (°C)',
            data: temp, borderColor: '#f59e0b',
            backgroundColor: 'rgba(245,158,11,0.04)',
            fill: false, tension: 0.4, borderWidth: 2, pointRadius: 0, yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { labels: { color: tc, font: { size: 12 }, usePointStyle: true } } },
        scales: {
          x:  { grid: { color: gc }, ticks: { color: tc, font: { size: 10 }, maxTicksLimit: 8 } },
          y:  { type: 'linear', position: 'left',  grid: { color: gc }, ticks: { color: tc, callback: v => v + '%' } },
          y1: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, ticks: { color: tc, callback: v => v + '°' } },
        },
      },
    });
    return () => trendChart.current?.destroy();
  }, []);

  const handleManualSubmit = async () => {
    try {
      await iotAPI.addManualReading(manualReading);
      toast.success('Reading added successfully!');
      setShowManual(false);
      setManualReading({});
    } catch { toast.error('Failed to add reading'); }
  };

  const sensors = [
    { icon:'💧', label:'Soil Moisture', value: aggregated?.soil_moisture    ?? 62,   unit:'%',   color:'#3b82f6', max:100,  status:'optimal', statusV:'green' },
    { icon:'🧪', label:'Soil pH',       value: aggregated?.soil_ph           ?? 6.8,  unit:'',    color:'#16a34a', max:14,   status:'optimal', statusV:'green' },
    { icon:'🌡️', label:'Soil Temp',    value: aggregated?.soil_temperature  ?? 23,   unit:'°C',  color:'#f59e0b', max:50,   status:'good',    statusV:'green' },
    { icon:'⚡', label:'EC',             value: aggregated?.ec ? Math.round(aggregated.ec) : 1240, unit:'µS', color:'#8b5cf6', max:3000, status:'good', statusV:'green' },
    { icon:'💦', label:'Humidity',       value: aggregated?.air_humidity     ?? 74,   unit:'%',   color:'#60a5fa', max:100,  status:'monitor', statusV:'amber' },
    { icon:'💨', label:'Wind Speed',     value: aggregated?.wind_speed       ?? 12,   unit:'km/h',color:'#6b7280', max:80,   status:'normal',  statusV:'green' },
    { icon:'🌧️', label:'Rainfall',      value: aggregated?.rainfall         ?? 6.2,  unit:'mm',  color:'#0ea5e9', max:100,  status:'normal',  statusV:'green' },
    { icon:'🌬️', label:'Air Temp',      value: aggregated?.air_temperature  ?? 24,   unit:'°C',  color:'#f97316', max:50,   status:'optimal', statusV:'green' },
  ];

  const npkData = [
    { label:'Nitrogen (N)',   value: aggregated?.nitrogen   ?? 72, color:'bg-green-500', status:'adequate', statusV:'green' },
    { label:'Phosphorus (P)', value: aggregated?.phosphorus ?? 38, color:'bg-red-500',   status:'critical', statusV:'red'   },
    { label:'Potassium (K)',  value: aggregated?.potassium  ?? 81, color:'bg-green-400', status:'adequate', statusV:'green' },
    { label:'Calcium (Ca)',   value: 55,                           color:'bg-amber-500', status:'low',      statusV:'amber' },
    { label:'Magnesium',      value: 65,                           color:'bg-blue-500',  status:'adequate', statusV:'green' },
  ];

  const cropSuitability = [
    { icon:'🌽', crop:'Maize',  score:88, v:'green' },
    { icon:'🫘', crop:'Beans',  score:82, v:'green' },
    { icon:'🥦', crop:'Kale',   score:76, v:'green' },
    { icon:'🍅', crop:'Tomato', score:54, v:'amber' },
    { icon:'🥔', crop:'Potato', score:38, v:'red'   },
  ];

  return (
    <AppLayout
      title="📡 IoT Smart Sensor Network"
      subtitle={`${onlineCount}/${devices.length || 6} devices online · Last sync: 2 min ago`}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowManual(true)} icon="✏️">Manual Entry</Button>
          <Button size="sm" icon="🤖" loading={isAnalyzing}
            onClick={() => runAnalysis({ use_latest_sensor: true })}>
            Run AI Analysis
          </Button>
        </div>
      }
    >
      {/* SENSOR GAUGES */}
      <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}
        className="grid grid-cols-4 sm:grid-cols-8 gap-4 mb-6">
        {sensors.map((s, i) => (
          <div key={i} className="card p-4 flex flex-col items-center gap-2 text-center">
            <SensorGauge value={s.value} max={s.max} unit={s.unit} color={s.color} size={72} icon={s.icon} />
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">{s.label}</div>
            <Badge variant={s.statusV}>{s.status}</Badge>
          </div>
        ))}
      </motion.div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Trend Chart */}
        <div className="xl:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">📊 24-Hour Sensor Trends</h3>
              <p className="text-xs text-gray-500 mt-0.5">Soil moisture & temperature over time</p>
            </div>
            <div className="flex gap-1.5">
              {['1h','6h','24h','7d'].map((t, i) => (
                <button key={t}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    i === 2
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                  }`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <canvas ref={trendRef} />
        </div>

        {/* NPK Nutrients */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">🧪 Soil Nutrients (NPK)</h3>
            <Badge variant="gray">Sensor B</Badge>
          </div>
          <div className="space-y-4 mb-4">
            {npkData.map((n) => (
              <MetricBar key={n.label} label={n.label} value={n.value} color={n.color} status={n.statusV} />
            ))}
          </div>
          <div className="alert-high rounded-xl p-3">
            <div className="font-semibold text-xs text-amber-700 dark:text-amber-400">🤖 AI Recommendation</div>
            <div className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
              Phosphorus critically low (38%). Apply DAP 100kg/ha at next planting. Foliar MAP spray 5g/L within 48h for quick fix.
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* AI Decisions */}
        <div className="xl:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">🤖 Active AI Farm Decisions</h3>
            <Badge variant="red">{decisionsData?.decisions?.length || 3} active</Badge>
          </div>
          <div className="space-y-3">
            {(decisionsData?.decisions || [
              { id:'1', priority:'high',   summary:'Late blight conditions active. 74% humidity + 24°C. Apply copper fungicide TODAY.' },
              { id:'2', priority:'medium', summary:'Phosphorus deficiency detected. Apply DAP 100kg/ha at next planting.' },
              { id:'3', priority:'medium', summary:'Field B soil moisture dropping. Irrigate 2,400L tomorrow at 6 AM.' },
            ]).map((d) => (
              <AlertCard
                key={d.id}
                priority={d.priority}
                title={d.decision_type ? `${d.decision_type.replace('_',' ')} Alert` : 'AI Farm Alert'}
                message={d.summary}
                actions={[{ label:'Mark Resolved', onClick:() => toast.success('Decision resolved!') }]}
              />
            ))}
          </div>
        </div>

        {/* Crop Suitability */}
        <div className="card p-6">
          <div className="font-bold text-gray-900 dark:text-white mb-1">🌾 Crop Suitability</div>
          <div className="text-xs text-gray-500 mb-4">Based on current sensor readings</div>
          <div className="space-y-3 mb-4">
            {cropSuitability.map((c) => (
              <div key={c.crop} className="flex items-center gap-3">
                <span className="text-2xl">{c.icon}</span>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{c.crop}</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{c.score}/100</span>
                  </div>
                  <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        c.v === 'green' ? 'bg-green-500' : c.v === 'amber' ? 'bg-amber-500' : 'bg-red-500'
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${c.score}%` }}
                      transition={{ duration: 1, delay: 0.2 }}
                    />
                  </div>
                </div>
                <Badge variant={c.v}>{c.score >= 75 ? 'Excellent' : c.score >= 55 ? 'Fair' : 'Risk'}</Badge>
              </div>
            ))}
          </div>
          <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-3 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
            🤖 <strong>AgriMind:</strong> "pH 6.8 and 62% moisture favour maize and beans. Tomatoes carry elevated fungal risk (74% humidity) — apply preventive fungicide weekly if planting."
          </div>
          <Button variant="outline" fullWidth size="sm" className="mt-3">Full Suitability Report →</Button>
        </div>
      </div>

      {/* DEVICE TABLE */}
      <div className="card p-6 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900 dark:text-white">📡 Connected Devices</h3>
          <Button size="sm" variant="outline" icon="➕">Add Device</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table w-full">
            <thead>
              <tr>
                <th>Device</th><th>Type</th><th>Field</th>
                <th>Battery</th><th>Signal</th><th>Status</th><th>Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name:'Multi-Sensor A',  type:'multi_sensor',  field:'Field A',    bat:87, sig:-62, online:true,  last:'Just now'  },
                { name:'Soil pH Sensor',  type:'soil_ph',       field:'Field B',    bat:54, sig:-71, online:true,  last:'2 min ago' },
                { name:'NPK Sensor C',    type:'npk',           field:'Field A',    bat:31, sig:-78, online:true,  last:'4 min ago' },
                { name:'Weather Station', type:'weather_station',field:'Farm HQ',   bat:92, sig:-55, online:true,  last:'1 min ago' },
                { name:'Water Flow Meter',type:'water_flow',    field:'Irrigation', bat:76, sig:-68, online:true,  last:'3 min ago' },
                { name:'CO₂ Sensor D',    type:'co2',           field:'Greenhouse', bat:8,  sig:-90, online:false, last:'1h ago'    },
              ].map((d) => (
                <tr key={d.name}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${d.online ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                      <span className="font-semibold text-gray-900 dark:text-white">{d.name}</span>
                    </div>
                  </td>
                  <td><span className="text-gray-500 capitalize">{d.type.replace('_',' ')}</span></td>
                  <td><span className="text-gray-600 dark:text-gray-400">{d.field}</span></td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${d.bat > 50 ? 'bg-green-500' : d.bat > 20 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width:`${d.bat}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium">{d.bat}%</span>
                    </div>
                  </td>
                  <td>
                    <span className={`text-xs font-medium ${d.sig > -70 ? 'text-green-600' : d.sig > -80 ? 'text-amber-600' : 'text-red-600'}`}>
                      {d.sig} dBm
                    </span>
                  </td>
                  <td><Badge variant={d.online ? 'green' : 'red'}>{d.online ? 'Online' : 'Offline'}</Badge></td>
                  <td><span className="text-xs text-gray-500">{d.last}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MANUAL READING MODAL */}
      {showManual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div initial={{ opacity:0, scale:0.95 }} animate={{ opacity:1, scale:1 }}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">✏️ Add Manual Reading</h3>
              <button onClick={() => setShowManual(false)}
                className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500">
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['soil_moisture','Moisture (%)'],['soil_ph','Soil pH'],
                ['air_temperature','Air Temp (°C)'],['air_humidity','Humidity (%)'],
                ['nitrogen','Nitrogen (ppm)'],['phosphorus','Phosphorus (ppm)'],
                ['potassium','Potassium (ppm)'],['ec','EC (µS/cm)'],
              ].map(([k, l]) => (
                <div key={k}>
                  <label className="form-label text-xs">{l}</label>
                  <input
                    type="number" step="0.1"
                    className="form-input text-sm py-2"
                    placeholder="e.g. 62"
                    value={manualReading[k] || ''}
                    onChange={e => setManualReading(r => ({ ...r, [k]: parseFloat(e.target.value) }))}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-5">
              <Button variant="ghost" onClick={() => setShowManual(false)} fullWidth>Cancel</Button>
              <Button onClick={handleManualSubmit} fullWidth icon="✅">Save Reading</Button>
            </div>
          </motion.div>
        </div>
      )}
    </AppLayout>
  );
}