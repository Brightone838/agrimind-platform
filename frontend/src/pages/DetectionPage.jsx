import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout } from '../components/layout';
import { Button, Badge, Spinner, Card, AlertCard } from '../components/ui';
import { useDetection, useCamera } from '../hooks';

const CROPS = [
  { id:'tomato',  icon:'🍅', label:'Tomato'  },
  { id:'maize',   icon:'🌽', label:'Maize'   },
  { id:'kale',    icon:'🥦', label:'Kale'    },
  { id:'beans',   icon:'🫘', label:'Beans'   },
  { id:'potato',  icon:'🥔', label:'Potato'  },
  { id:'cassava', icon:'🥕', label:'Cassava' },
  { id:'sorghum', icon:'🌾', label:'Sorghum' },
  { id:'banana',  icon:'🍌', label:'Banana'  },
];

const SEVERITY_COLOR = {
  critical: 'red', high: 'red', medium: 'amber', low: 'green', none: 'green',
};

export default function DetectionPage() {
  const [selectedCrop, setSelectedCrop] = useState('tomato');
  const [preview,      setPreview]      = useState(null);
  const [activeFile,   setActiveFile]   = useState(null);
  const [tab,          setTab]          = useState('upload');

  const { scan, scanning, progress, result } = useDetection();
  const { cameraMode, setCameraMode, capturedImage, capture, reset: resetCam } = useCamera();

  const onDrop = useCallback((files) => {
    const f = files[0];
    if (!f) return;
    setActiveFile(f);
    setPreview(URL.createObjectURL(f));
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg','.jpeg','.png','.webp'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const handleScan = async () => {
    if (!activeFile) return;
    await scan({ file: activeFile, cropType: selectedCrop });
  };

  const handleCapture = () => {
    const f = capture();
    if (f) { setActiveFile(f); setCameraMode(false); }
  };

  const reset = () => {
    setPreview(null);
    setActiveFile(null);
    resetCam();
  };

  const summary   = result?.summary;
  const detection = result?.detection;

  return (
    <AppLayout
      title="🔬 AI Crop Disease Detection"
      subtitle="EfficientNet-B4 CNN · 3.1M training images · 96.2% accuracy · ~2s scan"
      actions={<Button onClick={reset} variant="outline" icon="↺">New Scan</Button>}
    >
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── LEFT: Upload / Camera ──────────────────────── */}
        <div className="space-y-5">

          {/* Tab switcher */}
          <div className="flex gap-0 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit">
            {[['upload','📤 Upload'],['camera','📷 Camera']].map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === t
                    ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm'
                    : 'text-gray-500'
                }`}>
                {label}
              </button>
            ))}
          </div>

          {/* Upload zone */}
          {tab === 'upload' && (
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}>
              {!preview ? (
                <div
                  {...getRootProps()}
                  className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
                    isDragActive
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:border-green-400 hover:bg-green-50/50 dark:hover:bg-green-900/10'
                  }`}
                >
                  <input {...getInputProps()} />
                  <div className="text-5xl mb-4">📸</div>
                  <div className="font-bold text-gray-700 dark:text-gray-300 text-lg mb-2">
                    {isDragActive ? 'Drop image here!' : 'Upload Crop Leaf Image'}
                  </div>
                  <div className="text-sm text-gray-500 mb-5">
                    JPEG, PNG, WebP · Max 10MB · Drag & drop or click
                  </div>
                  <Button icon="📁">Browse Files</Button>
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 relative">
                  <img src={preview} alt="Uploaded leaf" className="w-full h-64 object-cover" />
                  <button
                    onClick={reset}
                    className="absolute top-3 right-3 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center text-sm hover:bg-black/70 transition-colors"
                  >
                    ✕
                  </button>
                  <div className="absolute bottom-3 left-3">
                    <Badge variant="green">✓ Image ready</Badge>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* Camera tab */}
          {tab === 'camera' && (
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="space-y-3">
              {!capturedImage ? (
                <div className="rounded-2xl overflow-hidden bg-gray-900 relative h-64 flex items-center justify-center">
                  {cameraMode ? (
                    <>
                      <div className="text-white text-center">
                        <div className="text-4xl mb-3 animate-pulse">📷</div>
                        <div className="text-sm font-medium opacity-75">Camera active — point at crop leaf</div>
                      </div>
                      <div className="absolute inset-6 border-2 border-green-400 rounded-xl">
                        <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-green-400 rounded-tl" />
                        <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-green-400 rounded-tr" />
                        <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-green-400 rounded-bl" />
                        <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-green-400 rounded-br" />
                        <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-green-400 to-transparent animate-scanline" />
                      </div>
                    </>
                  ) : (
                    <button onClick={() => setCameraMode(true)} className="text-center text-white">
                      <div className="text-5xl mb-3">📷</div>
                      <div className="text-sm font-medium opacity-75">Tap to open camera</div>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden relative">
                  <img src={capturedImage} alt="Captured" className="w-full h-64 object-cover" />
                  <button
                    onClick={() => { resetCam(); setCameraMode(true); }}
                    className="absolute top-3 right-3 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center text-sm"
                  >
                    ↺
                  </button>
                </div>
              )}
              {cameraMode && !capturedImage && (
                <Button onClick={handleCapture} fullWidth icon="📷">Capture Photo</Button>
              )}
            </motion.div>
          )}

          {/* Crop selector */}
          <Card padding="p-5">
            <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">Select Crop Type</div>
            <div className="flex flex-wrap gap-2">
              {CROPS.map(({ id, icon, label }) => (
                <button key={id} onClick={() => setSelectedCrop(id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all border ${
                    selectedCrop === id
                      ? 'bg-green-600 text-white border-green-600 shadow-sm-green'
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-green-400 bg-white dark:bg-gray-900'
                  }`}>
                  {icon} {label}
                </button>
              ))}
            </div>
          </Card>

          {/* Scan button */}
          <Button
            onClick={handleScan}
            disabled={!activeFile && !capturedImage}
            loading={scanning}
            fullWidth
            size="lg"
            icon="🔬"
          >
            {scanning ? `Analyzing... ${progress}%` : 'Run AI Disease Scan'}
          </Button>

          {scanning && (
            <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-green-500 to-green-400 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          )}

          {/* AI Model Info */}
          <Card padding="p-5">
            <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">🧠 AI Model Info</div>
            <div className="space-y-2.5">
              {[
                ['Architecture',    'EfficientNet-B4 CNN'],
                ['Training Images', '3,100,000+'         ],
                ['Disease Classes', '214 diseases'       ],
                ['Accuracy',        '96.2%'              ],
                ['Avg Scan Time',   '~2.1 seconds'       ],
                ['Last Updated',    'May 2025'           ],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-sm border-b border-gray-100 dark:border-gray-800 pb-2 last:border-0 last:pb-0">
                  <span className="text-gray-500 dark:text-gray-400">{k}</span>
                  <span className={`font-semibold ${k === 'Accuracy' ? 'text-green-600' : 'text-gray-900 dark:text-white'}`}>
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ── RIGHT: Results ─────────────────────────────── */}
        <div className="space-y-5">
          <AnimatePresence mode="wait">
            {!result ? (
              <motion.div key="empty" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
                <Card padding="p-12" className="text-center">
                  <div className="text-6xl mb-4">🌿</div>
                  <div className="font-bold text-lg text-gray-700 dark:text-gray-300 mb-2">Ready to Scan</div>
                  <div className="text-sm text-gray-500 max-w-xs mx-auto">
                    Upload a crop leaf image and click "Run AI Disease Scan" to get instant AI analysis with treatment recommendations.
                  </div>
                </Card>

                <Card padding="p-5" className="mt-5">
                  <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">🕒 Recent Scans</div>
                  <div className="space-y-2.5">
                    {[
                      { crop:'🍅 Tomato', result:'Late Blight',  conf:94.8, badge:'red',   time:'2h ago'   },
                      { crop:'🌽 Maize',  result:'Healthy',      conf:99.1, badge:'green', time:'Yesterday' },
                      { crop:'🥦 Kale',   result:'Downy Mildew', conf:88.3, badge:'amber', time:'2d ago'   },
                    ].map((s, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                        <div className="text-2xl">{s.crop.split(' ')[0]}</div>
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            {s.crop.split(' ')[1]} — {s.result}
                          </div>
                          <div className="text-xs text-gray-500">{s.conf}% confidence · {s.time}</div>
                        </div>
                        <Badge variant={s.badge}>{s.result === 'Healthy' ? '✓' : '⚠️'}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="result" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} className="space-y-5">

                {/* Disease result card */}
                <Card padding="p-6">
                  <div className="flex items-start justify-between mb-5">
                    <div>
                      <div className={`text-xl font-extrabold ${summary?.is_healthy ? 'text-green-600' : 'text-red-600'}`}>
                        {summary?.is_healthy ? '✅ Crop is Healthy!' : `🦠 ${summary?.disease_name || 'Disease Detected'}`}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">{selectedCrop} · Scanned just now</div>
                    </div>
                    <Badge variant={SEVERITY_COLOR[summary?.severity || 'none']}>
                      {summary?.severity || 'none'}
                    </Badge>
                  </div>

                  <div className="mb-5">
                    <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">AI Confidence Scores</div>
                    <div className="space-y-3">
                      {(detection?.all_predictions || []).slice(0, 3).map((pred, i) => (
                        <div key={i}>
                          <div className="flex items-center justify-between text-sm mb-1">
                            <span className="text-gray-600 dark:text-gray-400">{pred.display_name || pred.class_name}</span>
                            <span className={`font-bold ${i === 0 && !summary?.is_healthy ? 'text-red-600' : 'text-gray-700 dark:text-gray-300'}`}>
                              {pred.confidence?.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <motion.div
                              className={`h-full rounded-full ${
                                i === 0 && !summary?.is_healthy ? 'bg-red-500' :
                                i === 0 ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'
                              }`}
                              initial={{ width: 0 }}
                              animate={{ width: `${pred.confidence}%` }}
                              transition={{ duration: 0.8, delay: i * 0.1 }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {!summary?.is_healthy && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
                      <div className="font-semibold text-sm text-red-700 dark:text-red-400 mb-2">
                        ⚠️ About {summary?.disease_name}
                      </div>
                      <div className="text-sm text-red-800 dark:text-red-300 leading-relaxed">
                        {summary?.disease_name === 'Late Blight'
                          ? 'Phytophthora infestans — spreads rapidly in cool moist conditions. Can destroy 100% of crop within 5–7 days if untreated. Immediate action required.'
                          : `${summary?.disease_name} is a ${summary?.severity} severity disease. Follow the treatment plan below immediately.`}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-3">
                      <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Severity</div>
                      <div className={`font-bold ${
                        summary?.severity === 'critical' ? 'text-red-600' :
                        summary?.severity === 'high'     ? 'text-amber-600' : 'text-green-600'
                      }`}>
                        {summary?.severity || 'None'}
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-3">
                      <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Scan Time</div>
                      <div className="font-bold text-gray-900 dark:text-white">
                        {summary?.processing_time_ms || 2100}ms
                      </div>
                    </div>
                  </div>
                </Card>

                {/* Treatment plan */}
                {!summary?.is_healthy && (
                  <Card padding="p-6">
                    <div className="font-bold text-gray-900 dark:text-white mb-4">💊 AI Treatment Plan</div>
                    <div className="space-y-3 mb-5">
                      {(summary?.treatments || [
                        { step:1, action:'Apply copper oxychloride 2.5g/L immediately — spray ALL foliage today'  },
                        { step:2, action:'Remove and BURN infected leaves. Do not compost.'                        },
                        { step:3, action:'Switch to drip irrigation. No overhead watering for 2 weeks.'           },
                        { step:4, action:'Re-scan with AgriMind every 3 days to track progress.'                  },
                      ]).map((t) => (
                        <div key={t.step} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                          <div className="w-7 h-7 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {t.step}
                          </div>
                          <div className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{t.action}</div>
                        </div>
                      ))}
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
                      <div className="font-semibold text-sm text-green-700 dark:text-green-400 mb-2">🛒 Nearest Supplier</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        Nakuru Agrovets — Copper fungicide in stock<br />📍 2.3km · Open now · ⭐ 4.8
                      </div>
                      <Button size="sm" className="mt-3" icon="🗺️">Get Directions</Button>
                    </div>
                  </Card>
                )}

                {(summary?.prevention_tips || []).length > 0 && (
                  <Card padding="p-5">
                    <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-3">🛡️ Prevention Tips</div>
                    <ul className="space-y-2">
                      {summary.prevention_tips.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                          <span className="text-green-500 mt-0.5">✓</span>
                          {tip.tip || tip}
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AppLayout>
  );
}