import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, AlertCard, MetricBar, StatCard } from '../components/ui';
import { useIoT, useCropSuitability } from '../hooks';
import { iotAPI } from '../api';
import toast from 'react-hot-toast';

const TAB_LIST = [
  { id:'overview',   icon:'🧠', label:'AI Engine'       },
  { id:'irrigation', icon:'💧', label:'Irrigation'      },
  { id:'soil',       icon:'🧪', label:'Soil Analysis'   },
  { id:'pest',       icon:'🦟', label:'Pest Monitor'    },
  { id:'climate',    icon:'🌡️', label:'Climate'         },
  { id:'crops',      icon:'🌾', label:'Crop Suitability'},
];

export default function SmartFarmPage() {
  const [activeTab,    setActiveTab]    = useState('overview');
  const { aggregated, runAnalysis, isAnalyzing } = useIoT();
  const { analyze, isAnalyzing: isCropAnalyzing, result: cropResult } = useCropSuitability();
  const [irrigOverride, setIrrigOverride] = useState(false);
  const [pestSeverity,  setPestSeverity]  = useState('medium');

  const handleRunAI = () => {
    runAnalysis({ use_latest_sensor: true, crop_type: 'tomato' });
    toast.success('🤖 AI analysis triggered!');
  };

  const handleIrrigStart = async () => {
    setIrrigOverride(true);
    toast.success('💧 Irrigation started — 30 min schedule');
    setTimeout(() => setIrrigOverride(false), 3000);
  };

  const handleCropAnalysis = () => {
    analyze({ sensor_data: aggregated, use_latest_sensor: true });
  };

  return (
    <AppLayout
      title="🌱 Smart Farm AI Engine"
      subtitle="Full AI analysis · Irrigation · Pest prediction · Climate response · Crop guidance"
      actions={
        <Button icon="🤖" loading={isAnalyzing} onClick={handleRunAI}>
          Run Full AI Analysis
        </Button>
      }
    >
      {/* TAB BAR */}
      <div className="flex gap-1.5 flex-wrap mb-6 p-1.5 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit">
        {TAB_LIST.map(({ id, icon, label }) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === id
                ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}>
            <span>{icon}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">

        {/* ══════════ AI OVERVIEW ══════════ */}
        {activeTab === 'overview' && (
          <motion.div key="overview" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} className="space-y-6">
            <Card padding="p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">🤖 AgriMind Full Farm Intelligence Report</h3>
                  <p className="text-xs text-gray-500 mt-1">Generated just now · Confidence: 88% · Model v2.1.0</p>
                </div>
                <Badge variant="green"><span className="pulse-dot mr-1" />Live</Badge>
              </div>
              <div className="bg-gray-900 dark:bg-gray-950 rounded-2xl p-5 font-mono text-sm leading-relaxed overflow-x-auto">
                <div className="text-green-400 font-bold mb-3">
                  📊 AGRIMIND FARM INTELLIGENCE REPORT<br />
                  <span className="text-gray-500 font-normal text-xs">Generated: {new Date().toLocaleString('en-KE')} · Nakuru, Kenya</span>
                </div>
                <div className="text-gray-300 space-y-1">
                  {[
                    ['🌡️ CURRENT CONDITIONS', null],
                    ['Soil Moisture:',   `${aggregated?.soil_moisture ?? 62}% — adequate`],
                    ['Soil pH:',         `${aggregated?.soil_ph ?? 6.8} — optimal`],
                    ['Air Temperature:', `${aggregated?.air_temperature ?? 24}°C`],
                    ['Air Humidity:',    `${aggregated?.air_humidity ?? 74}% — ⚠️ ELEVATED`],
                    ['', null],
                    ['🌱 SOIL STATUS: Moderate Fertility (71/100)', null],
                    ['⚠️ Phosphorus deficiency — critical action needed', null],
                    ['', null],
                    ['💧 IRRIGATION: Field B needs water in ~18 hours', null],
                    ['Recommended: 2,400L at 6:00 AM tomorrow', null],
                    ['', null],
                    ['🦠 DISEASE RISK: HIGH', null],
                    ['• Late Blight: Active conditions — apply fungicide TODAY', null],
                    ['• Downy Mildew: Medium risk — preventive spray recommended', null],
                    ['', null],
                    ['🐛 PEST RISK: HIGH', null],
                    ['• Fall Armyworm: Scout maize whorls immediately', null],
                    ['• Aphids: Moderate pressure on kale — monitor', null],
                    ['', null],
                    ['🌾 TOP CROPS: Maize (88%) · Beans (82%) · Kale (76%)', null],
                    ['', null],
                    ['⚡ PRIORITY ACTIONS:', null],
                    ['1. [CRITICAL] Apply copper fungicide TODAY', null],
                    ['2. [HIGH] Foliar phosphorus spray within 48h', null],
                    ['3. [MEDIUM] Scout FAW in maize this afternoon', null],
                    ['4. [MEDIUM] Irrigate Field B — 2,400L at 6 AM', null],
                    ['', null],
                    ['⚠️ YIELD RISK: 12% if actions 1–2 untaken within 24h', null],
                  ].map(([key, val], i) => (
                    <div key={i} className={key.startsWith('•') || key.match(/^\d\./) ? 'ml-4' : ''}>
                      {val !== null ? (
                        <span>
                          <span className="text-green-400">{key} </span>
                          <span className="text-gray-200">{val}</span>
                        </span>
                      ) : (
                        <span className={key ? 'text-amber-300 font-semibold' : ''}>{key || '\u00A0'}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Risk Score Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label:'Disease Risk', score:72, color:'bg-red-500',    text:'text-red-600',    icon:'🦠' },
                { label:'Pest Risk',    score:68, color:'bg-amber-500',  text:'text-amber-600',  icon:'🐛' },
                { label:'Drought',      score:28, color:'bg-blue-500',   text:'text-blue-600',   icon:'💧' },
                { label:'Heat Stress',  score:35, color:'bg-orange-500', text:'text-orange-600', icon:'🌡️' },
                { label:'Flood',        score:15, color:'bg-cyan-500',   text:'text-cyan-600',   icon:'🌊' },
                { label:'Nutrient',     score:55, color:'bg-purple-500', text:'text-purple-600', icon:'🧪' },
              ].map(({ label, score, color, text, icon }) => (
                <div key={label} className="card p-4 text-center">
                  <div className="text-2xl mb-2">{icon}</div>
                  <div className={`text-2xl font-extrabold ${text}`}>{score}<span className="text-sm">%</span></div>
                  <div className="text-xs text-gray-500 mb-2">{label}</div>
                  <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <motion.div className={`h-full rounded-full ${color}`}
                      initial={{ width:0 }} animate={{ width:`${score}%` }} transition={{ duration:1 }} />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ══════════ IRRIGATION ══════════ */}
        {activeTab === 'irrigation' && (
          <motion.div key="irrigation" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <div className="xl:col-span-2 space-y-5">
                <div className="rounded-2xl p-6 bg-gradient-to-br from-blue-800 to-blue-600 text-white relative overflow-hidden">
                  <div className="absolute -right-8 -top-8 text-9xl opacity-10">💧</div>
                  <div className="text-sm font-semibold opacity-80 mb-1">Next Scheduled Irrigation</div>
                  <div className="text-3xl font-black mb-1">Tomorrow — 6:00 AM</div>
                  <div className="text-base opacity-85">AI-recommended · 4,200 liters · 28 minutes</div>
                  <div className="grid grid-cols-3 gap-3 mt-5">
                    {[['💧 Water','4,200L'],['⏱️ Duration','28 min'],['🌡️ Temp','24°C']].map(([l,v]) => (
                      <div key={l} className="bg-white/15 rounded-xl p-3">
                        <div className="text-lg font-bold">{v}</div>
                        <div className="text-xs opacity-75">{l}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌾 Field Irrigation Status</h3>
                  <div className="space-y-4">
                    {[
                      { field:'Field A — Maize (4.2 ha)',    moisture:72, status:'adequate',       badge:'green', next:'Tomorrow'   },
                      { field:'Field B — Tomatoes (2.8 ha)', moisture:52, status:'Irrigate in 18h',badge:'amber', next:'Today 6 PM' },
                      { field:'Field C — Kale (1.6 ha)',     moisture:68, status:'adequate',       badge:'green', next:'Day after'  },
                      { field:'Field D — Beans (2.0 ha)',    moisture:59, status:'monitor',        badge:'amber', next:'Tomorrow AM'},
                    ].map(({ field, moisture, status, badge, next }) => (
                      <div key={field} className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                        <div className="flex-1">
                          <div className="font-semibold text-sm text-gray-900 dark:text-white mb-1">{field}</div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${moisture > 60 ? 'bg-green-500' : moisture > 45 ? 'bg-amber-500' : 'bg-red-500'}`}
                                style={{ width:`${moisture}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-gray-500">{moisture}%</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={badge}>{status}</Badge>
                          <div className="text-xs text-gray-500 mt-1">Next: {next}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">💧 Water Usage Analytics</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                      { label:'This Week',   value:'18,400L', change:'▼ 23% vs last week',   color:'text-green-600'  },
                      { label:'This Month',  value:'62,800L', change:'▼ 18% vs last month',  color:'text-green-600'  },
                      { label:'Water Saved', value:'14,200L', change:'vs manual irrigation',  color:'text-blue-600'   },
                      { label:'Efficiency',  value:'94%',     change:'drip vs flood',          color:'text-purple-600' },
                    ].map(({ label, value, change, color }) => (
                      <div key={label} className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3 text-center">
                        <div className={`text-xl font-extrabold ${color}`}>{value}</div>
                        <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mt-0.5">{label}</div>
                        <div className="text-[10px] text-gray-400 mt-1">{change}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <div className="space-y-5">
                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">⚡ Manual Override</h3>
                  <div className="space-y-3">
                    <Button fullWidth icon="▶️" onClick={handleIrrigStart} loading={irrigOverride}>
                      {irrigOverride ? 'Irrigating...' : 'Start Irrigation Now'}
                    </Button>
                    <Button fullWidth variant="outline" icon="⏹️">Stop All Irrigation</Button>
                    <Button fullWidth variant="ghost"   icon="📅">Edit Schedule</Button>
                  </div>
                  <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-700 dark:text-amber-400">
                    ⚠️ Manual override will pause AI-scheduled irrigation for 4 hours.
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">🧠 AI Irrigation Logic</h3>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl font-mono text-xs leading-relaxed text-gray-700 dark:text-gray-300">
                    <span className="text-green-500">IF</span> soil_moisture &lt; 55%<br />
                    <span className="text-blue-500">AND</span> temperature &gt; 25°C<br />
                    <span className="text-blue-500">AND</span> no rain forecast (24h)<br />
                    <span className="text-amber-500">THEN</span> trigger_irrigation()<br />
                    <span className="text-purple-500">SET</span> water_quantity = 2400L<br />
                    <span className="text-purple-500">SET</span> time = "6:00 AM"
                  </div>
                  <div className="text-xs text-gray-500 leading-relaxed mt-3">
                    💡 AI saves up to 40% water vs fixed schedules by adapting to real-time soil and weather data.
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">💡 Efficiency Tips</h3>
                  <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                    {[
                      'Drip irrigation saves 40–60% vs flood',
                      'Mulching reduces evaporation by 30%',
                      'Water in early morning (5–7 AM)',
                      'Group crops by water needs',
                      'Fix leaking pipes — 20% water loss common',
                    ].map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-green-500 mt-0.5 flex-shrink-0">✓</span>{tip}
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════════ SOIL ANALYSIS ══════════ */}
        {activeTab === 'soil' && (
          <motion.div key="soil" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-5">🧪 Soil Health Report</h3>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {[
                    { label:'Soil Fertility', value:'71/100', sub:'Moderate',            color:'text-amber-600' },
                    { label:'Soil Type',       value:'Loam',   sub:'Good water retention',color:'text-green-600' },
                    { label:'pH Status',        value:'6.8',    sub:'✓ Optimal',           color:'text-green-600' },
                    { label:'Organic Matter',   value:'2.8%',   sub:'Moderate',            color:'text-amber-600' },
                  ].map(({ label, value, sub, color }) => (
                    <div key={label} className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4">
                      <div className="text-xs text-gray-500 uppercase font-bold mb-1">{label}</div>
                      <div className={`text-xl font-extrabold ${color}`}>{value}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{sub}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-4">
                  {[
                    { label:'Nitrogen (N)',   val:72, color:'bg-green-500', status:'adequate', statusV:'green' },
                    { label:'Phosphorus (P)', val:38, color:'bg-red-500',   status:'critical', statusV:'red'   },
                    { label:'Potassium (K)',  val:81, color:'bg-green-400', status:'adequate', statusV:'green' },
                    { label:'Calcium (Ca)',   val:55, color:'bg-amber-500', status:'low',      statusV:'amber' },
                    { label:'Magnesium',      val:65, color:'bg-blue-400',  status:'adequate', statusV:'green' },
                    { label:'Organic Matter', val:56, color:'bg-amber-400', status:'moderate', statusV:'amber' },
                  ].map((n) => (
                    <MetricBar key={n.label} label={n.label} value={n.val} color={n.color} status={n.statusV} />
                  ))}
                </div>
              </Card>

              <div className="space-y-5">
                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌱 AI Fertilizer Plan</h3>
                  <div className="space-y-3">
                    {[
                      { product:'DAP (18-46-0)',      urgency:'high',   color:'border-red-400',   action:'Apply 100 kg/ha at next planting. Corrects critical P deficiency.'                       },
                      { product:'Foliar MAP Spray',    urgency:'high',   color:'border-amber-400', action:'Quick fix: 5g/L MAP spray on leaves within 48 hours for immediate P uptake.'              },
                      { product:'Agricultural Lime',   urgency:'low',    color:'border-green-400', action:'pH is optimal. No liming needed this season. Re-test in 6 months.'                       },
                      { product:'Organic Manure',      urgency:'low',    color:'border-blue-400',  action:'Apply 5,000 kg/ha well-composted manure before next planting to improve soil structure.' },
                    ].map(({ product, urgency, color, action }) => (
                      <div key={product} className={`p-4 rounded-xl border-l-4 bg-gray-50 dark:bg-gray-800/50 ${color}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-gray-900 dark:text-white">{product}</span>
                          <Badge variant={urgency === 'high' ? 'red' : urgency === 'medium' ? 'amber' : 'green'}>
                            {urgency}
                          </Badge>
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{action}</div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">📅 Soil Correction Timeline</h3>
                  <div className="space-y-3">
                    {[
                      { when:'Today',        action:'Foliar phosphorus spray — quick fix'                  },
                      { when:'This week',    action:'Scout for micronutrient deficiency symptoms'           },
                      { when:'Next planting',action:'Apply DAP 100kg/ha + organic manure 5t/ha'            },
                      { when:'6 months',     action:'Repeat soil test to track improvement'                },
                    ].map(({ when, action }) => (
                      <div key={when} className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5 bg-gray-200 dark:bg-gray-700 text-gray-500">
                          ○
                        </div>
                        <div>
                          <div className="text-xs font-bold text-green-600 dark:text-green-400">{when}</div>
                          <div className="text-sm text-gray-700 dark:text-gray-300">{action}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════════ PEST MONITOR ══════════ */}
        {activeTab === 'pest' && (
          <motion.div key="pest" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <div className="xl:col-span-2 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {[
                    { icon:'🐛', pest:'Fall Armyworm', level:'HIGH',   color:'red',   score:78 },
                    { icon:'🦗', pest:'Aphids',        level:'MEDIUM', color:'amber', score:52 },
                    { icon:'🕷️', pest:'Spider Mites',  level:'LOW',    color:'green', score:22 },
                    { icon:'🐝', pest:'Whitefly',      level:'MEDIUM', color:'amber', score:48 },
                    { icon:'🐌', pest:'Cutworm',       level:'LOW',    color:'green', score:18 },
                    { icon:'🦎', pest:'Thrips',        level:'LOW',    color:'green', score:15 },
                  ].map(({ icon, pest, level, color, score }) => (
                    <div key={pest} className="card p-4 text-center">
                      <div className="text-3xl mb-2">{icon}</div>
                      <div className="font-bold text-sm text-gray-900 dark:text-white mb-1">{pest}</div>
                      <div className={`text-xl font-extrabold mb-2 text-${color}-600`}>{score}%</div>
                      <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mb-2">
                        <div className={`h-full rounded-full bg-${color}-500`} style={{ width:`${score}%` }} />
                      </div>
                      <Badge variant={color}>{level} RISK</Badge>
                    </div>
                  ))}
                </div>

                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🚨 Active Pest Threats</h3>
                  <div className="space-y-4">
                    <AlertCard priority="high" title="🐛 Fall Armyworm — HIGH RISK"
                      message="Current temperature (24°C) is optimal for FAW development. Scout maize whorls daily for frass and feeding damage. Check 20 plants per field. Treat when >20% show damage."
                      actions={[{ label:'Log Trap Event', onClick:() => toast.success('Pest event logged!') }]} />
                    <AlertCard priority="medium" title="🦗 Aphid Pressure — MODERATE"
                      message="74% humidity with 24°C favours aphid colonies. Inspect growing tips and leaf undersides on kale and tomatoes. Apply neem oil if colonies of 10+ found on 30% of plants." />
                    <AlertCard priority="low" title="🌿 Biological Controls Active"
                      message="Ladybird beetles observed in Field A — natural aphid predators. Avoid broad-spectrum pesticides that would kill beneficial insects." />
                  </div>
                </Card>
              </div>

              <div className="space-y-5">
                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">📋 Log Pest Event</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="form-label">Pest Detected</label>
                      <select className="form-input">
                        <option>Fall Armyworm</option>
                        <option>Aphids</option>
                        <option>Whitefly</option>
                        <option>Spider Mites</option>
                        <option>Cutworm</option>
                        <option>Locust</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Count Found</label>
                      <input type="number" className="form-input" placeholder="e.g. 45" />
                    </div>
                    <div>
                      <label className="form-label">Severity</label>
                      <div className="flex gap-2">
                        {['low','medium','high','critical'].map((s) => (
                          <button key={s} onClick={() => setPestSeverity(s)}
                            className={`flex-1 py-2 rounded-xl text-xs font-bold capitalize transition-all border ${
                              pestSeverity === s
                                ? (s === 'critical' ? 'bg-red-600 text-white border-red-600'
                                   : s === 'high' ? 'bg-amber-500 text-white border-amber-500'
                                   : s === 'medium' ? 'bg-blue-500 text-white border-blue-500'
                                   : 'bg-green-500 text-white border-green-500')
                                : 'border-gray-200 dark:border-gray-700 text-gray-500'
                            }`}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="form-label">Field / Location</label>
                      <input type="text" className="form-input" placeholder="e.g. Field A, row 3" />
                    </div>
                    <Button fullWidth icon="📋" onClick={() => toast.success('Pest event logged! AI recommendations sent.')}>
                      Log & Get AI Advice
                    </Button>
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">⏰ Optimal Spray Timing</h3>
                  <div className="space-y-2.5">
                    {[
                      { time:'Best: 6–9 AM',         reason:'Cool, low wind, high humidity dispersal',    ok:true  },
                      { time:'OK: 4–6 PM',            reason:'After peak heat, calm conditions',           ok:true  },
                      { time:'Avoid: 10 AM–3 PM',     reason:'High evaporation, UV degradation',          ok:false },
                      { time:'Never: Before rain',    reason:'Wash-off wastes product and money',          ok:false },
                    ].map(({ time, reason, ok }) => (
                      <div key={time} className={`flex items-start gap-2.5 p-3 rounded-xl ${ok ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                        <span className={`mt-0.5 text-base ${ok ? 'text-green-500' : 'text-red-500'}`}>{ok ? '✓' : '✗'}</span>
                        <div>
                          <div className={`text-xs font-bold ${ok ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>{time}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{reason}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════════ CLIMATE ══════════ */}
        {activeTab === 'climate' && (
          <motion.div key="climate" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="space-y-5">
                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-5">🌡️ Current Climate Conditions</h3>
                  <div className="grid grid-cols-2 gap-4 mb-5">
                    {[
                      { label:'Temperature',    value:'24°C',     cls:'Optimal',       color:'green' },
                      { label:'Humidity',       value:'74%',      cls:'High — Monitor',color:'amber' },
                      { label:'Wind Speed',     value:'12 km/h',  cls:'Safe to spray', color:'green' },
                      { label:'UV Index',       value:'6.2',      cls:'Moderate',      color:'amber' },
                      { label:'Air Pressure',   value:'1013 hPa', cls:'Normal',        color:'green' },
                      { label:'VPD',            value:'0.82 kPa', cls:'Optimal',       color:'green' },
                    ].map(({ label, value, cls, color }) => (
                      <div key={label} className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                        <div className="text-xs text-gray-500 font-semibold mb-1">{label}</div>
                        <div className="text-xl font-extrabold text-gray-900 dark:text-white">{value}</div>
                        <Badge variant={color} className="mt-1">{cls}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🤖 AI Climate Recommendations</h3>
                  <div className="space-y-3">
                    <AlertCard priority="high"   title="💦 High Humidity — Disease Risk" message='"74% humidity elevates fungal disease risk significantly. Apply preventive copper fungicide within 24 hours on tomatoes and potatoes."' />
                    <AlertCard priority="medium" title="🌧️ Rain Forecast Tomorrow"       message='"6.2mm rain expected tomorrow morning. Postpone all fertilizer application until soil dries. Good window for transplanting."' />
                    <AlertCard priority="low"    title="✅ Safe Spray Window"             message='"Wind at 12 km/h — within safe spray parameters. Best window: 6–9 AM today before afternoon wind picks up."' />
                    <AlertCard priority="low"    title="☀️ Irrigation Timing"            message='"Temperature 24°C — moderate evaporation. Schedule irrigation for 6 AM to maximise absorption before heat."' />
                  </div>
                </Card>
              </div>

              <div className="space-y-5">
                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">📅 5-Day Forecast</h3>
                  <div className="space-y-3">
                    {[
                      { day:'Today',     icon:'☀️', high:26, low:16, rain:0,   action:'Spray fungicide (good window)',      v:'green' },
                      { day:'Tomorrow',  icon:'🌦️', high:22, low:15, rain:6.2, action:'No spraying — rain. Transplant OK',  v:'amber' },
                      { day:'Wednesday', icon:'☁️', high:20, low:14, rain:2.1, action:'Scout for disease after rain',       v:'amber' },
                      { day:'Thursday',  icon:'☀️', high:28, low:17, rain:0,   action:'Fertilize & irrigate in morning',    v:'green' },
                      { day:'Friday',    icon:'🌤️', high:27, low:18, rain:0,   action:'Good harvest weather',              v:'green' },
                    ].map(({ day, icon, high, low, rain, action, v }) => (
                      <div key={day} className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                        <div className="text-2xl w-8">{icon}</div>
                        <div className="w-20">
                          <div className="font-bold text-sm text-gray-900 dark:text-white">{day}</div>
                          <div className="text-xs text-gray-500">{high}° / {low}°</div>
                          {rain > 0 && <div className="text-xs text-blue-500">🌧 {rain}mm</div>}
                        </div>
                        <div className="flex-1 text-xs text-gray-600 dark:text-gray-400">{action}</div>
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${v === 'green' ? 'bg-green-500' : 'bg-amber-500'}`} />
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">📅 Planting Calendar</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { crop:'🌽 Maize',    plant:'Mar–Apr',    harvest:'Aug–Sep',   badge:'green', status:'In Season'    },
                      { crop:'🍅 Tomatoes', plant:'Sep–Oct',    harvest:'Dec–Jan',   badge:'amber', status:'Off Season'   },
                      { crop:'🥦 Kale',     plant:'Year-round', harvest:'6–8 weeks', badge:'green', status:'Plant Now'    },
                      { crop:'🫘 Beans',    plant:'Oct–Nov',    harvest:'Jan–Feb',   badge:'amber', status:'Prepare Soon' },
                    ].map(({ crop, plant, harvest, badge, status }) => (
                      <div key={crop} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                        <div className="font-bold text-sm text-gray-900 dark:text-white mb-1">{crop}</div>
                        <div className="text-xs text-gray-500">Plant: {plant}</div>
                        <div className="text-xs text-gray-500">Harvest: {harvest}</div>
                        <Badge variant={badge} className="mt-2">{status}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════════ CROP SUITABILITY ══════════ */}
        {activeTab === 'crops' && (
          <motion.div key="crops" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <div className="xl:col-span-2 space-y-5">
                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-2">🌾 AI Crop Suitability Analyzer</h3>
                  <p className="text-sm text-gray-500 mb-5">AI analyses your soil, weather, and location to recommend the best crops to grow.</p>
                  <Button icon="🧠" loading={isCropAnalyzing} onClick={handleCropAnalysis} size="lg">
                    Analyze My Farm Now
                  </Button>
                </Card>

                <Card padding="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-gray-900 dark:text-white">🏆 Crop Suitability Rankings</h3>
                    <Badge variant="gray">Current conditions</Badge>
                  </div>
                  <div className="space-y-4">
                    {(cropResult?.results || [
                      { icon:'🌽', crop:'Maize',  score:88, suitability:'Excellent',       recommended:true,  reasons:['✓ pH 6.8 ideal','✓ Moisture adequate','✓ Temperature optimal'], warnings:[]                                                    },
                      { icon:'🫘', crop:'Beans',  score:82, suitability:'Good',             recommended:true,  reasons:['✓ pH suitable','✓ Drought tolerant'],                         warnings:['⚠ Low P may affect nodulation']                    },
                      { icon:'🥦', crop:'Kale',   score:76, suitability:'Good',             recommended:true,  reasons:['✓ Year-round crop','✓ Fast harvest (45 days)'],              warnings:['⚠ Monitor for aphids']                             },
                      { icon:'🍅', crop:'Tomato', score:54, suitability:'Fair',             recommended:false, reasons:['✓ pH suitable'],                                              warnings:['⚠ High fungal risk (74% humidity)','⚠ Apply weekly fungicide'] },
                      { icon:'🥔', crop:'Potato', score:38, suitability:'Not Recommended',  recommended:false, reasons:[],                                                             warnings:['✗ Temperature too high (24°C, need <22°C)','✗ Blight risk critical'] },
                    ]).map(({ icon, crop, score, suitability, recommended, reasons, warnings }) => (
                      <div key={crop}
                        className={`p-4 rounded-2xl border-2 transition-all ${
                          recommended
                            ? 'border-green-200 dark:border-green-800/50 bg-green-50/50 dark:bg-green-900/10'
                            : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/30'
                        }`}>
                        <div className="flex items-center gap-4 mb-3">
                          <span className="text-3xl">{icon}</span>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <div className="font-bold text-gray-900 dark:text-white">{crop}</div>
                              <div className="font-extrabold text-xl text-gray-900 dark:text-white">
                                {score}<span className="text-sm text-gray-500">/100</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                <motion.div
                                  className={`h-full rounded-full ${score >= 75 ? 'bg-green-500' : score >= 55 ? 'bg-amber-500' : 'bg-red-500'}`}
                                  initial={{ width:0 }} animate={{ width:`${score}%` }} transition={{ duration:0.8 }}
                                />
                              </div>
                              <Badge variant={recommended ? 'green' : score >= 50 ? 'amber' : 'red'}>{suitability}</Badge>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {reasons.map((r) => (
                            <span key={r} className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full">{r}</span>
                          ))}
                          {warnings.map((w) => (
                            <span key={w} className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full">{w}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <div className="space-y-5">
                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">🤖 AI Farm Narrative</h3>
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 text-sm text-gray-700 dark:text-gray-300 leading-relaxed border border-gray-200 dark:border-gray-700">
                    {cropResult?.ai_narrative ||
                      '"Your soil pH 6.8 and 62% moisture are excellent for maize and beans. Current humidity (74%) creates elevated fungal risk — tomatoes and potatoes are not recommended without intensive fungicide management.\n\nTop recommendation: Plant maize (88/100) for best returns this season. Intercrop with beans to maximise land use and nitrogen fixation.\n\nExpected yield with AI recommendations: Maize 5.8 t/ha (28% above regional average)."'}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">📊 Input Conditions Used</h3>
                  <div className="space-y-2 text-sm">
                    {[
                      ['Soil pH',         `${aggregated?.soil_ph       ?? 6.8}`],
                      ['Soil Moisture',    `${aggregated?.soil_moisture ?? 62}%`],
                      ['Air Temperature',  `${aggregated?.air_temperature ?? 24}°C`],
                      ['Humidity',         `${aggregated?.air_humidity  ?? 74}%`],
                      ['Nitrogen',         `${aggregated?.nitrogen      ?? 72} ppm`],
                      ['Phosphorus',       `${aggregated?.phosphorus    ?? 38} ppm (low)`],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between border-b border-gray-100 dark:border-gray-800 pb-1.5 last:border-0">
                        <span className="text-gray-500">{k}</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{v}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-3">💰 Profitability Estimate</h3>
                  <div className="space-y-3">
                    {[
                      { crop:'🌽 Maize', yield:'5.8 t/ha', price:'KES 48/kg', revenue:'~KES 278,400' },
                      { crop:'🫘 Beans', yield:'1.8 t/ha', price:'KES 90/kg', revenue:'~KES 162,000' },
                    ].map(({ crop, yield: y, price, revenue }) => (
                      <div key={crop} className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/50 rounded-xl p-3">
                        <div className="font-bold text-sm text-gray-900 dark:text-white mb-1.5">{crop}</div>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div><div className="text-gray-500">Yield</div><div className="font-semibold text-gray-800 dark:text-gray-200">{y}</div></div>
                          <div><div className="text-gray-500">Price</div><div className="font-semibold text-gray-800 dark:text-gray-200">{price}</div></div>
                          <div><div className="text-gray-500">Revenue</div><div className="font-semibold text-green-700 dark:text-green-400">{revenue}</div></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </AppLayout>
  );
}