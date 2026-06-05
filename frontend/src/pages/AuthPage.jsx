import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../hooks';
import { Spinner } from '../components/ui';
import { authAPI } from '../api';
import toast from 'react-hot-toast';

const COUNTRIES = [
  { code:'KE', flag:'🇰🇪', name:'Kenya'      },
  { code:'TZ', flag:'🇹🇿', name:'Tanzania'   },
  { code:'UG', flag:'🇺🇬', name:'Uganda'     },
  { code:'GH', flag:'🇬🇭', name:'Ghana'      },
  { code:'NG', flag:'🇳🇬', name:'Nigeria'    },
  { code:'ET', flag:'🇪🇹', name:'Ethiopia'   },
  { code:'RW', flag:'🇷🇼', name:'Rwanda'     },
  { code:'MW', flag:'🇲🇼', name:'Malawi'     },
  { code:'ZM', flag:'🇿🇲', name:'Zambia'     },
  { code:'MZ', flag:'🇲🇿', name:'Mozambique' },
];

const ROLES = [
  { id:'farmer', icon:'👨‍🌾', label:'Farmer', desc:'Grow & sell crops'  },
  { id:'buyer',  icon:'🛒',   label:'Buyer',  desc:'Purchase produce'  },
];

export default function AuthPage({ mode = 'login' }) {
  const navigate  = useNavigate();
  const { token } = useParams();
  const { login, register, isLoading, isAuthenticated } = useAuth();

  const [tab,        setTab]        = useState(mode === 'register' ? 'register' : 'login');
  const [role,       setRole]       = useState('farmer');
  const [country,    setCountry]    = useState('KE');
  const [showPwd,    setShowPwd]    = useState(false);
  const [forgotMode, setForgotMode] = useState(mode === 'forgot');
  const [resetMode,  setResetMode]  = useState(mode === 'reset');
  const [submitted,  setSubmitted]  = useState(false);
  const [form, setForm] = useState({
    email: '', phone: '', password: '', confirm_password: '',
    first_name: '', last_name: '', new_password: '',
  });

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard');
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (mode === 'verify' && token) {
      authAPI.verifyEmail(token)
        .then(() => { toast.success('✅ Email verified! You can now login.'); setTab('login'); })
        .catch(() => toast.error('Verification link invalid or expired.'));
    }
  }, [mode, token]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!form.email && !form.phone) return toast.error('Enter email or phone');
    if (!form.password) return toast.error('Enter password');
    const res = await login({
      email:    form.email    || undefined,
      phone:    form.phone    || undefined,
      password: form.password,
    });
    if (res.success) navigate('/dashboard');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.first_name || !form.last_name) return toast.error('Enter your full name');
    if (!form.email)                          return toast.error('Enter your email');
    if (!form.password)                       return toast.error('Choose a password');
    if (form.password.length < 8)             return toast.error('Password must be at least 8 characters');
    if (form.password !== form.confirm_password) return toast.error('Passwords do not match');
    const res = await register({
      first_name: form.first_name, last_name: form.last_name,
      email: form.email, phone: form.phone,
      password: form.password, role, country,
    });
    if (res.success) navigate('/dashboard');
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    if (!form.email) return toast.error('Enter your email address');
    try {
      await authAPI.forgotPassword(form.email);
      setSubmitted(true);
    } catch { toast.error('Something went wrong. Please try again.'); }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!form.new_password)         return toast.error('Enter new password');
    if (form.new_password.length < 8) return toast.error('Password must be at least 8 characters');
    try {
      await authAPI.resetPassword({ token, password: form.new_password });
      toast.success('Password reset successfully! Please login.');
      navigate('/login');
    } catch { toast.error('Reset link invalid or expired.'); }
  };

  const inputClass = 'w-full px-4 py-3 rounded-xl bg-white/6 border border-white/12 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/15 transition-all';
  const labelClass = 'block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wide';

  return (
    <div className="min-h-screen flex">

      {/* ── LEFT panel ────────────────────────────────── */}
      <div className="hidden lg:flex flex-1 bg-gradient-to-br from-gray-950 via-green-950/40 to-gray-950 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0" style={{ backgroundImage:'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.03) 1px, transparent 0)', backgroundSize:'40px 40px' }} />
        <div className="absolute top-0 right-0 w-72 h-72 bg-green-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-56 h-56 bg-amber-500/8 rounded-full blur-3xl" />

        <div className="relative max-w-md text-white">
          <Link to="/" className="flex items-center gap-2.5 mb-10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-green-800 flex items-center justify-center text-2xl shadow-lg shadow-green-500/30">🌿</div>
            <div className="text-2xl font-extrabold">Agri<span className="text-green-400">Mind</span></div>
          </Link>

          <h2 className="text-4xl font-black leading-tight tracking-tight mb-4">
            Smart farming<br />
            <span className="bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
              starts here
            </span>
          </h2>
          <p className="text-gray-400 text-base leading-relaxed mb-8">
            Join 58,000+ farmers across Africa using AI to protect crops, increase yields, and connect to better markets.
          </p>

          <ul className="space-y-4">
            {[
              ['🔬', 'AI disease detection — 96.2% accuracy'         ],
              ['📡', 'IoT sensors + satellite monitoring'             ],
              ['🛒', 'Direct marketplace — 12,000+ buyers'           ],
              ['📱', 'WhatsApp & SMS alerts — no internet needed'     ],
              ['📟', 'USSD feature phone access (*384*AGRI#)'        ],
            ].map(([icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-green-500/15 flex items-center justify-center flex-shrink-0">
                  {icon}
                </div>
                <span className="text-sm text-gray-300">{text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 bg-white/5 border border-white/10 rounded-2xl p-5">
            <div className="text-amber-400 text-sm mb-2">⭐⭐⭐⭐⭐</div>
            <p className="text-sm text-gray-300 italic leading-relaxed">
              "AgriMind saved my entire tomato harvest — worth KES 180,000. The AI detected late blight before I even noticed it."
            </p>
            <div className="flex items-center gap-2 mt-3">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white text-xs font-bold">JK</div>
              <div>
                <div className="text-xs font-semibold text-white">James Kimani</div>
                <div className="text-xs text-gray-500">Nakuru, Kenya 🇰🇪</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT form panel ──────────────────────────── */}
      <div className="w-full lg:w-[480px] flex-shrink-0 flex items-center justify-center bg-gray-950 border-l border-white/6 p-8">
        <div className="w-full max-w-sm">

          {/* Mobile logo */}
          <Link to="/" className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-lg">🌿</div>
            <div className="text-xl font-extrabold text-white">Agri<span className="text-green-400">Mind</span></div>
          </Link>

          <AnimatePresence mode="wait">

            {/* FORGOT PASSWORD */}
            {forgotMode && (
              <motion.div key="forgot" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-12 }}>
                {!submitted ? (
                  <>
                    <h2 className="text-2xl font-black text-white mb-1">Forgot password?</h2>
                    <p className="text-sm text-gray-500 mb-6">Enter your email — we'll send a reset link</p>
                    <form onSubmit={handleForgot} className="space-y-4">
                      <div>
                        <label className={labelClass}>Email address</label>
                        <input className={inputClass} type="email" placeholder="james@email.com" value={form.email} onChange={set('email')} />
                      </div>
                      <button type="submit" className="w-full py-3 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all">
                        Send Reset Link
                      </button>
                      <button type="button" onClick={() => setForgotMode(false)} className="w-full py-2.5 text-sm text-gray-500 hover:text-white transition-colors">
                        ← Back to login
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="text-center py-6">
                    <div className="text-5xl mb-4">📧</div>
                    <h3 className="text-xl font-bold text-white mb-2">Check your email</h3>
                    <p className="text-sm text-gray-400 mb-6">
                      A reset link has been sent to <strong className="text-white">{form.email}</strong>.
                      Check your inbox and spam folder.
                    </p>
                    <button onClick={() => { setForgotMode(false); setSubmitted(false); }} className="text-sm text-green-400 hover:text-green-300">
                      ← Back to login
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* RESET PASSWORD */}
            {resetMode && !forgotMode && (
              <motion.div key="reset" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-12 }}>
                <h2 className="text-2xl font-black text-white mb-1">Create new password</h2>
                <p className="text-sm text-gray-500 mb-6">Choose a strong password (min 8 characters)</p>
                <form onSubmit={handleReset} className="space-y-4">
                  <div>
                    <label className={labelClass}>New Password</label>
                    <input className={inputClass} type="password" placeholder="••••••••" value={form.new_password} onChange={set('new_password')} />
                  </div>
                  <button type="submit" className="w-full py-3 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all">
                    Reset Password
                  </button>
                </form>
              </motion.div>
            )}

            {/* LOGIN / REGISTER */}
            {!forgotMode && !resetMode && (
              <motion.div key="auth" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-12 }}>

                {/* Tab toggle */}
                <div className="flex gap-0 p-1 bg-white/5 border border-white/8 rounded-2xl mb-7">
                  {[['login','Sign In'],['register','Register']].map(([t, label]) => (
                    <button key={t} onClick={() => setTab(t)}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        tab === t ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:text-white'
                      }`}>
                      {label}
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait">

                  {/* LOGIN */}
                  {tab === 'login' && (
                    <motion.form key="login-form"
                      initial={{ opacity:0, x:-12 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:12 }}
                      onSubmit={handleLogin} className="space-y-4"
                    >
                      <div>
                        <h2 className="text-2xl font-black text-white mb-0.5">Welcome back 👋</h2>
                        <p className="text-sm text-gray-500 mb-5">Sign in to your AgriMind account</p>
                        <label className={labelClass}>Email or Phone Number</label>
                        <input className={inputClass} type="text" placeholder="james@email.com or +254..."
                          value={form.email} onChange={set('email')} />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className={labelClass}>Password</label>
                          <button type="button" onClick={() => setForgotMode(true)}
                            className="text-xs text-green-400 hover:text-green-300">
                            Forgot password?
                          </button>
                        </div>
                        <div className="relative">
                          <input className={inputClass} type={showPwd ? 'text' : 'password'}
                            placeholder="Enter your password" value={form.password} onChange={set('password')} />
                          <button type="button" onClick={() => setShowPwd(!showPwd)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white text-sm">
                            {showPwd ? '🙈' : '👁️'}
                          </button>
                        </div>
                      </div>
                      <button type="submit" disabled={isLoading}
                        className="w-full py-3.5 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                        {isLoading ? <><Spinner size="sm" color="white" /> Signing in...</> : 'Sign In →'}
                      </button>
                      <div className="flex items-center gap-3 my-2">
                        <div className="flex-1 h-px bg-white/8" />
                        <span className="text-xs text-gray-600">or continue with</span>
                        <div className="flex-1 h-px bg-white/8" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {[['📱','M-Pesa'],['🌐','Google']].map(([ico, label]) => (
                          <button key={label} type="button"
                            className="flex items-center justify-center gap-2 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-semibold text-gray-300 hover:bg-white/8 hover:text-white transition-all">
                            {ico} {label}
                          </button>
                        ))}
                      </div>
                    </motion.form>
                  )}

                  {/* REGISTER */}
                  {tab === 'register' && (
                    <motion.form key="register-form"
                      initial={{ opacity:0, x:12 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-12 }}
                      onSubmit={handleRegister} className="space-y-4"
                    >
                      <div>
                        <h2 className="text-2xl font-black text-white mb-0.5">Join AgriMind 🌱</h2>
                        <p className="text-sm text-gray-500 mb-5">Create your account — free forever for small farms</p>
                        <label className={labelClass}>I am a...</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                          {ROLES.map(({ id, icon, label, desc }) => (
                            <button key={id} type="button" onClick={() => setRole(id)}
                              className={`flex flex-col items-center gap-1.5 py-4 px-3 rounded-xl border-2 transition-all ${
                                role === id
                                  ? 'border-green-500 bg-green-500/10'
                                  : 'border-white/10 bg-white/4 hover:border-white/20'
                              }`}>
                              <span className="text-2xl">{icon}</span>
                              <span className={`text-sm font-bold ${role === id ? 'text-green-400' : 'text-gray-300'}`}>{label}</span>
                              <span className="text-xs text-gray-500">{desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelClass}>First Name</label>
                          <input className={inputClass} type="text" placeholder="James" value={form.first_name} onChange={set('first_name')} />
                        </div>
                        <div>
                          <label className={labelClass}>Last Name</label>
                          <input className={inputClass} type="text" placeholder="Kimani" value={form.last_name} onChange={set('last_name')} />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Email Address</label>
                        <input className={inputClass} type="email" placeholder="james@email.com" value={form.email} onChange={set('email')} />
                      </div>
                      <div>
                        <label className={labelClass}>Phone (M-Pesa)</label>
                        <input className={inputClass} type="tel" placeholder="+254 700 000 000" value={form.phone} onChange={set('phone')} />
                      </div>
                      <div>
                        <label className={labelClass}>Country</label>
                        <select className={inputClass} value={country} onChange={e => setCountry(e.target.value)}>
                          {COUNTRIES.map(({ code, flag, name }) => (
                            <option key={code} value={code}>{flag} {name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Password</label>
                        <div className="relative">
                          <input className={inputClass} type={showPwd ? 'text' : 'password'}
                            placeholder="Min 8 characters" value={form.password} onChange={set('password')} />
                          <button type="button" onClick={() => setShowPwd(!showPwd)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                            {showPwd ? '🙈' : '👁️'}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Confirm Password</label>
                        <input className={inputClass} type="password" placeholder="Repeat password"
                          value={form.confirm_password} onChange={set('confirm_password')} />
                      </div>
                      <button type="submit" disabled={isLoading}
                        className="w-full py-3.5 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                        {isLoading ? <><Spinner size="sm" color="white" /> Creating account...</> : 'Create Account →'}
                      </button>
                      <p className="text-xs text-gray-600 text-center">
                        By creating an account you agree to our{' '}
                        <a href="#" className="text-green-400 hover:underline">Terms</a> and{' '}
                        <a href="#" className="text-green-400 hover:underline">Privacy Policy</a>.
                      </p>
                    </motion.form>
                  )}

                </AnimatePresence>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}