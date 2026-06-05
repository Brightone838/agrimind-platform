import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge } from '../components/ui';
import { useAuth } from '../hooks';
import toast from 'react-hot-toast';

const BOT_RESPONSES = {
  disease: [
    "Based on your description, this sounds like **Late Blight (Phytophthora infestans)**. 🦠\n\n**Immediate steps:**\n1. Apply copper oxychloride 2.5g/L — spray ALL leaves today\n2. Remove infected leaves immediately and BURN them\n3. Switch to drip irrigation — no overhead watering\n4. Re-scan with AgriMind AI Detection every 3 days\n\nNearby supplier: Nakuru Agrovets — copper fungicide in stock 📍 2.3km away",
    "The symptoms you described match **Early Blight (Alternaria solani)**. Less urgent than Late Blight but needs treatment.\n\n**Treatment plan:**\n1. Apply mancozeb or chlorothalonil fungicide weekly\n2. Remove badly infected lower leaves\n3. Ensure balanced potassium fertilization\n4. Avoid overhead irrigation",
  ],
  irrigation: [
    "Based on current sensor data, your soil moisture is at **62%** — adequate but monitor closely. 💧\n\n**Recommendation:** Irrigate Field B tomorrow at **6:00 AM** with approximately **2,400 liters**.\n\n**Tips to save water:**\n• Use drip irrigation (saves 40% vs flood)\n• Mulch around plants (reduces evaporation 30%)\n• Water in early morning (5–7 AM) only",
    "Your irrigation schedule looks good! AI analysis shows **optimal soil moisture** across most fields.\n\n📊 Field Status:\n• Field A (Maize) — 72% ✅ Excellent\n• Field B (Tomatoes) — 52% ⚠️ Irrigate tomorrow\n• Field C (Kale) — 68% ✅ Good",
  ],
  weather: [
    "🌤️ **Today's Farm Weather — Nakuru, Kenya**\n\nTemperature: 24°C | Humidity: 74% | Wind: 12 km/h\nRain forecast: 6.2mm tomorrow morning\n\n**AI Farm Advice:**\n• ✅ Safe to spray fungicide today\n• ⚠️ Postpone fertilizer until after tomorrow's rain\n• 💧 Irrigate before rain to maximize absorption\n• 🦠 High humidity → elevated disease risk",
    "📅 **5-Day Forecast:**\n\nToday ☀️ 26°C — Spray fungicide today\nTomorrow 🌦️ 22°C, 6mm rain — No spraying\nWednesday ☁️ 20°C — Scout for disease\nThursday ☀️ 28°C — Fertilize & irrigate\nFriday 🌤️ 27°C — Good harvest weather",
  ],
  market: [
    "💰 **Today's Market Prices (KES/kg):**\n\n🌽 Maize: KES 48–52 | Trend: 📈 +8%\n🍅 Tomatoes: KES 75–90 | Trend: 📉 -5%\n🥦 Kale: KES 28–35 | Trend: ➡️ Stable\n🫘 Beans: KES 85–95 | Trend: 📈 +12%\n🥔 Potatoes: KES 48–58 | Trend: ➡️ Stable\n\n💡 **Best opportunity:** Beans prices rising — good time to sell!",
    "📊 **Market Intelligence:**\n\nMaize prices expected to rise 15% in June as local stocks deplete.\n\n**Recommendation:** If you have proper storage, hold maize for 3-4 more weeks.\n\nBest markets right now:\n• Maize → Mombasa (KES 55/kg)\n• Tomatoes → Nairobi (KES 85/kg)\n• Beans → Mombasa (KES 95/kg)",
  ],
  fertilizer: [
    "🧪 **Fertilizer Recommendations:**\n\nBased on your soil analysis (pH 6.8, Low Phosphorus):\n\n**Immediate (within 48 hours):**\n• Foliar MAP spray 5g/L — quick phosphorus fix\n\n**At next planting:**\n• DAP 100 kg/ha — corrects critical P deficiency\n• CAN 50 kg/ha top-dress at knee-height\n\n**Long-term:**\n• Well-composted manure 5,000 kg/ha",
  ],
  pest: [
    "🐛 **Pest Risk Assessment:**\n\nCurrent conditions (24°C, 74% humidity) create HIGH risk for:\n\n1. **Fall Armyworm** (HIGH) — Scout maize whorls daily for frass\n   Treatment: Coragen 60ml/20L | Organic: Neem oil spray\n\n2. **Aphids** (MEDIUM) — Inspect leaf undersides on kale\n   Treatment: Dimethoate | Organic: Neem oil + soapy water\n\n**IPM Reminder:** Avoid broad-spectrum pesticides to protect natural predators 🐞",
  ],
  general: [
    "Hello! 👋 I'm your **AgriMind AI Assistant** — your 24/7 farming expert.\n\nI can help you with:\n🔬 **Crop disease** — describe symptoms or upload a photo\n💧 **Irrigation** — when and how much to water\n🌤️ **Weather** — forecasts and farming advice\n💰 **Market prices** — where to sell for best price\n🧪 **Soil & fertilizer** — nutrient recommendations\n🐛 **Pest control** — identification and treatment\n\nWhat's happening on your farm today?",
    "I'm here to help! AgriMind AI combines real-time sensor data, weather forecasts, and expert knowledge to give you personalized farming advice.\n\nTip: For the most accurate disease detection, use the **AI Detection** feature to upload a photo of your crop leaf. I'll analyze it with 96.2% accuracy! 📸",
  ],
};

const QUICK_PROMPTS = [
  { label:'Disease check',  text:'My tomatoes have brown spots with white powder underneath. What disease is this?' },
  { label:'Irrigation',     text:'When should I irrigate my maize field?'                                           },
  { label:'Market prices',  text:'What are the current market prices for maize and beans?'                         },
  { label:'Weather',        text:'What is the weather forecast for my farm this week?'                             },
  { label:'Fertilizer',     text:'What fertilizer should I apply to my tomatoes?'                                  },
  { label:'Pest control',   text:'I see insects eating my maize leaves. What should I do?'                         },
];

const LANGUAGES = [
  { code:'en',  label:'English',  flag:'🇬🇧' },
  { code:'sw',  label:'Swahili',  flag:'🇰🇪' },
  { code:'fr',  label:'Français', flag:'🇫🇷' },
  { code:'luo', label:'Dholuo',   flag:'🇰🇪' },
  { code:'kik', label:'Gĩkũyũ',  flag:'🇰🇪' },
  { code:'luh', label:'Luhya',    flag:'🇰🇪' },
  { code:'ha',  label:'Hausa',    flag:'🇳🇬' },
  { code:'am',  label:'Amharic',  flag:'🇪🇹' },
];

const CHAT_HISTORY = [
  { id:'1', title:'Late blight treatment plan',       time:'09:24 AM',   active:true  },
  { id:'2', title:'Irrigation schedule advice',       time:'Yesterday'              },
  { id:'3', title:'Best maize variety for Nakuru',    time:'2 days ago'             },
  { id:'4', title:'Fertilizer for tomatoes',          time:'1 week ago'             },
  { id:'5', title:'Armyworm identification',          time:'2 weeks ago'            },
];

function detectIntent(text) {
  const t = text.toLowerCase();
  if (t.match(/disease|spot|wilt|mold|blight|fungal|sick|yellow|brown|white powder|ugonjwa|madoa/i)) return 'disease';
  if (t.match(/irrigat|water|moisture|mwagili|maji|pump/i))     return 'irrigation';
  if (t.match(/weather|rain|forecast|temperature|humidity|hewa|mvua|joto/i)) return 'weather';
  if (t.match(/price|market|sell|soko|bei|cost/i))               return 'market';
  if (t.match(/fertilizer|npk|manure|mbolea|nutrient|soil|nitrogen|phosphor/i)) return 'fertilizer';
  if (t.match(/pest|insect|worm|aphid|locust|wadudu|viwavi/i))   return 'pest';
  return 'general';
}

function getBotResponse(intent) {
  const responses = BOT_RESPONSES[intent] || BOT_RESPONSES.general;
  return responses[Math.floor(Math.random() * responses.length)];
}

function renderMessage(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>')
    .replace(/• /g, '&nbsp;&nbsp;• ');
}

export default function ChatbotPage() {
  const { user } = useAuth();
  const [messages,    setMessages]    = useState([
    {
      id: 1, role: 'bot', ts: new Date(),
      text: `Hello ${user?.first_name || 'Farmer'}! 👋 I'm your **AgriMind AI Assistant** — your 24/7 farming expert available in 15 languages.\n\nI can help with crop diseases, irrigation, weather, market prices, fertilizer, and much more. What's happening on your farm today?`,
    },
  ]);
  const [input,       setInput]       = useState('');
  const [typing,      setTyping]      = useState(false);
  const [lang,        setLang]        = useState('en');
  const [voiceActive, setVoiceActive] = useState(false);
  const [listening,   setListening]   = useState(false);
  const [chatId,      setChatId]      = useState('1');
  const [recognition, setRecognition] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous    = false;
      rec.interimResults = false;
      rec.lang          = lang === 'sw' ? 'sw-KE' : lang === 'fr' ? 'fr-FR' : 'en-KE';
      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setInput(transcript);
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      rec.onend   = () => setListening(false);
      setRecognition(rec);
    }
  }, [lang]);

  const startListening = useCallback(() => {
    if (!recognition) return toast.error('Voice recognition not supported in your browser');
    setListening(true);
    recognition.start();
    toast('🎤 Listening... speak now', { duration: 3000 });
  }, [recognition]);

  const stopListening = useCallback(() => {
    recognition?.stop();
    setListening(false);
  }, [recognition]);

  const speak = useCallback((text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, '').replace(/[#•]/g, '');
    const utt   = new SpeechSynthesisUtterance(clean);
    utt.lang    = lang === 'sw' ? 'sw-KE' : lang === 'fr' ? 'fr-FR' : 'en-KE';
    utt.rate    = 0.9;
    utt.pitch   = 1.0;
    utt.volume  = 1.0;
    window.speechSynthesis.speak(utt);
  }, [lang]);

  const sendMessage = useCallback(async (text) => {
    const msg = text || input.trim();
    if (!msg) return;
    setInput('');

    const userMsg = { id: Date.now(), role: 'user', text: msg, ts: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setTyping(true);

    const thinkTime = 1200 + Math.random() * 800;
    await new Promise(r => setTimeout(r, thinkTime));

    const intent   = detectIntent(msg);
    const response = getBotResponse(intent);
    const botMsg   = { id: Date.now() + 1, role: 'bot', text: response, ts: new Date(), intent };

    setMessages(prev => [...prev, botMsg]);
    setTyping(false);

    if (voiceActive) speak(response);
  }, [input, voiceActive, speak]);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const newChat = () => {
    setChatId(Date.now().toString());
    setMessages([{
      id: 1, role: 'bot', ts: new Date(),
      text: `Hello ${user?.first_name || 'Farmer'}! 👋 I'm your AgriMind AI Assistant. How can I help you today?`,
    }]);
    inputRef.current?.focus();
  };

  return (
    <AppLayout
      title="🤖 AgriMind AI Assistant"
      subtitle="24/7 multilingual agricultural intelligence · Voice · WhatsApp · SMS · USSD"
    >
      <div className="flex gap-5 h-[calc(100vh-200px)] min-h-[500px]">

        {/* SIDEBAR */}
        <div className="hidden lg:flex flex-col w-72 flex-shrink-0 gap-4">
          <Button fullWidth icon="✏️" onClick={newChat}>New Conversation</Button>

          <Card padding="p-4 flex-1 overflow-y-auto">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Recent Chats</div>
            <div className="space-y-1">
              {CHAT_HISTORY.map((chat) => (
                <button key={chat.id} onClick={() => setChatId(chat.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-all ${
                    chatId === chat.id ? 'bg-green-50 dark:bg-green-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                  }`}>
                  <div className={`text-sm font-semibold truncate ${
                    chatId === chat.id ? 'text-green-700 dark:text-green-400' : 'text-gray-700 dark:text-gray-300'
                  }`}>{chat.title}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{chat.time}</div>
                </button>
              ))}
            </div>
          </Card>

          <Card padding="p-4">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Language</div>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map(({ code, label, flag }) => (
                <button key={code} onClick={() => setLang(code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                    lang === code
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                      : 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-green-400'
                  }`}>
                  {flag} {label}
                </button>
              ))}
            </div>
          </Card>

          <Card padding="p-4 space-y-3">
            <div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">🎙️ Voice Mode</div>
              <button onClick={() => setVoiceActive(!voiceActive)}
                className={`w-full py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
                  voiceActive
                    ? 'border-green-500 bg-green-500 text-white'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-green-400'
                }`}>
                {voiceActive ? '🔊 Voice On — AI will speak' : '🔇 Voice Off — Click to enable'}
              </button>
              <p className="text-xs text-gray-400 mt-1.5">AI reads responses aloud in your language</p>
            </div>
            <div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">💬 WhatsApp Bot</div>
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-3">
                <div className="text-xs font-semibold text-green-700 dark:text-green-400 mb-1">Chat on WhatsApp</div>
                <div className="text-xs text-gray-600 dark:text-gray-400">+254 700 246 000</div>
                <div className="text-xs text-gray-500 mt-1">Works without internet! Send photos for disease detection.</div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">📟 USSD (No Internet)</div>
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-3">
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">Dial from any phone</div>
                <div className="text-lg font-black text-blue-600 dark:text-blue-400">*384#</div>
                <div className="text-xs text-gray-500 mt-1">Works on feature phones. Available in 7 languages.</div>
              </div>
            </div>
          </Card>
        </div>

        {/* CHAT MAIN */}
        <div className="flex-1 flex flex-col card overflow-hidden p-0 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-lg">🌿</div>
              <div>
                <div className="font-bold text-sm text-gray-900 dark:text-white">AgriMind AI Assistant</div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span className="pulse-dot" />
                  Online · Responds instantly · {LANGUAGES.find(l => l.code === lang)?.label}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {voiceActive && <Badge variant="green">🔊 Voice On</Badge>}
              <button
                title="Voice input"
                onMouseDown={startListening} onMouseUp={stopListening}
                onTouchStart={startListening} onTouchEnd={stopListening}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center text-base transition-all ${
                  listening
                    ? 'border-red-400 bg-red-50 dark:bg-red-900/20 animate-pulse'
                    : 'border-gray-200 dark:border-gray-700 hover:border-green-400 bg-white dark:bg-gray-900'
                }`}>
                🎤
              </button>
              <button onClick={newChat}
                className="w-9 h-9 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-center text-sm hover:border-green-400 bg-white dark:bg-gray-900">
                ✏️
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <AnimatePresence>
              {messages.map((msg) => (
                <motion.div key={msg.id}
                  initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
                  className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold mt-0.5 ${
                    msg.role === 'bot'
                      ? 'bg-gradient-to-br from-green-500 to-green-700 text-white text-base'
                      : 'bg-gradient-to-br from-blue-500 to-blue-700 text-white text-xs'
                  }`}>
                    {msg.role === 'bot' ? '🌿' : `${user?.first_name?.[0] || 'U'}${user?.last_name?.[0] || ''}`}
                  </div>
                  <div className={`max-w-[78%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        msg.role === 'bot'
                          ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-tl-sm'
                          : 'bg-gradient-to-br from-green-500 to-green-700 text-white rounded-tr-sm'
                      }`}
                      dangerouslySetInnerHTML={{ __html: renderMessage(msg.text) }}
                    />
                    <div className="flex items-center gap-2 mt-1 px-1">
                      <span className="text-xs text-gray-400">
                        {msg.ts.toLocaleTimeString('en-KE', { hour:'2-digit', minute:'2-digit' })}
                      </span>
                      {msg.role === 'bot' && (
                        <button onClick={() => speak(msg.text)}
                          className="text-xs text-gray-400 hover:text-green-600 transition-colors"
                          title="Read aloud">
                          🔊
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Typing indicator */}
            {typing && (
              <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-base">🌿</div>
                <div className="bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-2xl rounded-tl-sm">
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2].map(i => (
                      <div key={i}
                        className="w-2 h-2 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce"
                        style={{ animationDelay:`${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick prompts */}
          <div className="px-5 py-2 border-t border-gray-100 dark:border-gray-800 flex gap-2 overflow-x-auto flex-shrink-0">
            {QUICK_PROMPTS.map(({ label, text }) => (
              <button key={label} onClick={() => sendMessage(text)}
                className="flex-shrink-0 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-full text-xs font-semibold text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/30 transition-all whitespace-nowrap">
                {label}
              </button>
            ))}
          </div>

          {/* Input area */}
          <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 flex gap-3 items-end flex-shrink-0">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={`Ask anything about farming... (${LANGUAGES.find(l => l.code === lang)?.label})`}
                rows={1}
                style={{ resize:'none', minHeight:'44px', maxHeight:'120px' }}
                className="w-full px-4 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/10 transition-all font-[inherit] resize-none"
                onInput={e => {
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                }}
              />
            </div>
            <button
              onMouseDown={startListening} onMouseUp={stopListening}
              onTouchStart={startListening} onTouchEnd={stopListening}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl transition-all flex-shrink-0 ${
                listening
                  ? 'bg-red-500 text-white animate-pulse shadow-lg'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:bg-green-50 dark:hover:bg-green-900/20 hover:text-green-600'
              }`}
              title="Hold to speak">
              🎤
            </button>
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim() || typing}
              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-green-500 to-green-700 text-white flex items-center justify-center text-lg shadow-sm disabled:opacity-50 hover:shadow-md-green hover:-translate-y-0.5 transition-all flex-shrink-0">
              ➤
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}