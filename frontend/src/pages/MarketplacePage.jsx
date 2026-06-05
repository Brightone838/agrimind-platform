import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, StatCard, Spinner, EmptyState, Modal } from '../components/ui';
import { marketplaceAPI, ordersAPI, paymentsAPI } from '../api';
import { useAuth } from '../hooks';
import toast from 'react-hot-toast';

const CATEGORIES = [
  { id:'all',        label:'All',        icon:'🌍' },
  { id:'grains',     label:'Grains',     icon:'🌽' },
  { id:'vegetables', label:'Vegetables', icon:'🥦' },
  { id:'fruits',     label:'Fruits',     icon:'🍌' },
  { id:'legumes',    label:'Legumes',    icon:'🫘' },
  { id:'tubers',     label:'Tubers',     icon:'🥔' },
  { id:'cash_crops', label:'Cash Crops', icon:'☕' },
];

const MOCK_PRODUCTS = [
  { id:'1', name:'White Maize — Grade A',    category:'grains',     crop_type:'Maize',        farmer_id:'f1', price_per_unit:48,  currency:'KES', unit:'kg',    quantity_available:5000,  minimum_order:50,  is_organic:true,  images:[], rating:4.9, location:'Nakuru',    farmer:{ first_name:'James',  last_name:'Kimani',  farmerProfile:{ farm_location:'Nakuru, Kenya',    verified_farmer:true,  rating:4.9 } } },
  { id:'2', name:'Roma Tomatoes — Fresh',    category:'vegetables', crop_type:'Tomato',       farmer_id:'f2', price_per_unit:85,  currency:'KES', unit:'kg',    quantity_available:800,   minimum_order:20,  is_organic:false, images:[], rating:4.7, location:'Eldoret',   farmer:{ first_name:'Amara',  last_name:'Asante',  farmerProfile:{ farm_location:'Eldoret, Kenya',   verified_farmer:true,  rating:4.7 } } },
  { id:'3', name:'Fresh Kale Bundles',       category:'vegetables', crop_type:'Kale',         farmer_id:'f3', price_per_unit:30,  currency:'KES', unit:'bunch', quantity_available:500,   minimum_order:50,  is_organic:true,  images:[], rating:4.8, location:'Kisumu',    farmer:{ first_name:'David',  last_name:'Otieno',  farmerProfile:{ farm_location:'Kisumu, Kenya',    verified_farmer:false, rating:4.8 } } },
  { id:'4', name:'Cavendish Bananas',        category:'fruits',     crop_type:'Banana',       farmer_id:'f4', price_per_unit:65,  currency:'KES', unit:'kg',    quantity_available:2000,  minimum_order:30,  is_organic:false, images:[], rating:4.6, location:'Thika',     farmer:{ first_name:'Grace',  last_name:'Wanjiru', farmerProfile:{ farm_location:'Thika, Kenya',     verified_farmer:true,  rating:4.6 } } },
  { id:'5', name:'Irish Potatoes — Premium', category:'tubers',     crop_type:'Potato',       farmer_id:'f5', price_per_unit:52,  currency:'KES', unit:'kg',    quantity_available:10000, minimum_order:100, is_organic:false, images:[], rating:4.5, location:'Nyandarua', farmer:{ first_name:'Samuel', last_name:'Mwangi',  farmerProfile:{ farm_location:'Nyandarua, Kenya', verified_farmer:true,  rating:4.5 } } },
  { id:'6', name:'Red Onions — Dry',         category:'vegetables', crop_type:'Onion',        farmer_id:'f6', price_per_unit:72,  currency:'KES', unit:'kg',    quantity_available:3000,  minimum_order:25,  is_organic:false, images:[], rating:4.4, location:'Mwea',      farmer:{ first_name:'Aisha',  last_name:'Kamau',   farmerProfile:{ farm_location:'Mwea, Kenya',      verified_farmer:false, rating:4.4 } } },
  { id:'7', name:'Arabica Coffee — Washed',  category:'cash_crops', crop_type:'Coffee',       farmer_id:'f7', price_per_unit:320, currency:'KES', unit:'kg',    quantity_available:500,   minimum_order:10,  is_organic:true,  images:[], rating:5.0, location:'Nyeri',     farmer:{ first_name:'Peter',  last_name:'Kariuki', farmerProfile:{ farm_location:'Nyeri, Kenya',     verified_farmer:true,  rating:5.0 } } },
  { id:'8', name:'Black Beans — Dry',        category:'legumes',    crop_type:'Beans',        farmer_id:'f8', price_per_unit:90,  currency:'KES', unit:'kg',    quantity_available:1500,  minimum_order:20,  is_organic:true,  images:[], rating:4.8, location:'Machakos',  farmer:{ first_name:'Lucy',   last_name:'Mutua',   farmerProfile:{ farm_location:'Machakos, Kenya',  verified_farmer:true,  rating:4.8 } } },
  { id:'9', name:'Sweet Potatoes',           category:'tubers',     crop_type:'Sweet Potato', farmer_id:'f9', price_per_unit:35,  currency:'KES', unit:'kg',    quantity_available:4000,  minimum_order:50,  is_organic:false, images:[], rating:4.3, location:'Bungoma',   farmer:{ first_name:'Moses',  last_name:'Wekesa',  farmerProfile:{ farm_location:'Bungoma, Kenya',   verified_farmer:false, rating:4.3 } } },
];

const CROP_EMOJIS = { Maize:'🌽', Tomato:'🍅', Kale:'🥦', Banana:'🍌', Potato:'🥔', Onion:'🧅', Coffee:'☕', Beans:'🫘', 'Sweet Potato':'🍠' };
const CROP_COLORS = {
  Maize:'from-yellow-900/40 to-yellow-800/20', Tomato:'from-red-900/40 to-red-800/20',
  Kale:'from-green-900/40 to-green-800/20',   Banana:'from-yellow-900/40 to-amber-800/20',
  Potato:'from-amber-900/40 to-amber-800/20', Onion:'from-purple-900/40 to-purple-800/20',
  Coffee:'from-amber-900/40 to-amber-900/30', Beans:'from-orange-900/40 to-orange-800/20',
  'Sweet Potato':'from-orange-900/40 to-orange-700/20',
};

const MOCK_ORDERS = [
  { id:'o1', order_number:'ORD-ABC123', status:'confirmed', payment_status:'paid',   total_amount:24000, currency:'KES', quantity:500,  created_at: new Date().toISOString(),                   product:{ name:'White Maize',    crop_type:'Maize',  unit:'kg' }, buyer:{ first_name:'Nairobi', last_name:'Millers'    } },
  { id:'o2', order_number:'ORD-DEF456', status:'delivered', payment_status:'paid',   total_amount:17000, currency:'KES', quantity:200,  created_at: new Date(Date.now()-86400000).toISOString(),  product:{ name:'Roma Tomatoes',  crop_type:'Tomato', unit:'kg' }, buyer:{ first_name:'Fresh',   last_name:'Veggies Ltd' } },
  { id:'o3', order_number:'ORD-GHI789', status:'pending',   payment_status:'unpaid', total_amount:52000, currency:'KES', quantity:1000, created_at: new Date(Date.now()-172800000).toISOString(), product:{ name:'Irish Potatoes', crop_type:'Potato', unit:'kg' }, buyer:{ first_name:'Western', last_name:'Foods'       } },
];

const STATUS_BADGE = {
  pending:'amber', confirmed:'blue', processing:'blue',
  shipped:'purple', delivered:'green', cancelled:'red', refunded:'gray',
};

export default function MarketplacePage() {
  const { user, isFarmer } = useAuth();
  const qc = useQueryClient();

  const [activeTab,  setActiveTab]  = useState('browse');
  const [category,   setCategory]   = useState('all');
  const [search,     setSearch]     = useState('');
  const [sortBy,     setSortBy]     = useState('created_at');
  const [orderModal, setOrderModal] = useState(null);
  const [quantity,   setQuantity]   = useState(1);
  const [payMethod,  setPayMethod]  = useState('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [listModal,  setListModal]  = useState(false);
  const [newProduct, setNewProduct] = useState({
    name:'', category:'vegetables', crop_type:'', price_per_unit:'',
    unit:'kg', quantity_available:'', minimum_order:1, description:'', is_organic:false,
  });

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['products', category, search, sortBy],
    queryFn: async () => {
      try {
        const { data } = await marketplaceAPI.getProducts({
          category: category === 'all' ? undefined : category,
          search: search || undefined,
          sort: sortBy, limit: 20,
        });
        return data.data;
      } catch { return { products: MOCK_PRODUCTS }; }
    },
    staleTime: 1000 * 60,
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => {
      try {
        const { data } = await ordersAPI.getAll({ limit: 20 });
        return data.data;
      } catch { return { orders: MOCK_ORDERS }; }
    },
    enabled: activeTab === 'orders',
  });

  const createOrder = useMutation({
    mutationFn: (data) => ordersAPI.create(data),
    onSuccess: async ({ data }) => {
      toast.success('Order placed successfully!');
      const orderId = data.data.order.id;
      if (payMethod === 'mpesa') {
        try {
          await paymentsAPI.mpesaStkPush({ order_id: orderId, phone_number: mpesaPhone || user?.phone });
          toast.success('📱 M-Pesa STK push sent! Check your phone.', { duration: 6000 });
        } catch { toast.error('Payment initiation failed. Try again.'); }
      }
      setOrderModal(null);
      qc.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: () => toast.error('Failed to place order. Please try again.'),
  });

  const createProduct = useMutation({
    mutationFn: (data) => {
      const fd = new FormData();
      Object.entries(data).forEach(([k, v]) => fd.append(k, v));
      return marketplaceAPI.createProduct(fd);
    },
    onSuccess: () => {
      toast.success('✅ Product listed successfully!');
      setListModal(false);
      setNewProduct({ name:'', category:'vegetables', crop_type:'', price_per_unit:'', unit:'kg', quantity_available:'', minimum_order:1, description:'', is_organic:false });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const handleOrder = () => {
    if (!orderModal) return;
    if (quantity < orderModal.minimum_order) return toast.error(`Minimum order is ${orderModal.minimum_order} ${orderModal.unit}`);
    createOrder.mutate({ product_id: orderModal.id, quantity, delivery_type: 'delivery' });
  };

  const products = productsData?.products || MOCK_PRODUCTS;
  const filtered  = products.filter(p =>
    (category === 'all' || p.category === category) &&
    (!search || p.name.toLowerCase().includes(search.toLowerCase()) ||
     p.crop_type.toLowerCase().includes(search.toLowerCase()))
  );

  const inputCls = 'w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/10';

  return (
    <AppLayout
      title="🛒 AgriMind Marketplace"
      subtitle="Buy and sell fresh produce directly · M-Pesa & Stripe payments · No middlemen"
      actions={
        <div className="flex gap-2">
          {isFarmer && <Button icon="➕" onClick={() => setListModal(true)}>List Product</Button>}
        </div>
      }
    >
      {/* STATS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon="💰" label="My Sales (Month)" value="KES 312K" change="22% growth"   color="green"  />
        <StatCard icon="📦" label="Active Listings"  value="14"       change="3 new"         color="amber"  />
        <StatCard icon="🚚" label="Orders Delivered" value="28"       change="6 this week"   color="blue"   />
        <StatCard icon="⭐" label="Seller Rating"    value="4.9"      change="Top seller"    color="purple" />
      </div>

      {/* TABS */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit mb-6">
        {[['browse','🛍️ Browse'],['orders','📋 My Orders'],['analytics','📊 Analytics']].map(([t, l]) => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === t
                ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}>
            {l}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">

        {/* BROWSE */}
        {activeTab === 'browse' && (
          <motion.div key="browse" initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="flex flex-wrap gap-3 mb-6">
              <div className="flex gap-1.5 flex-wrap">
                {CATEGORIES.map(({ id, label, icon }) => (
                  <button key={id} onClick={() => setCategory(id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all border ${
                      category === id
                        ? 'bg-green-600 text-white border-green-600 shadow-sm'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-green-400 bg-white dark:bg-gray-900'
                    }`}>
                    {icon} {label}
                  </button>
                ))}
              </div>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="🔍 Search products..."
                className="flex-1 min-w-[200px] px-4 py-2 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-green-500" />
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none">
                <option value="created_at">Newest</option>
                <option value="price_asc">Price ↑</option>
                <option value="price_desc">Price ↓</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>

            {productsLoading ? (
              <div className="flex justify-center py-20"><Spinner size="lg" /></div>
            ) : filtered.length === 0 ? (
              <EmptyState icon="🛒" title="No products found" message="Try adjusting your filters or search terms." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filtered.map((product, i) => (
                  <motion.div key={product.id}
                    initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ delay: i * 0.04 }}
                    className="card overflow-hidden group cursor-pointer hover:-translate-y-1">
                    <div className={`h-40 bg-gradient-to-br ${CROP_COLORS[product.crop_type] || 'from-gray-800 to-gray-700'} flex items-center justify-center text-6xl relative`}>
                      {CROP_EMOJIS[product.crop_type] || '🌾'}
                      <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
                        {product.is_organic && <Badge variant="green">Organic</Badge>}
                        {product.farmer?.farmerProfile?.verified_farmer && <Badge variant="blue">✓ Verified</Badge>}
                      </div>
                      <div className="absolute top-2.5 left-2.5">
                        <div className="flex items-center gap-1 bg-black/40 backdrop-blur-sm rounded-full px-2 py-0.5">
                          <span className="text-amber-400 text-xs">⭐</span>
                          <span className="text-white text-xs font-bold">{product.rating || 4.5}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="font-bold text-gray-900 dark:text-white text-sm mb-1 line-clamp-1">{product.name}</div>
                      <div className="text-xs text-gray-500 mb-3">
                        👨‍🌾 {product.farmer?.first_name} {product.farmer?.last_name} · 📍 {product.location || product.farmer?.farmerProfile?.farm_location?.split(',')[0]}
                      </div>
                      <div className="flex items-baseline gap-1 mb-3">
                        <span className="text-xl font-extrabold text-green-600">KES {product.price_per_unit.toLocaleString()}</span>
                        <span className="text-xs text-gray-400">/{product.unit} · Min {product.minimum_order}{product.unit}</span>
                      </div>
                      <div className="text-xs text-gray-500 mb-3">📦 {product.quantity_available.toLocaleString()} {product.unit} available</div>
                      <div className="flex gap-2">
                        <Button size="sm" fullWidth onClick={() => { setOrderModal(product); setQuantity(product.minimum_order); }}>
                          Order
                        </Button>
                        <button className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                          💬
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* MY ORDERS */}
        {activeTab === 'orders' && (
          <motion.div key="orders" initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <Card padding="p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <h3 className="font-bold text-gray-900 dark:text-white">Order History</h3>
                <Badge variant="gray">{(ordersData?.orders || MOCK_ORDERS).length} orders</Badge>
              </div>
              {ordersLoading ? (
                <div className="flex justify-center py-10"><Spinner /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr>
                        <th>Order</th><th>Product</th><th>Buyer/Seller</th>
                        <th>Qty</th><th>Amount</th><th>Status</th><th>Payment</th><th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(ordersData?.orders || MOCK_ORDERS).map((order) => (
                        <tr key={order.id}>
                          <td><span className="font-mono text-xs font-bold text-gray-700 dark:text-gray-300">{order.order_number}</span></td>
                          <td>
                            <div className="font-medium text-sm">{order.product?.name}</div>
                            <div className="text-xs text-gray-500">{order.product?.crop_type}</div>
                          </td>
                          <td><div className="text-sm">{order.buyer?.first_name} {order.buyer?.last_name}</div></td>
                          <td className="text-sm">{order.quantity} {order.product?.unit}</td>
                          <td><span className="font-bold text-green-600">KES {Number(order.total_amount).toLocaleString()}</span></td>
                          <td><Badge variant={STATUS_BADGE[order.status] || 'gray'}>{order.status}</Badge></td>
                          <td><Badge variant={order.payment_status === 'paid' ? 'green' : 'amber'}>{order.payment_status}</Badge></td>
                          <td className="text-xs text-gray-500">{new Date(order.created_at).toLocaleDateString('en-KE')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </motion.div>
        )}

        {/* ANALYTICS */}
        {activeTab === 'analytics' && (
          <motion.div key="analytics" initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">📈 Sales Performance</h3>
                <div className="space-y-4">
                  {[
                    ['Monthly Revenue','KES 312,000','↑ 22%','green'],
                    ['Orders Completed','28','↑ 6 this week','green'],
                    ['Avg Order Value','KES 11,143','→ stable','gray'],
                    ['Return Buyers','68%','↑ 12%','green'],
                  ].map(([l, v, c, col]) => (
                    <div key={l} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                      <span className="text-sm text-gray-600 dark:text-gray-400">{l}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 dark:text-white">{v}</span>
                        <Badge variant={col}>{c}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌾 Top Selling Products</h3>
                <div className="space-y-3">
                  {[
                    ['🌽','White Maize','500 kg sold','KES 24,000',88],
                    ['🍅','Tomatoes',   '200 kg sold','KES 17,000',68],
                    ['🥦','Kale',       '150 bunches','KES 4,500', 45],
                    ['🫘','Beans',      '100 kg sold','KES 9,000', 35],
                  ].map(([ico, name, qty, rev, pct]) => (
                    <div key={name} className="flex items-center gap-3">
                      <span className="text-2xl">{ico}</span>
                      <div className="flex-1">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-gray-900 dark:text-white">{name}</span>
                          <span className="font-bold text-green-600">{rev}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-green-500 rounded-full" style={{ width:`${pct}%` }} />
                          </div>
                          <span className="text-xs text-gray-500">{qty}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* ORDER MODAL */}
      <Modal open={!!orderModal} onClose={() => setOrderModal(null)} title={`Order: ${orderModal?.name}`} size="md">
        {orderModal && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
              <span className="text-4xl">{CROP_EMOJIS[orderModal.crop_type] || '🌾'}</span>
              <div>
                <div className="font-bold text-gray-900 dark:text-white">{orderModal.name}</div>
                <div className="text-sm text-gray-500">👨‍🌾 {orderModal.farmer?.first_name} {orderModal.farmer?.last_name}</div>
                <div className="text-green-600 font-bold">KES {orderModal.price_per_unit}/{orderModal.unit}</div>
              </div>
            </div>
            <div>
              <label className="form-label">Quantity ({orderModal.unit}) — Min: {orderModal.minimum_order}</label>
              <input type="number"
                min={orderModal.minimum_order}
                max={orderModal.quantity_available}
                value={quantity}
                onChange={e => setQuantity(Math.max(orderModal.minimum_order, parseInt(e.target.value) || 0))}
                className={inputCls} />
              <div className="text-xs text-gray-500 mt-1">Available: {orderModal.quantity_available.toLocaleString()} {orderModal.unit}</div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">Unit Price</span>
                <span>KES {orderModal.price_per_unit}/{orderModal.unit}</span>
              </div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">Quantity</span>
                <span>{quantity} {orderModal.unit}</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t border-green-200 dark:border-green-800 pt-2 mt-2">
                <span className="text-gray-900 dark:text-white">Total</span>
                <span className="text-green-600">KES {(orderModal.price_per_unit * quantity).toLocaleString()}</span>
              </div>
            </div>
            <div>
              <label className="form-label">Payment Method</label>
              <div className="grid grid-cols-2 gap-3">
                {[['mpesa','📱 M-Pesa'],['stripe','💳 Card']].map(([m, l]) => (
                  <button key={m} onClick={() => setPayMethod(m)}
                    className={`py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                      payMethod === m
                        ? 'border-green-500 bg-green-500/10 text-green-700 dark:text-green-400'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                    }`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {payMethod === 'mpesa' && (
              <div>
                <label className="form-label">M-Pesa Phone Number</label>
                <input type="tel" placeholder="+254 700 000 000"
                  value={mpesaPhone} onChange={e => setMpesaPhone(e.target.value)} className={inputCls} />
                <div className="text-xs text-gray-500 mt-1">You will receive an STK push to confirm payment.</div>
              </div>
            )}
            <div className="flex gap-3">
              <Button variant="ghost" onClick={() => setOrderModal(null)} fullWidth>Cancel</Button>
              <Button onClick={handleOrder} fullWidth loading={createOrder.isPending} icon="🛒">
                Place Order & Pay
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* LIST PRODUCT MODAL */}
      <Modal open={listModal} onClose={() => setListModal(false)} title="➕ List New Product" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="form-label">Product Name</label>
            <input className={inputCls} placeholder="e.g. White Maize — Grade A"
              value={newProduct.name} onChange={e => setNewProduct(p => ({...p, name:e.target.value}))} />
          </div>
          <div>
            <label className="form-label">Category</label>
            <select className={inputCls} value={newProduct.category} onChange={e => setNewProduct(p => ({...p, category:e.target.value}))}>
              {CATEGORIES.filter(c => c.id !== 'all').map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Crop Type</label>
            <input className={inputCls} placeholder="e.g. Maize"
              value={newProduct.crop_type} onChange={e => setNewProduct(p => ({...p, crop_type:e.target.value}))} />
          </div>
          <div>
            <label className="form-label">Price per Unit (KES)</label>
            <input type="number" className={inputCls} placeholder="e.g. 48"
              value={newProduct.price_per_unit} onChange={e => setNewProduct(p => ({...p, price_per_unit:e.target.value}))} />
          </div>
          <div>
            <label className="form-label">Unit</label>
            <select className={inputCls} value={newProduct.unit} onChange={e => setNewProduct(p => ({...p, unit:e.target.value}))}>
              {['kg','ton','bag','bunch','piece','liter','crate','tray'].map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Quantity Available</label>
            <input type="number" className={inputCls} placeholder="e.g. 5000"
              value={newProduct.quantity_available} onChange={e => setNewProduct(p => ({...p, quantity_available:e.target.value}))} />
          </div>
          <div>
            <label className="form-label">Minimum Order</label>
            <input type="number" className={inputCls} placeholder="e.g. 50"
              value={newProduct.minimum_order} onChange={e => setNewProduct(p => ({...p, minimum_order:e.target.value}))} />
          </div>
          <div className="col-span-2">
            <label className="form-label">Description (optional)</label>
            <textarea className={inputCls} rows={2} placeholder="Describe quality, certifications, harvest date..."
              value={newProduct.description} onChange={e => setNewProduct(p => ({...p, description:e.target.value}))} />
          </div>
          <div className="col-span-2 flex items-center gap-3">
            <input type="checkbox" id="organic" checked={newProduct.is_organic}
              onChange={e => setNewProduct(p => ({...p, is_organic:e.target.checked}))}
              className="w-4 h-4 accent-green-600" />
            <label htmlFor="organic" className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
              This product is organically grown
            </label>
          </div>
          <div className="col-span-2 flex gap-3">
            <Button variant="ghost" onClick={() => setListModal(false)} fullWidth>Cancel</Button>
            <Button onClick={() => createProduct.mutate(newProduct)} fullWidth loading={createProduct.isPending} icon="✅">
              List Product
            </Button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}