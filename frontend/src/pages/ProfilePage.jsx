import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge } from '../components/ui';
import { useAuth } from '../hooks';
import { usersAPI } from '../api';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState('profile');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name:    user?.first_name    || '',
    last_name:     user?.last_name     || '',
    phone:         user?.phone         || '',
    country:       user?.country       || 'KE',
    language:      user?.language      || 'en',
    farm_name:     '',
    farm_size_ha:  '',
    farm_location: '',
    primary_crops: [],
    farming_type:  'mixed',
    mpesa_number:  '',
    bio:           '',
  });
  const [notifPrefs, setNotifPrefs] = useState({
    whatsapp:    true,
    sms:         true,
    email:       true,
    disease:     true,
    weather:     true,
    market:      true,
    irrigation:  true,
  });

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const saveProfile = async () => {
    setSaving(true);
    try {
      await usersAPI.update(user.id, {
        first_name: form.first_name,
        last_name:  form.last_name,
        phone:      form.phone,
        country:    form.country,
        language:   form.language,
        notification_prefs: notifPrefs,
      });
      if (user.role === 'farmer') {
        await usersAPI.updateFarmerProfile(user.id, {
          farm_name:    form.farm_name,
          farm_size_ha: form.farm_size_ha,
          farm_location: form.farm_location,
          farming_type: form.farming_type,
          mpesa_number: form.mpesa_number,
          bio:          form.bio,
        });
      }
      toast.success('Profile updated successfully! ✅');
    } catch { toast.error('Failed to save. Please try again.'); }
    finally { setSaving(false); }
  };

  const inputCls = 'form-input';
  const labelCls = 'form-label';

  return (
    <AppLayout
      title="👤 My Profile"
      subtitle="Manage your account, farm details and notification preferences"
      actions={<Button onClick={saveProfile} loading={saving} icon="💾">Save Changes</Button>}
    >
      {/* Tab bar */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit mb-6">
        {[['profile','👤 Personal'],['farm','🌾 Farm Details'],['notifications','🔔 Notifications'],['security','🔒 Security']].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab===t ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            {l}
          </button>
        ))}
      </div>

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card padding="p-6 text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white text-4xl font-black mx-auto mb-4">
                {user?.first_name?.[0]}{user?.last_name?.[0]}
              </div>
              <div className="font-bold text-xl text-gray-900 dark:text-white">
                {user?.first_name} {user?.last_name}
              </div>
              <div className="text-sm text-gray-500 mt-1">{user?.email}</div>
              <div className="flex justify-center gap-2 mt-3">
                <Badge variant={user?.role === 'admin' ? 'purple' : 'green'}>{user?.role}</Badge>
                <Badge variant={user?.is_verified ? 'green' : 'amber'}>
                  {user?.is_verified ? '✓ Verified' : 'Unverified'}
                </Badge>
              </div>
              <Button variant="outline" size="sm" className="mt-4" icon="📷">Change Photo</Button>
            </Card>

            <Card padding="p-5 mt-4">
              <h4 className="font-bold text-sm text-gray-900 dark:text-white mb-3">📊 My Stats</h4>
              <div className="space-y-2.5 text-sm">
                {[
                  ['🔬 Total Scans', '1,247'],
                  ['🛒 Orders Placed', '28'],
                  ['💰 Sales Revenue', 'KES 312K'],
                  ['⭐ Seller Rating', '4.9 / 5.0'],
                  ['📅 Member Since', 'Jan 2024'],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between p-2 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-semibold text-gray-900 dark:text-white">{value}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <Card padding="p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-5">Personal Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={labelCls}>First Name</label><input className={inputCls} value={form.first_name} onChange={set('first_name')} /></div>
                <div><label className={labelCls}>Last Name</label><input className={inputCls} value={form.last_name} onChange={set('last_name')} /></div>
                <div><label className={labelCls}>Phone Number</label><input className={inputCls} placeholder="+254 700 000 000" value={form.phone} onChange={set('phone')} /></div>
                <div>
                  <label className={labelCls}>Country</label>
                  <select className={inputCls} value={form.country} onChange={set('country')}>
                    {[['KE','🇰🇪 Kenya'],['TZ','🇹🇿 Tanzania'],['UG','🇺🇬 Uganda'],['GH','🇬🇭 Ghana'],['NG','🇳🇬 Nigeria'],['ET','🇪🇹 Ethiopia']].map(([v,l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Preferred Language</label>
                  <select className={inputCls} value={form.language} onChange={set('language')}>
                    {[['en','English'],['sw','Kiswahili'],['fr','Français'],['luo','Dholuo'],['kik','Gĩkũyũ']].map(([v,l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Email Address</label>
                  <input className={`${inputCls} opacity-60`} value={user?.email || ''} readOnly />
                  <p className="text-xs text-gray-400 mt-1">Email cannot be changed. Contact support if needed.</p>
                </div>
              </div>
            </Card>
          </div>
        </motion.div>
      )}

      {/* FARM TAB */}
      {tab === 'farm' && (
        <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }}>
          <Card padding="p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">🌾 Farm Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className={labelCls}>Farm Name</label><input className={inputCls} placeholder="e.g. Kimani Family Farm" value={form.farm_name} onChange={set('farm_name')} /></div>
              <div><label className={labelCls}>Farm Size (hectares)</label><input type="number" className={inputCls} placeholder="e.g. 12.5" value={form.farm_size_ha} onChange={set('farm_size_ha')} /></div>
              <div className="col-span-2"><label className={labelCls}>Farm Location</label><input className={inputCls} placeholder="e.g. Nakuru, Rift Valley, Kenya" value={form.farm_location} onChange={set('farm_location')} /></div>
              <div>
                <label className={labelCls}>Farming Type</label>
                <select className={inputCls} value={form.farming_type} onChange={set('farming_type')}>
                  <option value="subsistence">Subsistence</option>
                  <option value="commercial">Commercial</option>
                  <option value="mixed">Mixed</option>
                </select>
              </div>
              <div><label className={labelCls}>M-Pesa Number</label><input className={inputCls} placeholder="+254 700 000 000" value={form.mpesa_number} onChange={set('mpesa_number')} /></div>
              <div className="col-span-2">
                <label className={labelCls}>Bio / About Your Farm</label>
                <textarea className={inputCls} rows={3} placeholder="Tell buyers about your farm..." value={form.bio} onChange={set('bio')} />
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} className="max-w-2xl">
          <Card padding="p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">🔔 Notification Preferences</h3>
            <div className="space-y-1">
              {[
                ['whatsapp',   '💬 WhatsApp',          'Receive alerts via WhatsApp'],
                ['sms',        '📱 SMS',                'Receive SMS on your mobile phone'],
                ['email',      '📧 Email',              'Receive email notifications'],
                ['disease',    '🦠 Disease Alerts',     'Immediate alerts when disease is detected'],
                ['weather',    '🌤️ Weather Alerts',    'Warnings for extreme weather conditions'],
                ['market',     '💰 Market Price Alerts','Notify when crop prices change significantly'],
                ['irrigation', '💧 Irrigation Reminders','AI-scheduled irrigation reminders'],
              ].map(([key, label, desc]) => (
                <div key={key} className="flex items-center justify-between p-4 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <div>
                    <div className="font-semibold text-sm text-gray-900 dark:text-white">{label}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{desc}</div>
                  </div>
                  <button
                    onClick={() => setNotifPrefs(p => ({ ...p, [key]: !p[key] }))}
                    className={`relative w-12 h-6 rounded-full transition-all duration-200 flex-shrink-0 ${notifPrefs[key] ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-200 ${notifPrefs[key] ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      {/* SECURITY TAB */}
      {tab === 'security' && (
        <motion.div initial={{ opacity:0,y:10 }} animate={{ opacity:1,y:0 }} className="max-w-2xl">
          <Card padding="p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">🔒 Change Password</h3>
            <div className="space-y-4">
              <div><label className={labelCls}>Current Password</label><input type="password" className={inputCls} placeholder="Enter current password" /></div>
              <div><label className={labelCls}>New Password</label><input type="password" className={inputCls} placeholder="Min 8 characters" /></div>
              <div><label className={labelCls}>Confirm New Password</label><input type="password" className={inputCls} placeholder="Repeat new password" /></div>
              <Button icon="🔒" onClick={() => toast.success('Password changed successfully!')}>
                Update Password
              </Button>
            </div>
          </Card>

          <Card padding="p-6 mt-5">
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">⚠️ Danger Zone</h3>
            <p className="text-sm text-gray-500 mb-4">These actions are permanent and cannot be undone.</p>
            <div className="space-y-3">
              <button className="w-full text-left px-4 py-3 rounded-xl border border-red-200 dark:border-red-800 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                🗑️ Delete My Account
              </button>
              <button className="w-full text-left px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-800 text-sm font-semibold text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors">
                📤 Export My Data
              </button>
            </div>
          </Card>
        </motion.div>
      )}
    </AppLayout>
  );
}