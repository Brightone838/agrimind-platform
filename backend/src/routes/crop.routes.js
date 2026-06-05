'use strict';
const router = require('express').Router();

router.get('/', (_req, res) => res.json({ success: true, data: [
  { id:1,  name:'Maize',       scientific:'Zea mays',                icon:'🌽', category:'grain'      },
  { id:2,  name:'Tomato',      scientific:'Solanum lycopersicum',     icon:'🍅', category:'vegetable'  },
  { id:3,  name:'Potato',      scientific:'Solanum tuberosum',        icon:'🥔', category:'tuber'      },
  { id:4,  name:'Cassava',     scientific:'Manihot esculenta',        icon:'🥕', category:'tuber'      },
  { id:5,  name:'Beans',       scientific:'Phaseolus vulgaris',       icon:'🫘', category:'legume'     },
  { id:6,  name:'Kale',        scientific:'Brassica oleracea',        icon:'🥦', category:'vegetable'  },
  { id:7,  name:'Sorghum',     scientific:'Sorghum bicolor',          icon:'🌾', category:'grain'      },
  { id:8,  name:'Coffee',      scientific:'Coffea arabica',           icon:'☕', category:'cash_crop'  },
  { id:9,  name:'Banana',      scientific:'Musa',                     icon:'🍌', category:'fruit'      },
  { id:10, name:'Avocado',     scientific:'Persea americana',         icon:'🥑', category:'fruit'      },
  { id:11, name:'Onion',       scientific:'Allium cepa',              icon:'🧅', category:'vegetable'  },
  { id:12, name:'Sweet Potato',scientific:'Ipomoea batatas',          icon:'🍠', category:'tuber'      },
]}));

module.exports = router;