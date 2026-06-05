import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, StatCard, AlertCard } from '../components/ui';
import { storageAPI } from '../api';
import toast from 'react-hot-toast';

export default function StoragePage() {
  const [activeStore, setActiveStore] = useState('wh1');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newFacility, setNewFacility] = useState({ name:'', location:'', capacity_kg:'' });

  const WAREHOUSES = [
    {
      id: 'wh1', name: 'Warehouse A — Nakuru', location: 'Industrial Area, Nakuru',
      capacity_kg: 50000, current_stock_kg: 22600,
      temperature: 18, humidity: 52, pest_status: 'alert',
      stocks: [
        { crop:'Maize', quantity_kg:18400, quality:'Grade A', stored_date:'2025-04-10', expiry:'2025-10-10', value_kes:883200 },
        { crop:'Beans', quantity_kg:4200,  quality:'Grade B', stored_date:'2025-05-01', expiry:'2025-11-01', value_kes:378000 },
      ],
    },
    {
      id: 'wh2', name: 'Warehouse B — Nakuru', location: 'Lanet Road, Nakuru',
      capacity_kg: 30000, current_stock_kg: 8400,
      temperature: 16, humidity: 48, pest_status: 'clear',
      stocks: [
        { crop:'Sorghum', quantity_kg:8400, quality:'Grade A', stored_date:'2025-04-20', expiry:'2025-10-20', value_kes:302400 },
      ],
    },
  ];

  const wh = WAREHOUSES.find(w => w.id === activeStore) || WAREHOUSES[0];
  const usedPct = Math.round((wh.current_stock_kg / wh.capacity_kg) * 100);

  const handleAddFacility = async () => {
    if (!newFacility.name || !newFacility.capacity_kg) return toast.error('Fill all required fields');
    try {
      await storageAPI.create({ ...newFacility, capacity_kg: parseFloat(newFacility.capacity_kg) });
      toast.success('Storage facility added!');
      setShowAddModal(false);
      setNewFacility({ name:'', location:'', capacity_kg:'' });
    } catch { toast.error('Failed to add facility'); }
  };

  return (
    <AppLayout
      title="🏭 Storage & Post-Harvest"
      subtitle="Warehouse monitoring · Environment sensors · AI pest prevention · Stock management"
      actions={<Button icon="➕" onClick={() => setShowAddModal(true)}>Add Facility</Button>}
    >
      {/* STATS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon="🏭" label="Total Capacity"     value="80,000 kg" change="2 facilities"     color="green"  />
        <StatCard icon="📦" label="Current Stock"      value="31,000 kg" change="38.8% utilized"   color="amber"  />
        <StatCard icon="💰" label="Stock Value"        value="KES 1.56M" change="↑ 8% this month"  color="blue"   />
        <StatCard icon="⚠️" label="Active Alerts"     value="1"         change="Pest sensor alert" color="red"    />
      </div>

      {/* WAREHOUSE TABS */}
      <div className="flex gap-2 mb-6">
        {WAREHOUSES.map(w => (
          <button key={w.id} onClick={() => setActiveStore(w.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${activeStore===w.id ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-green-400 bg-white dark:bg-gray-900'}`}>
            {w.name.split('—')[0].trim()}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* LEFT - main */}
        <div className="xl:col-span-2 space-y-5">
          {/* Capacity banner */}
          <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }}
            className="rounded-2xl p-6 bg-gradient-to-br from-purple-800 to-purple-600 text-white relative overflow-hidden">
            <div className="absolute -right-8 -top-8 text-9xl opacity-10">🏭</div>
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-lg font-black">{wh.name}</div>
                <div className="text-sm opacity-75 mt-0.5">📍 {wh.location}</div>
              </div>
              <Badge variant={wh.pest_status === 'clear' ? 'green' : 'red'}>
                {wh.pest_status === 'clear' ? '✓ All Clear' : '⚠️ Pest Alert'}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <div className="text-xs opacity-70 mb-1">Capacity</div>
                <div className="text-2xl font-black">{(wh.capacity_kg/1000).toFixed(0)}t</div>
              </div>
              <div>
                <div className="text-xs opacity-70 mb-1">In Stock</div>
                <div className="text-2xl font-black">{(wh.current_stock_kg/1000).toFixed(1)}t</div>
              </div>
              <div>
                <div className="text-xs opacity-70 mb-1">Available</div>
                <div className="text-2xl font-black text-green-300">{((wh.capacity_kg - wh.current_stock_kg)/1000).toFixed(1)}t</div>
              </div>
            </div>
            <div className="text-xs opacity-75 mb-2">Capacity Used — {usedPct}%</div>
            <div className="h-3 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-green-400 to-green-300" style={{ width:`${usedPct}%` }} />
            </div>
          </motion.div>

          {/* Environment monitoring */}
          <Card padding="p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌡️ Environment Monitoring</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { icon:'🌡️', label:'Temperature',   value:`${wh.temperature}°C`, ok: wh.temperature <= 20, okLabel:'Optimal', warnLabel:'Too Warm' },
                { icon:'💧', label:'Humidity',       value:`${wh.humidity}%`,     ok: wh.humidity <= 60,    okLabel:'Safe',    warnLabel:'High — Mold Risk' },
                { icon:'🐀', label:'Pest Sensor',    value: wh.pest_status,       ok: wh.pest_status==='clear', okLabel:'Clear', warnLabel:'Activity Detected' },
                { icon:'💨', label:'Air Circulation', value:'Good',               ok: true, okLabel:'Normal', warnLabel:'Poor' },
              ].map(({ icon, label, value, ok, okLabel, warnLabel }) => (
                <div key={label} className={`p-4 rounded-xl text-center border ${ok ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'}`}>
                  <div className="text-2xl mb-2">{icon}</div>
                  <div className={`text-base font-bold capitalize ${ok ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>{value}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{label}</div>
                  <Badge variant={ok ? 'green' : 'amber'} className="mt-2">{ok ? okLabel : warnLabel}</Badge>
                </div>
              ))}
            </div>
          </Card>

          {/* Stock table */}
          <Card padding="p-0 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white">📦 Current Stock</h3>
              <Button size="sm" variant="outline" icon="➕">Add Stock</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr><th>Crop</th><th>Quantity</th><th>Quality</th><th>Stored</th><th>Expiry</th><th>Value (KES)</th></tr>
                </thead>
                <tbody>
                  {wh.stocks.map((s) => (
                    <tr key={s.crop}>
                      <td className="font-semibold text-gray-900 dark:text-white">{s.crop}</td>
                      <td>{s.quantity_kg.toLocaleString()} kg</td>
                      <td><Badge variant={s.quality==='Grade A' ? 'green' : 'amber'}>{s.quality}</Badge></td>
                      <td className="text-xs">{new Date(s.stored_date).toLocaleDateString('en-KE')}</td>
                      <td className="text-xs">{new Date(s.expiry).toLocaleDateString('en-KE')}</td>
                      <td className="font-bold text-green-600">KES {s.value_kes.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* RIGHT - recommendations */}
        <div className="space-y-5">
          <Card padding="p-5">
            <h3 className="font-bold text-gray-900 dark:text-white mb-4">🤖 AI Recommendations</h3>
            <div className="space-y-3">
              {wh.pest_status !== 'clear' && (
                <AlertCard priority="high" title="🐀 Rodent Activity"
                  message="Motion sensor triggered at 2:14 AM in Bay 3. Physical inspection required today." />
              )}
              <AlertCard priority="medium" title="📅 Sell Maize within 45 Days"
                message="Based on moisture 13.2%, quality maintained until end of June. Price trending up — good time to hold." />
              <AlertCard priority="low" title="✅ Beans Quality Good"
                message="Ideal storage conditions. 4,200 kg ready for market at KES 90/kg. List on AgriMind Marketplace." />
            </div>
          </Card>

          <Card padding="p-5">
            <h3 className="font-bold text-gray-900 dark:text-white mb-4">🐛 Pest Prevention Guide</h3>
            <div className="space-y-3">
              {[
                { step:1, action:'Apply Actellic Super at 10g per 100kg grain before storage' },
                { step:2, action:'Use PICS hermetic bags — zero oxygen prevents all grain pests without chemicals' },
                { step:3, action:'Weekly inspection — check for weevil holes, heating, musty smell, clumping' },
                { step:4, action:'Seal all entry points >6mm. Set rodent traps and check weekly' },
                { step:5, action:'Keep surroundings clean. Remove crop debris within 20m of facility' },
              ].map(({ step, action }) => (
                <div key={step} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                    {step}
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{action}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card padding="p-5">
            <h3 className="font-bold text-gray-900 dark:text-white mb-3">📊 Safe Storage Thresholds</h3>
            <div className="space-y-2.5 text-sm">
              {[
                ['🌡️ Temperature',  '< 20°C',      wh.temperature <= 20],
                ['💧 Humidity',     '< 60%',        wh.humidity <= 60],
                ['🌾 Grain Moisture','< 13.5%',     true],
                ['💨 Ventilation',  '> 6 air changes/h', true],
              ].map(([label, threshold, ok]) => (
                <div key={label} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                  <span className="text-gray-600 dark:text-gray-400">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">{threshold}</span>
                    <span className={ok ? 'text-green-500' : 'text-red-500'}>{ok ? '✓' : '✗'}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ADD FACILITY MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div initial={{ opacity:0,scale:0.95 }} animate={{ opacity:1,scale:1 }}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">🏭 Add Storage Facility</h3>
              <button onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500">✕</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="form-label">Facility Name *</label>
                <input className="form-input" placeholder="e.g. Warehouse C — Eldoret" value={newFacility.name} onChange={e => setNewFacility(f => ({...f, name:e.target.value}))} />
              </div>
              <div>
                <label className="form-label">Location</label>
                <input className="form-input" placeholder="e.g. Industrial Road, Eldoret" value={newFacility.location} onChange={e => setNewFacility(f => ({...f, location:e.target.value}))} />
              </div>
              <div>
                <label className="form-label">Capacity (kg) *</label>
                <input type="number" className="form-input" placeholder="e.g. 50000" value={newFacility.capacity_kg} onChange={e => setNewFacility(f => ({...f, capacity_kg:e.target.value}))} />
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setShowAddModal(false)} fullWidth>Cancel</Button>
                <Button onClick={handleAddFacility} fullWidth icon="✅">Add Facility</Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AppLayout>
  );
}