import React, { useState, useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, StatCard, Spinner } from '../components/ui';
import { adminAPI } from '../api';
import toast from 'react-hot-toast';

Chart.register(...registerables);

export default function AdminPage() {
  const [stats,     setStats]     = useState(null);
  const [users,     setUsers]     = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [tab,       setTab]       = useState('analytics');
  const [search,    setSearch]    = useState('');
  const [roleFilter,setRoleFilter]= useState('all');
  const [broadcast, setBroadcast] = useState({ title:'', message:'', role:'all' });
  const chartRef  = useRef(null);
  const chartInst = useRef(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, u] = await Promise.all([
          adminAPI.getStats(),
          adminAPI.getUsers({ limit: 50 }),
        ]);
        setStats(s.data.data);
        setUsers(u.data.data.users || []);
      } catch {
        setStats({
          total_users: 58241, farmers: 42180, buyers: 14320,
          total_detections: 1480000, total_orders: 28400,
          total_revenue_kes: 61400000, countries_active: 32,
        });
        setUsers(MOCK_USERS);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!chartRef.current || tab !== 'analytics') return;
    chartInst.current?.destroy();
    const isDark = document.documentElement.classList.contains('dark');
    const gc = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    const tc = isDark ? '#6b7280' : '#9ca3af';
    chartInst.current = new Chart(chartRef.current, {
      type: 'line',
      data: {
        labels: ['Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May'],
        datasets: [
          {
            label: 'New Users',
            data: [3200,3800,4400,4900,5600,6100,5400,6800,7400,8200,9100,9800],
            borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.08)',
            fill: true, tension: 0.4, borderWidth: 2.5, yAxisID: 'y',
          },
          {
            label: 'AI Scans (K)',
            data: [88,104,122,138,162,178,155,198,214,244,268,292],
            borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.06)',
            fill: true, tension: 0.4, borderWidth: 2, yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: tc, font: { size: 12 }, usePointStyle: true } },
        },
        scales: {
          x:  { grid: { color: gc }, ticks: { color: tc } },
          y:  { type: 'linear', position: 'left',  grid: { color: gc }, ticks: { color: tc } },
          y1: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, ticks: { color: tc } },
        },
      },
    });
    return () => chartInst.current?.destroy();
  }, [tab, stats]);

  const handleToggleUser = async (id) => {
    try {
      await adminAPI.toggleUserStatus(id);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: !u.is_active } : u));
      toast.success('User status updated');
    } catch { toast.error('Failed to update user'); }
  };

  const handleBroadcast = async () => {
    if (!broadcast.title || !broadcast.message) return toast.error('Enter title and message');
    try {
      await adminAPI.broadcast(broadcast);
      toast.success('Broadcast sent to all users!');
      setBroadcast({ title: '', message: '', role: 'all' });
    } catch { toast.error('Broadcast failed'); }
  };

  const filtered = users.filter(u => {
    const matchSearch = !search || `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(search.toLowerCase());
    const matchRole   = roleFilter === 'all' || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const MOCK_USERS = [
    { id:'1', first_name:'James',  last_name:'Kimani', email:'james@email.com',  role:'farmer', is_active:true,  country:'KE', created_at: new Date().toISOString() },
    { id:'2', first_name:'Amara',  last_name:'Asante', email:'amara@email.com',  role:'buyer',  is_active:true,  country:'GH', created_at: new Date().toISOString() },
    { id:'3', first_name:'Fatima', last_name:'Langa',  email:'fatima@email.com', role:'farmer', is_active:true,  country:'TZ', created_at: new Date().toISOString() },
    { id:'4', first_name:'David',  last_name:'Otieno', email:'david@email.com',  role:'admin',  is_active:true,  country:'KE', created_at: new Date().toISOString() },
    { id:'5', first_name:'Grace',  last_name:'Wanjiru',email:'grace@email.com',  role:'farmer', is_active:false, country:'KE', created_at: new Date().toISOString() },
  ];

  return (
    <AppLayout
      title="⚙️ Admin Control Panel"
      subtitle={`Platform management · ${(stats?.total_users || 0).toLocaleString()} users · ${stats?.countries_active || 32} countries`}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" icon="📥">Export Report</Button>
          <Button size="sm" icon="📢" onClick={() => setTab('broadcast')}>Broadcast</Button>
        </div>
      }
    >
      {/* STATS */}
      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard icon="👥" label="Total Users"     value={(stats?.total_users||0).toLocaleString()}          change="4.8% this week"  color="green"  />
            <StatCard icon="🔬" label="AI Scans Total"  value={`${((stats?.total_detections||0)/1000000).toFixed(1)}M`} change="9.2% vs last month" color="amber"  />
            <StatCard icon="💰" label="Market GMV"      value={`KES ${((stats?.total_revenue_kes||0)/1000000).toFixed(1)}M`} change="28% growth"  color="blue"   />
            <StatCard icon="🌍" label="Countries Active" value={stats?.countries_active||32}                       change="2 new this quarter" color="purple" />
          </div>

          {/* TABS */}
          <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit mb-6">
            {[['analytics','📊 Analytics'],['users','👥 Users'],['broadcast','📢 Broadcast'],['diseases','🦠 Diseases']].map(([t,l]) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab===t ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
                {l}
              </button>
            ))}
          </div>

          {/* ANALYTICS TAB */}
          {tab === 'analytics' && (
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} className="space-y-6">
              <Card padding="p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-white">Platform Growth</h3>
                    <p className="text-xs text-gray-500 mt-0.5">User registrations & AI scan volume</p>
                  </div>
                  <Badge variant="green"><span className="pulse-dot mr-1" />Live</Badge>
                </div>
                <canvas ref={chartRef} />
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">👥 User Breakdown</h3>
                  <div className="space-y-3">
                    {[
                      { label:'Farmers', value: stats?.farmers||42180,  color:'bg-green-500',  pct:72 },
                      { label:'Buyers',  value: stats?.buyers||14320,   color:'bg-blue-500',   pct:25 },
                      { label:'Admins',  value: stats?.total_users - (stats?.farmers||0) - (stats?.buyers||0) || 3741, color:'bg-purple-500', pct:3 },
                    ].map(({ label, value, color, pct }) => (
                      <div key={label}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600 dark:text-gray-400">{label}</span>
                          <span className="font-bold text-gray-900 dark:text-white">{value.toLocaleString()}</span>
                        </div>
                        <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${color}`} style={{ width:`${pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌍 Top Countries</h3>
                  <div className="space-y-2.5">
                    {[
                      { flag:'🇰🇪', country:'Kenya',    users:28400, pct:49 },
                      { flag:'🇬🇭', country:'Ghana',    users:8200,  pct:14 },
                      { flag:'🇹🇿', country:'Tanzania', users:7100,  pct:12 },
                      { flag:'🇳🇬', country:'Nigeria',  users:6800,  pct:12 },
                      { flag:'🇺🇬', country:'Uganda',   users:4200,  pct:7  },
                    ].map(({ flag, country, users, pct }) => (
                      <div key={country} className="flex items-center gap-3">
                        <span className="text-lg">{flag}</span>
                        <div className="flex-1">
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="font-medium text-gray-700 dark:text-gray-300">{country}</span>
                            <span className="text-gray-500">{users.toLocaleString()}</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-green-500 rounded-full" style={{ width:`${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card padding="p-5">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">🦠 Top Diseases</h3>
                  <div className="space-y-2.5">
                    {[
                      { name:'Late Blight',    count:42800, badge:'red'   },
                      { name:'Fall Armyworm',  count:38200, badge:'red'   },
                      { name:'Cassava Mosaic', count:28100, badge:'amber' },
                      { name:'Early Blight',   count:22400, badge:'amber' },
                      { name:'Bean Rust',      count:18700, badge:'blue'  },
                    ].map(({ name, count, badge }) => (
                      <div key={name} className="flex items-center justify-between">
                        <span className="text-sm text-gray-700 dark:text-gray-300">{name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500">{count.toLocaleString()}</span>
                          <Badge variant={badge}>●</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </motion.div>
          )}

          {/* USERS TAB */}
          {tab === 'users' && (
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }}>
              <Card padding="p-0 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold text-gray-900 dark:text-white">User Management</h3>
                  <div className="flex gap-2 flex-wrap">
                    <input
                      value={search} onChange={e => setSearch(e.target.value)}
                      placeholder="🔍 Search users..."
                      className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-green-500 w-48"
                    />
                    <select
                      value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
                      className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none"
                    >
                      <option value="all">All Roles</option>
                      <option value="farmer">Farmers</option>
                      <option value="buyer">Buyers</option>
                      <option value="admin">Admins</option>
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr>
                        <th>User</th><th>Role</th><th>Country</th>
                        <th>Status</th><th>Joined</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((user) => (
                        <tr key={user.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                {user.first_name?.[0]}{user.last_name?.[0]}
                              </div>
                              <div>
                                <div className="font-semibold text-sm text-gray-900 dark:text-white">
                                  {user.first_name} {user.last_name}
                                </div>
                                <div className="text-xs text-gray-500">{user.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Badge variant={user.role==='admin' ? 'purple' : user.role==='buyer' ? 'blue' : 'green'}>
                              {user.role}
                            </Badge>
                          </td>
                          <td className="text-sm text-gray-600 dark:text-gray-400">{user.country}</td>
                          <td>
                            <Badge variant={user.is_active ? 'green' : 'red'}>
                              {user.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="text-xs text-gray-500">
                            {new Date(user.created_at).toLocaleDateString('en-KE')}
                          </td>
                          <td>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleToggleUser(user.id)}
                                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                                  user.is_active
                                    ? 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
                                    : 'bg-green-50 text-green-600 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
                                }`}
                              >
                                {user.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}

          {/* BROADCAST TAB */}
          {tab === 'broadcast' && (
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} className="max-w-2xl">
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-5">📢 Send Platform Broadcast</h3>
                <div className="space-y-4">
                  <div>
                    <label className="form-label">Target Audience</label>
                    <select
                      value={broadcast.role}
                      onChange={e => setBroadcast(b => ({...b, role: e.target.value}))}
                      className="form-input"
                    >
                      <option value="all">All Users</option>
                      <option value="farmer">Farmers Only</option>
                      <option value="buyer">Buyers Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Message Title</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Platform maintenance scheduled"
                      value={broadcast.title}
                      onChange={e => setBroadcast(b => ({...b, title: e.target.value}))}
                    />
                  </div>
                  <div>
                    <label className="form-label">Message</label>
                    <textarea
                      rows={4}
                      className="form-input"
                      placeholder="Write your broadcast message here..."
                      value={broadcast.message}
                      onChange={e => setBroadcast(b => ({...b, message: e.target.value}))}
                    />
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-sm text-amber-700 dark:text-amber-400">
                    ⚠️ This message will be sent instantly to all {broadcast.role === 'all' ? '58,241' : broadcast.role === 'farmer' ? '42,180' : '14,320'} {broadcast.role === 'all' ? 'users' : broadcast.role + 's'} via in-app notification, WhatsApp and SMS.
                  </div>
                  <Button onClick={handleBroadcast} icon="📢" fullWidth size="lg">
                    Send Broadcast Now
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {/* DISEASES TAB */}
          {tab === 'diseases' && (
            <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }}>
              <Card padding="p-0 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                  <h3 className="font-bold text-gray-900 dark:text-white">Disease Database</h3>
                  <Button size="sm" icon="➕">Add Disease</Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr><th>Disease</th><th>Crops Affected</th><th>Severity</th><th>Detections</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {[
                        { name:'Late Blight',     crops:['Tomato','Potato'],       severity:'critical', detections:42800 },
                        { name:'Fall Armyworm',   crops:['Maize','Sorghum'],       severity:'critical', detections:38200 },
                        { name:'Cassava Mosaic',  crops:['Cassava'],               severity:'critical', detections:28100 },
                        { name:'Early Blight',    crops:['Tomato','Potato'],       severity:'high',     detections:22400 },
                        { name:'Bean Rust',       crops:['Beans'],                 severity:'medium',   detections:18700 },
                        { name:'Downy Mildew',    crops:['Kale','Cucumber'],       severity:'medium',   detections:14200 },
                        { name:'Powdery Mildew',  crops:['Tomato','Beans','Kale'], severity:'medium',   detections:11800 },
                        { name:'Bacterial Wilt',  crops:['Tomato','Banana'],       severity:'high',     detections:9400  },
                      ].map(({ name, crops, severity, detections }) => (
                        <tr key={name}>
                          <td className="font-semibold text-gray-900 dark:text-white">{name}</td>
                          <td>
                            <div className="flex gap-1 flex-wrap">
                              {crops.map(c => <Badge key={c} variant="gray">{c}</Badge>)}
                            </div>
                          </td>
                          <td>
                            <Badge variant={severity==='critical'?'red':severity==='high'?'amber':'blue'}>
                              {severity}
                            </Badge>
                          </td>
                          <td className="font-medium text-gray-700 dark:text-gray-300">
                            {detections.toLocaleString()}
                          </td>
                          <td><Badge variant="green">Active</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}
        </>
      )}
    </AppLayout>
  );
}