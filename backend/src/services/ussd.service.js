'use strict';
/**
 * AgriMind USSD Service — Africa's Talking
 * Dial *384# from ANY phone — no internet needed
 * Supports: Swahili, English, Luo, Kikuyu, Luhya
 */

const express = require('express');
const { get, set } = require('../config/redis');
const logger = require('../utils/logger');

// ── MENU STRINGS ──────────────────────────────────────────
const MENUS = {
  main: {
    sw: `CON Karibu AgriMind 🌿\nMfumo wa kilimo cha akili\n\n1. Magonjwa ya mazao\n2. Hali ya hewa\n3. Bei za soko\n4. Umwagiliaji\n5. Msaada\n6. Lugha`,
    en: `CON Welcome to AgriMind 🌿\nAI Smart Farming\n\n1. Crop disease check\n2. Weather forecast\n3. Market prices\n4. Irrigation advice\n5. Help\n6. Language`,
    luo: `CON Kawo AgriMind 🌿\nPur mar AI\n\n1. Tuo mag cham\n2. Thuond polo\n3. Nenruok mar chiro\n4. Tiyruok gi pii\n5. Kony\n6. Dhok`,
    kik: `CON Warimu AgriMind 🌿\nŨrimũ wa AI\n\n1. Magonjwa ya mĩhĩa\n2. Hali ya hewa\n3. Bei ya soko\n4. Umwagiliaji\n5. Ũteithio\n6. Rũrĩmĩ`,
  },

  crop_select: {
    sw: `CON Chagua zao:\n1. Mahindi\n2. Nyanya\n3. Sukumawiki\n4. Maharagwe\n5. Viazi\n6. Muhogo\n7. Ndizi\n0. Rudi nyuma`,
    en: `CON Select crop:\n1. Maize\n2. Tomato\n3. Kale\n4. Beans\n5. Potato\n6. Cassava\n7. Banana\n0. Go back`,
    luo: `CON Yier cham:\n1. Bando\n2. Nyanya\n3. Sukuma\n4. Dengu\n5. Viazi\n6. Muhogo\n7. Ndizi\n0. Dogi`,
    kik: `CON Thura mũhĩa:\n1. Mĩgĩĩ\n2. Nyanya\n3. Kale\n4. Maharagwe\n5. Ngwaci\n0. Okia`,
  },

  symptom_select: {
    sw: `CON Dalili unayoona:\n1. Madoa meusi/kahawia kwenye majani\n2. Mimea inakauka/kunyauka\n3. Unga mweupe kwenye majani\n4. Mimea haikua vizuri\n5. Wadudu wanaoonekana\n0. Rudi nyuma`,
    en: `CON Symptoms you see:\n1. Black/brown spots on leaves\n2. Wilting or drying plants\n3. White powder on leaves\n4. Stunted growth\n5. Insects visible\n0. Go back`,
    luo: `CON Neno ma inhiny:\n1. Kido mathithi e opolo\n2. Cham chwer\n3. Meny mabor e opolo\n4. Cham ot odong\n5. Kudni inhiny\n0. Dogi`,
  },

  weather_towns: {
    sw: `CON Chagua mji wako:\n1. Nairobi\n2. Nakuru\n3. Kisumu\n4. Mombasa\n5. Eldoret\n6. Thika\n7. Nyeri\n0. Rudi nyuma`,
    en: `CON Select your town:\n1. Nairobi\n2. Nakuru\n3. Kisumu\n4. Mombasa\n5. Eldoret\n6. Thika\n7. Nyeri\n0. Go back`,
    luo: `CON Yier taon mari:\n1. Nairobi\n2. Nakuru\n3. Kisumu\n4. Mombasa\n5. Eldoret\n0. Dogi`,
  },

  market_crops: {
    sw: `CON Bei ya zao gani?\n1. Mahindi\n2. Nyanya\n3. Sukumawiki\n4. Maharagwe\n5. Viazi\n6. Kahawa\n7. Vitunguu\n0. Rudi nyuma`,
    en: `CON Price for which crop?\n1. Maize\n2. Tomatoes\n3. Kale\n4. Beans\n5. Potatoes\n6. Coffee\n7. Onions\n0. Go back`,
    luo: `CON Nenruok mag cham mane?\n1. Bando\n2. Nyanya\n3. Sukuma\n4. Dengu\n5. Viazi\n0. Dogi`,
  },

  language_select: {
    sw: `CON Chagua lugha:\n1. Kiswahili\n2. English\n3. Dholuo\n4. Gikuyu\n5. Luhya`,
    en: `CON Select language:\n1. Kiswahili\n2. English\n3. Dholuo\n4. Gikuyu\n5. Luhya`,
    luo: `CON Yier dhok:\n1. Kiswahili\n2. English\n3. Dholuo\n4. Gikuyu\n5. Luhya`,
  },
};

// ── STATIC RESPONSES ──────────────────────────────────────
const RESPONSES = {
  disease: {
    sw: {
      '1': { '1':'END Madoa meusi kwenye mahindi: Hii inaweza kuwa Leaf Blight au Viwavi wa Jeshi. Angalia ndani ya jani la kati kwa kinyesi. Tumia Coragen 60ml/20L. Nyunyiza asubuhi. Tuma SMS MSAADA kwa maelezo zaidi.', '2':'END Madoa meusi kwenye nyanya: Hii inaweza kuwa Late Blight. HATARI SANA! Tumia dawa ya copper fungicide 2.5g/L leo hii. Ondoa majani yaliyoathirika na uchome. Usinyunyize maji juu ya majani. Tuma SMS MSAADA.', '3':'END Sukumawiki yenye madoa: Inaweza kuwa Downy Mildew. Tumia mancozeb. Acha nafasi kati ya mimea. Epuka umwagiliaji wa juu.', '4':'END Maharagwe yenye madoa: Inaweza kuwa Bean Rust. Tumia mancozeb au chlorothalonil. Angalia kila siku 3.', '5':'END Viazi vyenye madoa meusi: Late Blight! HATARI SANA! Tumia Ridomil Gold au copper fungicide haraka sana.', 'default':'END Kwa ushauri kamili wa magonjwa, piga simu AgriMind au tembelea agrimind.ai. Tuma SMS MSAADA kwa namba yetu.' },
      '2': { '1':'END Mahindi yanakauka: Inaweza kuwa ukame au Viwavi wa Jeshi. Angalia udongo - kama umekauka, mwagilia haraka. Kama kuna viwavi, tumia Coragen. Piga *384# tena kwa msaada zaidi.', '2':'END Nyanya zinakauka: Bacterial Wilt au ukame. Ondoa mimea iliyokauka kabisa. Boresha mfumo wa maji. Epuka maji mengi kwenye shina.', 'default':'END Kukauka kwa mimea kunaweza kuwa magonjwa au ukame. Angalia udongo - kama ni kavu, mwagilia. Kama ni ugonjwa, wasiliana na AgriMind.' },
      '3': { 'default':'END Unga mweupe kwenye majani: Powdery Mildew. Tumia dawa ya sulfuri au potassium bicarbonate. Boresha mzunguko wa hewa kati ya mimea. Punguza umwagiliaji wa juu.' },
      '4': { 'default':'END Mimea kutokua vizuri: Inaweza kuwa upungufu wa madini au magonjwa ya udongo. Jaribu udongo kwa pH na NPK. Weka mbolea ya DAP au NPK. Wasiliana na AgriMind kwa ushauri.' },
      '5': { 'default':'END Wadudu wanaoonekana: Angalia aina ya wadudu. Viwavi wa Jeshi: tumia Coragen. Vidukari (aphids): tumia neem oil au dimethoate. Nzi weupe: tumia imidacloprid. Piga *384# tena kwa ushauri zaidi.' },
    },
    en: {
      '1': { '1':'END Black spots on maize: Could be Leaf Blight or Fall Armyworm. Check the whorl for frass. Apply Coragen 60ml/20L. Spray early morning. SMS HELP for more info.', '2':'END Black spots on tomatoes: Likely Late Blight. URGENT! Apply copper fungicide 2.5g/L TODAY. Remove and burn infected leaves. Do not spray water on leaves. SMS HELP.', '3':'END Kale with spots: Likely Downy Mildew. Apply mancozeb. Ensure spacing. Avoid overhead irrigation.', '4':'END Beans with spots: Likely Bean Rust. Apply mancozeb or chlorothalonil. Scout every 3 days.', '5':'END Potatoes with black spots: Late Blight! URGENT! Apply Ridomil Gold or copper fungicide immediately.', 'default':'END For complete disease advice, call AgriMind or visit agrimind.ai. SMS HELP to our number.' },
      '2': { '1':'END Wilting maize: Could be drought or Fall Armyworm. Check soil — if dry, irrigate immediately. If armyworm, apply Coragen. Dial *384# for more help.', '2':'END Wilting tomatoes: Bacterial Wilt or drought. Remove completely wilted plants. Improve drainage. Avoid waterlogging.', 'default':'END Wilting could be disease or drought. Check soil moisture. If dry, irrigate. If disease, contact AgriMind.' },
      '3': { 'default':'END White powder on leaves: Powdery Mildew. Apply sulfur or potassium bicarbonate fungicide. Improve airflow. Reduce overhead watering.' },
      '4': { 'default':'END Stunted growth: Could be nutrient deficiency or soil disease. Test soil for pH and NPK. Apply DAP or NPK fertilizer. Contact AgriMind for advice.' },
      '5': { 'default':'END Insects visible: Identify pest type. Armyworm: apply Coragen. Aphids: use neem oil or dimethoate. Whitefly: apply imidacloprid. Dial *384# for more advice.' },
    },
    luo: {
      '1': { '2':'END Kido mathithi e nyanya: Late Blight! Piyo! Keny yath mar copper 2.5g/L kawuono. Longi opolo ma tuo. Kik siemo pii piny opolo.', 'default':'END Ne awiyo mar tuo, luong AgriMind kata lim agrimind.ai.' },
    },
  },

  weather: {
    sw: {
      '1':'END Nairobi: Joto 22°C, Unyevu 78%, Mvua 8mm inatarajiwa. Hatari ya magonjwa: WASTANI. Shauri: Nyunyiza dawa kabla ya mvua. Epuka kumwagilia jana ya mvua.',
      '2':'END Nakuru: Joto 24°C, Unyevu 74%, Mvua 6mm inatarajiwa. Hatari ya magonjwa: JUU. Shauri: Tumia copper fungicide leo. Umwagiliaji: kesho asubuhi saa 12.',
      '3':'END Kisumu: Joto 28°C, Unyevu 82%, Mvua 12mm inatarajiwa. Hatari ya magonjwa: JUU SANA. Shauri: Nyunyiza fungicide SASA. Hewa ya unyevu mwingi — angalia magonjwa kila siku.',
      '4':'END Mombasa: Joto 30°C, Unyevu 85%, Mvua 4mm. Hatari ya magonjwa: JUU. Shauri: Mwagilia asubuhi. Tumia dawa ya kuzuia magonjwa.',
      '5':'END Eldoret: Joto 20°C, Unyevu 68%, Hakuna mvua. Hatari ya magonjwa: CHINI. Shauri: Hali nzuri ya kupanda na kumwagilia.',
      '6':'END Thika: Joto 25°C, Unyevu 71%, Mvua 5mm. Hali nzuri kwa mazao.',
      '7':'END Nyeri: Joto 19°C, Unyevu 76%, Mvua 10mm inatarajiwa. Angalia magonjwa ya ukungu.',
    },
    en: {
      '1':'END Nairobi: Temp 22°C, Humidity 78%, Rain 8mm expected. Disease risk: MEDIUM. Advice: Spray fungicide before rain.',
      '2':'END Nakuru: Temp 24°C, Humidity 74%, Rain 6mm expected. Disease risk: HIGH. Advice: Apply copper fungicide today. Irrigate tomorrow 6 AM.',
      '3':'END Kisumu: Temp 28°C, Humidity 82%, Rain 12mm expected. Disease risk: VERY HIGH. Advice: Spray fungicide NOW. Scout for disease daily.',
      '4':'END Mombasa: Temp 30°C, Humidity 85%, Rain 4mm. Disease risk: HIGH. Advice: Irrigate in morning. Apply preventive fungicide.',
      '5':'END Eldoret: Temp 20°C, Humidity 68%, No rain. Disease risk: LOW. Good conditions for planting.',
      '6':'END Thika: Temp 25°C, Humidity 71%, Rain 5mm. Good crop conditions.',
      '7':'END Nyeri: Temp 19°C, Humidity 76%, Rain 10mm expected. Watch for fungal disease.',
    },
    luo: {
      '3':'END Kisumu: Liet 28°C, Pii e kor 82%, Koth 12mm obet. Richo mar tuo: MATEK. Siemo yath mar ukungu SANI.',
    },
  },

  market: {
    sw: {
      '1':'END Bei ya Mahindi leo:\nNairobi: KES 52/kg 📈\nKisumu: KES 48/kg\nNakuru: KES 50/kg\nMombasa: KES 55/kg 🏆\n\nHali: Bei inapanda (+8%). Wakati mzuri wa kuuza! Soko bora: Mombasa.',
      '2':'END Bei ya Nyanya leo:\nNairobi: KES 85/kg 🏆\nKisumu: KES 80/kg\nNakuru: KES 75/kg\n\nHali: Bei inashuka (-5%). Uza haraka ikiwa una nyanya tayari.',
      '3':'END Bei ya Sukumawiki leo:\nNairobi: KES 30/kg\nKisumu: KES 28/kg\nMombasa: KES 35/kg 🏆\n\nHali: Bei thabiti. Soko bora: Mombasa.',
      '4':'END Bei ya Maharagwe leo:\nNairobi: KES 90/kg\nKisumu: KES 85/kg\nMombasa: KES 95/kg 🏆 📈\n\nHali: Bei inapanda sana (+12%). Wakati BORA wa kuuza!',
      '5':'END Bei ya Viazi leo:\nNairobi: KES 52/kg\nKisumu: KES 50/kg\nMombasa: KES 58/kg 🏆\n\nHali: Bei thabiti. Soko bora: Mombasa.',
      '6':'END Bei ya Kahawa leo:\nNairobi: KES 320/kg 🏆\nNakuru: KES 300/kg\n\nHali: Bei nzuri. Wakati mzuri wa kuuza Arabica.',
      '7':'END Bei ya Vitunguu leo:\nNairobi: KES 72/kg\nKisumu: KES 68/kg\nMombasa: KES 78/kg 🏆\n\nHali: Bei thabiti.',
    },
    en: {
      '1':'END Today\'s Maize prices:\nNairobi: KES 52/kg 📈\nKisumu: KES 48/kg\nNakuru: KES 50/kg\nMombasa: KES 55/kg 🏆\n\nTrend: Rising (+8%). Good time to sell! Best market: Mombasa.',
      '2':'END Today\'s Tomato prices:\nNairobi: KES 85/kg 🏆\nKisumu: KES 80/kg\nNakuru: KES 75/kg\n\nTrend: Falling (-5%). Sell quickly if you have tomatoes ready.',
      '3':'END Today\'s Kale prices:\nNairobi: KES 30/kg\nKisumu: KES 28/kg\nMombasa: KES 35/kg 🏆\n\nTrend: Stable. Best market: Mombasa.',
      '4':'END Today\'s Beans prices:\nNairobi: KES 90/kg\nKisumu: KES 85/kg\nMombasa: KES 95/kg 🏆 📈\n\nTrend: RISING strongly (+12%). BEST time to sell!',
      '5':'END Today\'s Potato prices:\nNairobi: KES 52/kg\nKisumu: KES 50/kg\nMombasa: KES 58/kg 🏆\n\nTrend: Stable. Best market: Mombasa.',
      '6':'END Today\'s Coffee prices:\nNairobi: KES 320/kg 🏆\nNakuru: KES 300/kg\n\nGood prices. Good time to sell Arabica.',
      '7':'END Today\'s Onion prices:\nNairobi: KES 72/kg\nKisumu: KES 68/kg\nMombasa: KES 78/kg 🏆\n\nTrend: Stable.',
    },
    luo: {
      '1':'END Nenruok mar Bando kawuono:\nNairobi: KES 52/kg\nKisumu: KES 48/kg\nMombasa: KES 55/kg 🏆\n\nKoro: Nenruok dok malo (+8%). Kar mana chiro: Mombasa.',
    },
  },

  irrigation: {
    sw: 'END Ushauri wa Umwagiliaji:\n\nKulingana na hali ya hewa na sensor za udongo:\n• Unyevu bora wa udongo: 60–75%\n• Wakati bora wa kumwagilia: Saa 12 asubuhi\n• Kiasi kinachopendekezwa: Lita 2,400 kwa ekari moja\n• Usinyunyize maji juu ya majani — tumia drip au mfumo wa chini\n• Weka matandazo (mulch) kupunguza uvukizi\n\nMwagilia kesho asubuhi saa 12 kwa lita 2,400. Angalia unyevu tena baada ya saa 12.',
    en: 'END Irrigation Advice:\n\nBased on current conditions:\n• Optimal soil moisture: 60–75%\n• Best irrigation time: 6:00 AM\n• Recommended amount: 2,400 liters per acre\n• Do NOT spray water on leaves — use drip or furrow irrigation\n• Use mulch to reduce evaporation\n\nIrrigate tomorrow morning at 6 AM with 2,400 liters. Check moisture again after 12 hours.',
    luo: 'END Tiyruok gi Pii:\n\nKuom thuond koro:\n• Pii maber e lowo: 60–75%\n• Saa maber: 6:00 okinyi\n• Kwonje: lita 2,400 e eka achiel\n\nMol pi kiny okinyi gi lita 2,400.',
  },

  help: {
    sw: 'END Msaada wa AgriMind:\n\nMenyu kuu:\n1 - Magonjwa ya mazao\n2 - Hali ya hewa\n3 - Bei za soko\n4 - Umwagiliaji\n\nKwa msaada zaidi:\n📱 Tuma SMS: MSAADA kwenye 0700246000\n🌐 Tembelea: agrimind.ai\n📞 Piga: 0800726000 (bure)\n\nHuduma hii ni BURE kabisa.\nAsante kwa kutumia AgriMind. 🌿',
    en: 'END AgriMind Help:\n\nMain menu:\n1 - Crop disease check\n2 - Weather forecast\n3 - Market prices\n4 - Irrigation advice\n\nFor more help:\n📱 SMS: HELP to 0700246000\n🌐 Visit: agrimind.ai\n📞 Call: 0800726000 (free)\n\nThis service is completely FREE.\nThank you for using AgriMind. 🌿',
    luo: 'END Kony mar AgriMind:\n\nMenu maduong:\n1 - Tuo mag cham\n2 - Thuond polo\n3 - Nenruok mar chiro\n4 - Tiyruok gi pii\n\nKony momos:\n📱 Wach: KONY e 0700246000\n🌐 agrimind.ai\n\nTiend ni ok ni mbeca. Erokamano. 🌿',
  },
};

// ── SESSION MANAGEMENT ────────────────────────────────────
const getSession = async (sessionId, phone) => {
  const cached = await get(`ussd:${sessionId}`);
  return cached || { step:'main', lang:'sw', phone, path:[] };
};

const saveSession = async (sessionId, session) => {
  await set(`ussd:${sessionId}`, session, 1800);
};

const getLang = (session) => session.lang || 'sw';
const getMenu = (key, lang) => MENUS[key]?.[lang] || MENUS[key]?.['sw'] || MENUS[key]?.['en'] || '';

// ── MAIN USSD HANDLER ─────────────────────────────────────
const handleUSSD = async (sessionId, serviceCode, phoneNumber, text) => {
  const phone    = phoneNumber?.replace('+','') || '';
  const session  = await getSession(sessionId, phone);
  const lang     = getLang(session);
  const inputs   = text ? text.split('*') : [];
  const lastInput = inputs[inputs.length - 1] || '';

  logger.info(`USSD: session=${sessionId} phone=${phone} text="${text}" lang=${lang}`);

  let response = '';

  // ── First call (no text) ───────────────────────────────
  if (!text || text === '') {
    session.step = 'main';
    session.path = [];
    await saveSession(sessionId, session);
    return getMenu('main', lang);
  }

  // ── Navigate by full input path ───────────────────────
  const depth = inputs.length;

  // Level 1 — main menu choice
  if (depth === 1) {
    const choice = inputs[0];
    switch (choice) {
      case '1':
        session.step = 'disease_crop';
        await saveSession(sessionId, session);
        return getMenu('crop_select', lang);
      case '2':
        session.step = 'weather_town';
        await saveSession(sessionId, session);
        return getMenu('weather_towns', lang);
      case '3':
        session.step = 'market_crop';
        await saveSession(sessionId, session);
        return getMenu('market_crops', lang);
      case '4':
        return RESPONSES.irrigation[lang] || RESPONSES.irrigation.sw;
      case '5':
        return RESPONSES.help[lang] || RESPONSES.help.sw;
      case '6':
        session.step = 'language';
        await saveSession(sessionId, session);
        return getMenu('language_select', lang);
      case '0':
        return getMenu('main', lang);
      default:
        return getMenu('main', lang);
    }
  }

  // Level 2
  if (depth === 2) {
    const top    = inputs[0];
    const second = inputs[1];

    // Disease: main → crop select → symptom select
    if (top === '1') {
      if (second === '0') return getMenu('main', lang);
      session.step       = 'disease_symptom';
      session.crop_choice = second;
      await saveSession(sessionId, session);
      return getMenu('symptom_select', lang);
    }

    // Weather: main → town → result
    if (top === '2') {
      const wr = RESPONSES.weather[lang] || RESPONSES.weather.sw;
      return wr[second] || wr['1'] || `END ${lang === 'sw' ? 'Hakuna taarifa' : 'No data available'}`;
    }

    // Market: main → crop → result
    if (top === '3') {
      const mr = RESPONSES.market[lang] || RESPONSES.market.sw;
      return mr[second] || mr['1'] || `END ${lang === 'sw' ? 'Hakuna taarifa' : 'No data available'}`;
    }

    // Language: main → select
    if (top === '6') {
      const langMap = { '1':'sw', '2':'en', '3':'luo', '4':'kik', '5':'luh' };
      const newLang  = langMap[second] || 'sw';
      session.lang   = newLang;
      await saveSession(sessionId, session);
      const confirmMsg = {
        sw:  'END Lugha imebadilishwa kuwa Kiswahili. Piga tena *384# kuanza.',
        en:  'END Language changed to English. Dial *384# again to start.',
        luo: 'END Dhok olokore ni Dholuo. Yie *384# okinda doki.',
        kik: 'END Rũrĩmĩ nĩ gũtũmio Gĩkũyũ. Yia *384# okinda.',
        luh: 'END Language changed to Luhya. Dial *384# again.',
      };
      return confirmMsg[newLang] || confirmMsg.sw;
    }
  }

  // Level 3 — Disease: main(1) → crop → symptom → result
  if (depth === 3 && inputs[0] === '1') {
    const cropChoice    = inputs[1];
    const symptomChoice = inputs[2];
    if (symptomChoice === '0') {
      return getMenu('crop_select', lang);
    }
    const diseaseResp = RESPONSES.disease[lang] || RESPONSES.disease.sw;
    const cropResp    = diseaseResp[symptomChoice];
    if (cropResp) {
      return cropResp[cropChoice] || cropResp['default'] || `END ${lang === 'sw' ? 'Wasiliana na AgriMind kwa msaada zaidi.' : 'Contact AgriMind for more help.'}`;
    }
    return `END ${lang === 'sw' ? 'Tuma SMS MSAADA kwa maelezo.' : 'SMS HELP for treatment details.'}`;
  }

  // Fallback — return to main
  session.step = 'main';
  await saveSession(sessionId, session);
  return getMenu('main', lang);
};

// ── EXPRESS ROUTER ────────────────────────────────────────
const ussdRouter = express.Router();

ussdRouter.post('/', express.urlencoded({ extended:true }), async (req, res) => {
  const { sessionId, serviceCode, phoneNumber, text } = req.body;
  if (!sessionId || !phoneNumber) {
    return res.status(400).send('END Invalid USSD request');
  }
  try {
    const response = await handleUSSD(sessionId, serviceCode, phoneNumber, text);
    res.set('Content-Type', 'text/plain');
    res.send(response);
    logger.info(`USSD response to ${phoneNumber}: ${response.slice(0, 60)}...`);
  } catch (err) {
    logger.error('USSD handler error:', err.message);
    res.send('END Service temporarily unavailable. Please try again shortly.');
  }
});

ussdRouter.post('/callback', express.urlencoded({ extended:true }), (req, res) => {
  logger.info('USSD callback:', req.body);
  res.json({ success: true });
});

module.exports = { ussdRouter, handleUSSD };