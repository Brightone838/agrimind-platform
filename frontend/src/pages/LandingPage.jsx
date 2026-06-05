import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Navbar } from '../components/layout';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5, delay },
});

export default function LandingPage() {
  const navigate = useNavigate();

  const FEATURES = [
    { icon: '🔬', title: 'AI Disease Detection', desc: 'Scan any crop leaf with your phone. EfficientNet-B4 CNN identifies 214 diseases in 2.1 seconds with 96.2% accuracy trained on 3.1M+ African crop images.' },
    { icon: '📡', title: 'IoT Sensor Network', desc: 'Real-time soil moisture, pH, NPK, EC conductivity, temperature and atmospheric monitoring. Wireless sensors connect directly to your dashboard.' },
    { icon: '🤖', title: 'AI Farm Decision Engine', desc: 'Combines sensor data, weather forecasts and crop history to deliver instant, actionable recommendations — irrigation, fertilizer, pest alerts.' },
    { icon: '🛰️', title: 'Satellite Monitoring', desc: 'NDVI crop health indices from satellite imagery monitor large farms efficiently. Drone integration for precise scouting and variable-rate application.' },
    { icon: '💧', title: 'Smart Irrigation', desc: 'AI-triggered irrigation based on live soil moisture and weather. Automated scheduling saves up to 40% water vs fixed schedules.' },
    { icon: '🛒', title: 'Direct Marketplace', desc: 'Sell produce directly to verified buyers at fair prices. M-Pesa and Stripe payments, order management, logistics coordination — no middlemen.' },
    { icon: '📱', title: 'WhatsApp & SMS Alerts', desc: 'Critical alerts via WhatsApp and SMS even without internet. Works on basic phones. Available in Swahili, Hausa, Amharic, French and 12+ languages.' },
    { icon: '📟', title: 'USSD Feature Phone', desc: 'Dial *384*AGRI# from any phone — no internet needed. Full access to weather, market prices, disease tips and irrigation advice.' },
    { icon: '🌾', title: 'Crop Suitability AI', desc: 'Input your soil data and location — AgriMind predicts which crops will thrive with confidence scores and detailed planting guidance.' },
  ];

  const STEPS = [
    { step: '01', icon: '📡', title: 'Collect Data',   color: 'from-green-500 to-green-700',  desc: 'IoT sensors collect soil, weather and crop data 24/7 automatically. No internet? Use USSD or SMS.' },
    { step: '02', icon: '🧠', title: 'AI Analyzes',    color: 'from-amber-500 to-amber-700',  desc: 'Our AI engine processes all inputs and identifies patterns, risks and opportunities in real-time.' },
    { step: '03', icon: '⚡', title: 'Smart Alerts',   color: 'from-blue-500 to-blue-700',    desc: 'Instant alerts via app, WhatsApp and SMS with clear, specific action steps in your language.' },
    { step: '04', icon: '📈', title: 'Higher Yields',  color: 'from-purple-500 to-purple-700', desc: 'Farmers following AgriMind recommendations see 20–35% yield improvements on average.' },
  ];

  const TESTIMONIALS = [
    { name: 'James Kimani', location: '🇰🇪 Nakuru, Kenya',   role: 'Maize & Tomato Farmer', avatar: 'JK', color: 'from-green-500 to-green-700',  stars: 5, text: '"AgriMind\'s AI detected late blight on my tomatoes before I even noticed any symptoms. The treatment plan worked perfectly. I saved my entire 5-acre harvest — worth over KES 180,000. The ROI was immediate."' },
    { name: 'Amara Asante', location: '🇬🇭 Kumasi, Ghana',   role: 'Commercial Farmer',      avatar: 'AA', color: 'from-amber-500 to-amber-700',  stars: 5, text: '"The IoT soil sensors paid for themselves in the first season. I was over-irrigating and wasting water. AgriMind reduced my water use by 42% while my maize yield went up by 31%. Incredible technology."' },
    { name: 'Fatima Langa', location: '🇹🇿 Arusha, Tanzania', role: 'Smallholder Farmer',     avatar: 'FL', color: 'from-purple-500 to-purple-700', stars: 5, text: '"The Swahili AI chatbot is incredible. I get expert farming advice at midnight when problems arise. The marketplace helped me sell my beans at 45% better prices. Every farmer in Africa needs this."' },
  ];

  const STATS = [
    { value: '58,000+', label: 'Farmers Active' },
    { value: '96.2%',   label: 'AI Accuracy'    },
    { value: '32',      label: 'Countries'       },
    { value: '2.1s',    label: 'Avg Scan Time'   },
  ];

  return (
    <div className="min-h-screen bg-gray-950 overflow-x-hidden">
      <Navbar />

      {/* ── HERO ──────────────────────────────────────────── */}
      <section className="relative min-h-screen flex items-center pt-[68px] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-gray-950 via-green-950/30 to-gray-950" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-green-500/8 rounded-full blur-3xl -translate-y-32 translate-x-32" />
        <div className="absolute bottom-0 left-10 w-[400px] h-[400px] bg-amber-500/6 rounded-full blur-3xl translate-y-20" />
        <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.03) 1px, transparent 0)", backgroundSize: "40px 40px" }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center w-full">
          <div>
            <motion.div
              initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5 }}
              className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/25 text-green-400 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider mb-6"
            >
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              🌍 Built for African Farmers
            </motion.div>

            <motion.h1
              initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.1 }}
              className="text-5xl sm:text-6xl lg:text-7xl font-black text-white leading-[1.08] tracking-tight mb-6"
            >
              Farm{' '}
              <span className="bg-gradient-to-r from-green-400 to-green-300 bg-clip-text text-transparent">Smarter</span>
              <br />with{' '}
              <span className="bg-gradient-to-r from-amber-400 to-amber-300 bg-clip-text text-transparent">AI Intelligence</span>
            </motion.h1>

            <motion.p
              initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.2 }}
              className="text-lg text-gray-400 leading-relaxed mb-8 max-w-xl"
            >
              AgriMind turns your farm into an intelligent data-driven system. Detect crop diseases in seconds,
              monitor soil in real-time, optimize irrigation, and sell directly to buyers — all from your phone.
            </motion.p>

            <motion.div
              initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.3 }}
              className="flex flex-wrap gap-4 mb-10"
            >
              <button
                onClick={() => navigate('/register')}
                className="flex items-center gap-2 px-7 py-4 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold text-base rounded-full shadow-lg shadow-green-500/30 hover:shadow-green-500/50 hover:-translate-y-0.5 transition-all"
              >
                🚀 Start Free — No Card
              </button>
              <button
                onClick={() => navigate('/detection')}
                className="flex items-center gap-2 px-7 py-4 bg-white/8 border border-white/15 text-white font-bold text-base rounded-full hover:bg-white/12 transition-all"
              >
                🎬 See AI Demo
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ duration:0.5, delay:0.4 }}
              className="flex flex-wrap gap-8"
            >
              {STATS.map(({ value, label }) => (
                <div key={label}>
                  <div className="text-2xl font-black text-white">{value}</div>
                  <div className="text-xs text-gray-500 font-medium mt-0.5">{label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Phone mockup */}
          <motion.div
            initial={{ opacity:0, x:20 }} animate={{ opacity:1, x:0 }} transition={{ duration:0.6, delay:0.2 }}
            className="hidden lg:flex justify-center relative"
          >
            <div className="absolute -left-12 top-12 bg-white/8 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-xl animate-float">
              <div className="text-xs font-bold text-white/70 mb-1">💧 Soil Moisture</div>
              <div className="text-2xl font-black text-green-400">62%</div>
              <div className="text-xs text-white/50">Optimal ✓</div>
            </div>
            <div className="absolute -right-8 bottom-24 bg-white/8 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-xl" style={{ animation:'float 3s ease-in-out 0.8s infinite' }}>
              <div className="text-xs font-bold text-white/70 mb-1">📈 Yield Forecast</div>
              <div className="text-2xl font-black text-amber-400">+28%</div>
              <div className="text-xs text-white/50">vs last season</div>
            </div>
            <div className="absolute -left-6 bottom-16 bg-white/8 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-xl" style={{ animation:'float 3s ease-in-out 1.6s infinite' }}>
              <div className="text-xs font-bold text-white/70 mb-1">🌡️ Soil Temp</div>
              <div className="text-2xl font-black text-amber-300">23°C</div>
              <div className="text-xs text-white/50">Optimal ✓</div>
            </div>

            <div className="w-72 bg-white/7 backdrop-blur-2xl border border-white/12 rounded-[40px] p-5 shadow-2xl">
              <div className="w-20 h-1.5 bg-white/15 rounded-full mx-auto mb-4" />
              <div className="bg-gradient-to-br from-gray-900 to-green-950 rounded-3xl p-5 space-y-3">
                <div className="text-green-400 text-xs font-bold tracking-widest">🌿 AGRIMIND SCANNER</div>
                <div className="h-28 bg-white/5 rounded-2xl flex items-center justify-center relative overflow-hidden">
                  <span className="text-5xl">🍃</span>
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-green-400 to-transparent animate-scanline" />
                </div>
                <div className="bg-red-500/15 border border-red-500/25 rounded-xl p-3">
                  <div className="text-red-300 text-[10px] font-bold mb-1">⚠️ DISEASE DETECTED</div>
                  <div className="text-white font-bold text-sm">Late Blight</div>
                  <div className="text-green-400 text-xs">AI Confidence: 94.8%</div>
                </div>
                <div className="bg-green-500/10 rounded-xl p-3 text-xs text-green-400">
                  💊 Apply copper fungicide within 24hrs
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
          <div className="text-gray-500 text-xs font-medium">Scroll to explore</div>
          <div className="w-5 h-8 border-2 border-gray-600 rounded-full flex items-start justify-center pt-1.5">
            <div className="w-1 h-2 bg-green-500 rounded-full" />
          </div>
        </div>
      </section>

      {/* ── TRUSTED BY ────────────────────────────────────── */}
      <section className="py-8 bg-white/3 border-y border-white/8">
        <div className="max-w-7xl mx-auto px-8">
          <p className="text-center text-xs font-bold text-gray-500 uppercase tracking-widest mb-5">
            Trusted by organisations across Africa
          </p>
          <div className="flex flex-wrap justify-center gap-10 items-center opacity-40">
            {['🌍 FAO Africa','🏛 Kenya MoA','🤝 AGRA','🌾 USAID FtF','💚 One Acre Fund','🇰🇪 DigiFarm'].map(org => (
              <span key={org} className="text-sm font-bold text-gray-300">{org}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        <motion.div {...fadeUp()} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-4">
            ✨ Platform Features
          </div>
          <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight tracking-tight mb-4">
            Everything your farm needs<br />
            <span className="bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
              in one place
            </span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            From seed to sale — AgriMind is your complete digital farming companion powered by AI, IoT, and satellite intelligence.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon, title, desc }, i) => (
            <motion.div key={title} {...fadeUp(i * 0.06)}
              className="group bg-white/4 border border-white/8 rounded-2xl p-6 hover:bg-white/7 hover:border-green-500/30 transition-all duration-300 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-green-500 to-emerald-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
              <div className="w-12 h-12 bg-green-500/12 rounded-xl flex items-center justify-center text-2xl mb-4">{icon}</div>
              <h3 className="font-bold text-white text-base mb-2">{title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-8 bg-white/2">
        <div className="max-w-7xl mx-auto">
          <motion.div {...fadeUp()} className="text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-4">
              ⚡ How It Works
            </div>
            <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
              From data to decision in seconds
            </h2>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map(({ step, icon, title, color, desc }, i) => (
              <motion.div key={step} {...fadeUp(i * 0.1)} className="text-center">
                <div className={`w-16 h-16 bg-gradient-to-br ${color} rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg`}>
                  {icon}
                </div>
                <div className="text-xs font-black text-green-500 tracking-widest mb-2">STEP {step}</div>
                <div className="font-bold text-white text-lg mb-2">{title}</div>
                <div className="text-gray-400 text-sm leading-relaxed">{desc}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ──────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        <motion.div {...fadeUp()} className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-purple-500/10 border border-purple-500/20 text-purple-400 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-4">
            💬 Farmer Stories
          </div>
          <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">Real farmers, real results</h2>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map(({ name, location, role, avatar, color, stars, text }, i) => (
            <motion.div key={name} {...fadeUp(i * 0.1)}
              className="bg-white/4 border border-white/8 rounded-2xl p-6 flex flex-col"
            >
              <div className="text-amber-400 text-base mb-4">{'⭐'.repeat(stars)}</div>
              <p className="text-gray-300 text-sm leading-relaxed italic flex-1 mb-5">{text}</p>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${color} flex items-center justify-center text-white text-sm font-bold flex-shrink-0`}>
                  {avatar}
                </div>
                <div>
                  <div className="font-bold text-white text-sm">{name}</div>
                  <div className="text-xs text-gray-500">{location} · {role}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-8">
        <motion.div {...fadeUp()}
          className="max-w-4xl mx-auto text-center bg-gradient-to-br from-green-900/50 to-green-800/30 border border-green-500/20 rounded-3xl p-12 relative overflow-hidden"
        >
          <div className="absolute inset-0 opacity-5" style={{ backgroundImage:"radial-gradient(circle, #22c55e 1px, transparent 1px)", backgroundSize:"30px 30px" }} />
          <div className="relative">
            <div className="inline-flex items-center gap-2 bg-green-500/15 text-green-400 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-5">
              🌱 Free forever for farms under 2 hectares
            </div>
            <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-4">
              Ready to transform your farm?
            </h2>
            <p className="text-gray-400 text-lg mb-8 max-w-2xl mx-auto">
              Join 58,000+ farmers across Africa already using AI to protect crops, increase yields, and grow income sustainably.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <button
                onClick={() => navigate('/register')}
                className="flex items-center gap-2 px-8 py-4 bg-gradient-to-br from-green-500 to-green-700 text-white font-bold text-base rounded-full shadow-lg shadow-green-500/30 hover:-translate-y-0.5 transition-all"
              >
                🚀 Get Started Free
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2 px-8 py-4 bg-white/8 border border-white/15 text-white font-bold text-base rounded-full hover:bg-white/12 transition-all"
              >
                📊 View Live Demo
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────── */}
      <footer className="bg-gray-950 border-t border-white/6 pt-16 pb-10 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-12">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-500 to-green-800 flex items-center justify-center text-xl">🌿</div>
                <div className="text-xl font-extrabold text-white">Agri<span className="text-green-500">Mind</span></div>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed max-w-xs">
                Transforming agriculture from traditional guesswork into intelligent, predictive and sustainable farming across Africa.
              </p>
              <div className="flex gap-2 mt-4 flex-wrap">
                {['✅ AI Platform','✅ IoT Ready','✅ Mobile First'].map(t => (
                  <span key={t} className="text-xs bg-green-500/10 text-green-400 px-2 py-0.5 rounded-md">{t}</span>
                ))}
              </div>
            </div>
            {[
              { title:'Platform', links:['AI Detection','IoT Sensors','Smart Farm','Marketplace','AI Chat']  },
              { title:'Company',  links:['About Us','Careers','Press','Partners','Contact']                  },
              { title:'Support',  links:['Help Center','API Docs','Privacy','Terms','Status']                },
            ].map(({ title, links }) => (
              <div key={title}>
                <div className="text-xs font-bold text-green-400 uppercase tracking-widest mb-4">{title}</div>
                <ul className="space-y-2.5">
                  {links.map(link => (
                    <li key={link}>
                      <a href="#" className="text-sm text-gray-500 hover:text-white transition-colors">{link}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-white/6 pt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-gray-600">© 2025 AgriMind Technologies Ltd. Built with 💚 for African Farmers.</p>
            <p className="text-sm text-gray-600">🇰🇪 Nairobi, Kenya · hello@agrimind.ai</p>
          </div>
        </div>
      </footer>
    </div>
  );
}