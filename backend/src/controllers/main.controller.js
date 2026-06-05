'use strict';
const bcrypt = require('bcryptjs');
const axios = require('axios');
const { Op } = require('sequelize');
const { User, FarmerProfile, Disease, Product, Order, Payment, Notification, SoilReading, StorageFacility } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { get, set, del, delPattern } = require('../config/redis');
const { uploadToCloud } = require('../services/upload.service');
const { toUser, toRole, toAll } = require('../config/socket');
const { createNotification } = require('../services/notification.service');
const { sequelize } = require('../config/database');
const logger = require('../utils/logger');

// ── USER ──────────────────────────────────────────────────
exports.getAllUsers = async (req, res) => {
  const { page=1, limit=20, role, search, is_active } = req.query;
  const where = {};
  if (role) where.role = role;
  if (is_active !== undefined) where.is_active = is_active === 'true';
  if (search) where[Op.or] = [{ email:{[Op.iLike]:`%${search}%`} },{ first_name:{[Op.iLike]:`%${search}%`} },{ last_name:{[Op.iLike]:`%${search}%`} }];
  const { count, rows } = await User.findAndCountAll({ where, attributes:{ exclude:['password_hash','refresh_token_hash','verification_token','reset_token'] }, limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit), order:[['created_at','DESC']], include:[{ model:FarmerProfile, as:'farmerProfile', required:false, attributes:['farm_name','farm_size_ha','farm_location','verified_farmer','total_scans'] }] });
  res.json({ success:true, data:{ users:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};

exports.getUser = async (req, res) => {
  const id = req.params.id === 'me' ? req.user.id : req.params.id;
  if (id !== req.user.id && req.user.role !== 'admin') throw new AppError('Access denied', 403);
  const user = await User.findByPk(id, { attributes:{ exclude:['password_hash','refresh_token_hash','verification_token','reset_token'] }, include:[{ model:FarmerProfile, as:'farmerProfile', required:false }] });
  if (!user) throw new AppError('User not found', 404);
  res.json({ success:true, data:{ user } });
};

exports.updateUser = async (req, res) => {
  const id = req.params.id;
  if (id !== req.user.id && req.user.role !== 'admin') throw new AppError('Access denied', 403);
  const allowed = ['first_name','last_name','phone','country','language','avatar_url','notification_prefs'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  if (req.file) { const r = await uploadToCloud(req.file,'avatars'); updates.avatar_url = r.url; }
  await User.update(updates, { where:{ id } });
  await del(`user:${id}`);
  res.json({ success:true, message:'Profile updated' });
};

exports.deleteUser = async (req, res) => {
  if (req.params.id === req.user.id) throw new AppError('Cannot deactivate yourself', 400);
  await User.update({ is_active:false }, { where:{ id:req.params.id } });
  await del(`user:${req.params.id}`);
  res.json({ success:true, message:'User deactivated' });
};

exports.getFarmerProfile = async (req, res) => {
  const p = await FarmerProfile.findOne({ where:{ user_id:req.params.id }, include:[{ model:User, as:'user', attributes:['first_name','last_name','email','phone','avatar_url','country','created_at'] }] });
  if (!p) throw new AppError('Farmer profile not found', 404);
  res.json({ success:true, data:{ profile:p } });
};

exports.updateFarmerProfile = async (req, res) => {
  if (req.params.id !== req.user.id && req.user.role !== 'admin') throw new AppError('Access denied', 403);
  const allowed = ['farm_name','farm_size_ha','farm_location','latitude','longitude','primary_crops','farming_type','soil_type','irrigation_type','mpesa_number','bio','bank_account'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  const [count] = await FarmerProfile.update(updates, { where:{ user_id:req.params.id } });
  if (!count) await FarmerProfile.create({ user_id:req.params.id, ...updates });
  res.json({ success:true, message:'Farmer profile updated' });
};

// ── DISEASES ──────────────────────────────────────────────
exports.getAllDiseases = async (req, res) => {
  const cached = await get('diseases:all');
  if (cached) return res.json({ success:true, data:{ diseases:cached }, cached:true });
  const diseases = await Disease.findAll({ where:{ is_active:true }, order:[['name','ASC']] });
  await set('diseases:all', diseases, 3600);
  res.json({ success:true, data:{ diseases } });
};
exports.getDisease = async (req, res) => {
  const d = await Disease.findByPk(req.params.id);
  if (!d) throw new AppError('Disease not found', 404);
  res.json({ success:true, data:{ disease:d } });
};
exports.createDisease = async (req, res) => {
  const d = await Disease.create(req.body);
  await del('diseases:all');
  res.status(201).json({ success:true, data:{ disease:d } });
};
exports.updateDisease = async (req, res) => {
  await Disease.update(req.body, { where:{ id:req.params.id } });
  await del('diseases:all');
  res.json({ success:true, message:'Disease updated' });
};
exports.deleteDisease = async (req, res) => {
  await Disease.update({ is_active:false }, { where:{ id:req.params.id } });
  await del('diseases:all');
  res.json({ success:true, message:'Disease deactivated' });
};

// ── PRODUCTS ──────────────────────────────────────────────
exports.getProducts = async (req, res) => {
  const { page=1, limit=20, category, crop_type, min_price, max_price, search, sort='created_at', is_organic, farmer_id } = req.query;
  const where = { is_active:true };
  if (category) where.category = category;
  if (crop_type) where.crop_type = { [Op.iLike]:`%${crop_type}%` };
  if (is_organic === 'true') where.is_organic = true;
  if (farmer_id) where.farmer_id = farmer_id;
  if (min_price || max_price) where.price_per_unit = { ...(min_price && { [Op.gte]:parseFloat(min_price) }), ...(max_price && { [Op.lte]:parseFloat(max_price) }) };
  if (search) where[Op.or] = [{ name:{ [Op.iLike]:`%${search}%` } },{ crop_type:{ [Op.iLike]:`%${search}%` } }];
  const sortMap = { created_at:[['created_at','DESC']], price_asc:[['price_per_unit','ASC']], price_desc:[['price_per_unit','DESC']], rating:[['rating','DESC']] };
  const { count, rows } = await Product.findAndCountAll({ where, include:[{ model:User, as:'farmer', attributes:['id','first_name','last_name','avatar_url','country'], include:[{ model:FarmerProfile, as:'farmerProfile', attributes:['farm_location','rating','verified_farmer'] }] }], order:sortMap[sort]||[['created_at','DESC']], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit) });
  res.json({ success:true, data:{ products:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};
exports.getProduct = async (req, res) => {
  const p = await Product.findByPk(req.params.id, { include:[{ model:User, as:'farmer', attributes:['id','first_name','last_name','avatar_url','phone'], include:[{ model:FarmerProfile, as:'farmerProfile' }] }] });
  if (!p) throw new AppError('Product not found', 404);
  p.increment('views_count').catch(()=>{});
  res.json({ success:true, data:{ product:p } });
};
exports.createProduct = async (req, res) => {
  const images = [];
  if (req.files?.length) { for (const f of req.files) { const r = await uploadToCloud(f,'products'); images.push(r.url); } }
  const p = await Product.create({ ...req.body, farmer_id:req.user.id, images });
  res.status(201).json({ success:true, data:{ product:p } });
};
exports.updateProduct = async (req, res) => {
  const p = await Product.findOne({ where:{ id:req.params.id, ...(req.user.role!=='admin'&&{ farmer_id:req.user.id }) } });
  if (!p) throw new AppError('Product not found', 404);
  await p.update(req.body);
  res.json({ success:true, message:'Product updated' });
};
exports.deleteProduct = async (req, res) => {
  await Product.update({ is_active:false }, { where:{ id:req.params.id, farmer_id:req.user.id } });
  res.json({ success:true, message:'Product removed' });
};

// ── ORDERS ────────────────────────────────────────────────
const mkOrderNum = () => `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substr(2,4).toUpperCase()}`;

exports.createOrder = async (req, res) => {
  const { product_id, quantity, delivery_type='delivery', delivery_address, notes } = req.body;
  const product = await Product.findByPk(product_id);
  if (!product?.is_active) throw new AppError('Product not available', 404);
  if (parseFloat(product.quantity_available) < parseFloat(quantity)) throw new AppError(`Insufficient stock. Available: ${product.quantity_available} ${product.unit}`, 400);
  if (parseFloat(quantity) < parseFloat(product.minimum_order)) throw new AppError(`Minimum order is ${product.minimum_order} ${product.unit}`, 400);
  const total = parseFloat((product.price_per_unit * quantity).toFixed(2));
  const fee = parseFloat((total * 0.05).toFixed(2));
  const order = await Order.create({ order_number:mkOrderNum(), buyer_id:req.user.id, farmer_id:product.farmer_id, product_id, quantity, unit_price:product.price_per_unit, total_amount:total, currency:product.currency, delivery_type, delivery_address, notes, platform_fee:fee, farmer_payout:total-fee });
  await product.decrement('quantity_available', { by:parseFloat(quantity) });
  toUser(product.farmer_id, 'new_order', { orderId:order.id, orderNumber:order.order_number, amount:total });
  await createNotification({ userId:product.farmer_id, type:'order_update', title:'🛒 New Order Received', message:`Order ${order.order_number} — ${product.currency} ${total.toLocaleString()}`, data:{ orderId:order.id }, priority:'high' });
  res.status(201).json({ success:true, data:{ order } });
};
exports.getOrders = async (req, res) => {
  const { page=1, limit=20, status } = req.query;
  const where = {};
  if (req.user.role !== 'admin') where[Op.or] = [{ buyer_id:req.user.id },{ farmer_id:req.user.id }];
  if (status) where.status = status;
  const { count, rows } = await Order.findAndCountAll({ where, include:[{ model:Product, as:'product', attributes:['name','images','crop_type','unit'] },{ model:User, as:'buyer', attributes:['first_name','last_name','email','phone'] },{ model:User, as:'farmer', attributes:['first_name','last_name','phone'] }], order:[['created_at','DESC']], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit) });
  res.json({ success:true, data:{ orders:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};
exports.getOrder = async (req, res) => {
  const o = await Order.findByPk(req.params.id, { include:[{ model:Product, as:'product' },{ model:User, as:'buyer', attributes:['first_name','last_name','email','phone'] },{ model:User, as:'farmer', attributes:['first_name','last_name','phone'] },{ model:Payment, as:'payments' }] });
  if (!o) throw new AppError('Order not found', 404);
  if (o.buyer_id!==req.user.id && o.farmer_id!==req.user.id && req.user.role!=='admin') throw new AppError('Access denied', 403);
  res.json({ success:true, data:{ order:o } });
};
exports.updateOrderStatus = async (req, res) => {
  const { status } = req.body;
  const o = await Order.findByPk(req.params.id);
  if (!o) throw new AppError('Order not found', 404);
  if (o.farmer_id!==req.user.id && req.user.role!=='admin') throw new AppError('Access denied', 403);
  await o.update({ status, ...(status==='delivered'&&{ delivered_at:new Date() }) });
  toUser(o.buyer_id, 'order_status', { orderId:o.id, status });
  await createNotification({ userId:o.buyer_id, type:'order_update', title:`Order ${status.charAt(0).toUpperCase()+status.slice(1)}`, message:`Your order ${o.order_number} is now ${status}.`, data:{ orderId:o.id }, priority:'medium' });
  res.json({ success:true, message:`Order ${status}` });
};
exports.cancelOrder = async (req, res) => {
  const o = await Order.findOne({ where:{ id:req.params.id, buyer_id:req.user.id, status:{ [Op.in]:['pending','confirmed'] } } });
  if (!o) throw new AppError('Order cannot be cancelled', 400);
  await o.update({ status:'cancelled' });
  await Product.increment('quantity_available', { by:parseFloat(o.quantity), where:{ id:o.product_id } });
  res.json({ success:true, message:'Order cancelled' });
};

// ── PAYMENTS ──────────────────────────────────────────────
exports.mpesaStkPush = async (req, res) => {
  const { order_id, phone_number } = req.body;
  const order = await Order.findOne({ where:{ id:order_id, buyer_id:req.user.id, payment_status:'unpaid' } });
  if (!order) throw new AppError('Order not found or already paid', 404);
  const phone = phone_number.replace(/^0/,'254').replace(/^\+/,'');
  const env = process.env.MPESA_ENVIRONMENT==='production' ? 'api' : 'sandbox';
  const key = `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`;
  let token;
  try { const r = await axios.get(`https://${env}.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials`, { headers:{ Authorization:`Basic ${Buffer.from(key).toString('base64')}` } }); token = r.data.access_token; }
  catch { throw new AppError('M-Pesa authentication failed', 502); }
  const ts = new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14);
  const pw = Buffer.from(`${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${ts}`).toString('base64');
  let stkResp;
  try { stkResp = await axios.post(`https://${env}.safaricom.co.ke/mpesa/stkpush/v1/processrequest`, { BusinessShortCode:process.env.MPESA_SHORTCODE, Password:pw, Timestamp:ts, TransactionType:'CustomerPayBillOnline', Amount:Math.ceil(order.total_amount), PartyA:phone, PartyB:process.env.MPESA_SHORTCODE, PhoneNumber:phone, CallBackURL:process.env.MPESA_CALLBACK_URL, AccountReference:`AgriMind-${order.order_number}`, TransactionDesc:`Payment for ${order.order_number}` }, { headers:{ Authorization:`Bearer ${token}` } }); }
  catch (e) { throw new AppError('M-Pesa request failed: '+(e.response?.data?.errorMessage||e.message), 502); }
  const payment = await Payment.create({ order_id, user_id:req.user.id, amount:order.total_amount, currency:order.currency, gateway:'mpesa', merchant_request_id:stkResp.data.MerchantRequestID, gateway_response:stkResp.data, status:'pending', phone_number:phone });
  res.json({ success:true, message:'STK push sent. Enter M-Pesa PIN on your phone.', data:{ payment_id:payment.id, checkout_request_id:stkResp.data.CheckoutRequestID } });
};
exports.mpesaCallback = async (req, res) => {
  res.json({ ResultCode:0, ResultDesc:'Success' });
  const cb = req.body?.Body?.stkCallback;
  if (!cb) return;
  const payment = await Payment.findOne({ where:{ merchant_request_id:cb.MerchantRequestID } });
  if (!payment) return;
  if (cb.ResultCode===0) {
    const meta = {};
    cb.CallbackMetadata?.Item?.forEach(i => { meta[i.Name]=i.Value; });
    await payment.update({ status:'completed', gateway_transaction_id:meta.MpesaReceiptNumber, gateway_response:cb, completed_at:new Date() });
    await Order.update({ payment_status:'paid', status:'confirmed' }, { where:{ id:payment.order_id } });
    const order = await Order.findByPk(payment.order_id);
    if (order) {
      toUser(order.buyer_id,'payment_success',{ orderId:order.id, amount:payment.amount });
      toUser(order.farmer_id,'payment_received',{ orderId:order.id, amount:payment.amount });
      await createNotification({ userId:order.buyer_id, type:'payment', title:'✅ Payment Successful', message:`${payment.currency} ${parseFloat(payment.amount).toLocaleString()} for ${order.order_number}`, data:{ orderId:order.id }, priority:'high' });
      await createNotification({ userId:order.farmer_id, type:'payment', title:'💰 Payment Received', message:`${payment.currency} ${parseFloat(payment.amount).toLocaleString()} for order ${order.order_number}`, data:{ orderId:order.id }, priority:'high' });
    }
  } else { await payment.update({ status:'failed', gateway_response:cb }); }
};
exports.stripeCreateIntent = async (req, res) => {
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const order = await Order.findOne({ where:{ id:req.body.order_id, buyer_id:req.user.id, payment_status:'unpaid' } });
  if (!order) throw new AppError('Order not found', 404);
  const intent = await stripe.paymentIntents.create({ amount:Math.round(parseFloat(order.total_amount)*100), currency:order.currency.toLowerCase(), metadata:{ order_id:order.id } });
  const payment = await Payment.create({ order_id:order.id, user_id:req.user.id, amount:order.total_amount, currency:order.currency, gateway:'stripe', gateway_transaction_id:intent.id, status:'pending' });
  res.json({ success:true, data:{ client_secret:intent.client_secret, payment_id:payment.id } });
};
exports.stripeWebhook = async (req, res) => {
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  let event;
  try { event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET); }
  catch (e) { return res.status(400).json({ error:e.message }); }
  if (event.type==='payment_intent.succeeded') {
    const p = await Payment.findOne({ where:{ gateway_transaction_id:event.data.object.id } });
    if (p) { await p.update({ status:'completed', completed_at:new Date() }); await Order.update({ payment_status:'paid', status:'confirmed' },{ where:{ id:p.order_id } }); }
  }
  res.json({ received:true });
};
exports.getPayments = async (req, res) => {
  const where = req.user.role==='admin' ? {} : { user_id:req.user.id };
  const { page=1, limit=20 } = req.query;
  const { count, rows } = await Payment.findAndCountAll({ where, include:[{ model:Order, as:'order', attributes:['order_number','status','total_amount'] }], order:[['created_at','DESC']], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit) });
  res.json({ success:true, data:{ payments:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};

// ── NOTIFICATIONS ─────────────────────────────────────────
exports.getNotifications = async (req, res) => {
  const { page=1, limit=30, unread_only } = req.query;
  const where = { user_id:req.user.id };
  if (unread_only==='true') where.is_read = false;
  const { count, rows } = await Notification.findAndCountAll({ where, order:[['created_at','DESC']], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit) });
  const unread = await Notification.count({ where:{ user_id:req.user.id, is_read:false } });
  res.json({ success:true, data:{ notifications:rows, unread_count:unread, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};
exports.markNotifRead = async (req, res) => { await Notification.update({ is_read:true, read_at:new Date() },{ where:{ id:req.params.id, user_id:req.user.id } }); res.json({ success:true }); };
exports.markAllNotifRead = async (req, res) => { await Notification.update({ is_read:true, read_at:new Date() },{ where:{ user_id:req.user.id, is_read:false } }); res.json({ success:true }); };
exports.deleteNotif = async (req, res) => { await Notification.destroy({ where:{ id:req.params.id, user_id:req.user.id } }); res.json({ success:true }); };

// ── ANALYTICS ─────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  const uid = req.user.id;
  const cached = await get(`analytics:dashboard:${uid}`);
  if (cached) return res.json({ success:true, data:cached, cached:true });
  const [scans, revenue, listings, orders] = await Promise.all([
    sequelize.query('SELECT COUNT(*) c FROM detections WHERE farmer_id=:uid AND deleted_at IS NULL',{ replacements:{uid}, type:sequelize.QueryTypes.SELECT }),
    sequelize.query("SELECT COALESCE(SUM(total_amount),0) t FROM orders WHERE farmer_id=:uid AND payment_status='paid' AND deleted_at IS NULL",{ replacements:{uid}, type:sequelize.QueryTypes.SELECT }),
    sequelize.query('SELECT COUNT(*) c FROM products WHERE farmer_id=:uid AND is_active=true AND deleted_at IS NULL',{ replacements:{uid}, type:sequelize.QueryTypes.SELECT }),
    sequelize.query("SELECT COUNT(*) c FROM orders WHERE farmer_id=:uid AND status NOT IN ('cancelled') AND deleted_at IS NULL",{ replacements:{uid}, type:sequelize.QueryTypes.SELECT }),
  ]);
  const monthly = await sequelize.query(`SELECT DATE_TRUNC('month',created_at) m, SUM(total_amount) rev, COUNT(*) cnt FROM orders WHERE farmer_id=:uid AND payment_status='paid' AND deleted_at IS NULL GROUP BY m ORDER BY m DESC LIMIT 12`,{ replacements:{uid}, type:sequelize.QueryTypes.SELECT });
  const data = { total_scans:parseInt(scans[0]?.c||0), total_revenue:parseFloat(revenue[0]?.t||0), active_listings:parseInt(listings[0]?.c||0), total_orders:parseInt(orders[0]?.c||0), monthly_revenue:monthly };
  await set(`analytics:dashboard:${uid}`, data, 300);
  res.json({ success:true, data });
};
exports.getDiseaseTrends = async (req, res) => {
  const uid = req.user.role==='admin' ? undefined : req.user.id;
  const where = uid ? 'AND det.farmer_id=:uid' : '';
  const trends = await sequelize.query(`SELECT d.name, d.severity, COUNT(det.id) detections, DATE_TRUNC('month',det.created_at) month FROM detections det JOIN diseases d ON det.detected_disease_id=d.id WHERE det.created_at>=NOW()-INTERVAL '6 months' AND det.deleted_at IS NULL ${where} GROUP BY d.name,d.severity,month ORDER BY month DESC,detections DESC LIMIT 30`,{ replacements:uid?{uid}:{}, type:sequelize.QueryTypes.SELECT });
  res.json({ success:true, data:{ trends } });
};
exports.getMarketAnalytics = async (req, res) => {
  const popular = await sequelize.query('SELECT crop_type, COUNT(*) cnt, ROUND(AVG(price_per_unit),2) avg_price FROM products WHERE is_active=true AND deleted_at IS NULL GROUP BY crop_type ORDER BY cnt DESC LIMIT 10',{ type:sequelize.QueryTypes.SELECT });
  res.json({ success:true, data:{ popular_crops:popular } });
};

// ── FARMERS ───────────────────────────────────────────────
exports.getAllFarmers = async (req, res) => {
  const { page=1, limit=20, country } = req.query;
  const where = { role:'farmer' };
  if (country) where.country = country;
  const { count, rows } = await User.findAndCountAll({ where, attributes:{ exclude:['password_hash','refresh_token_hash','verification_token','reset_token'] }, include:[{ model:FarmerProfile, as:'farmerProfile' }], limit:parseInt(limit), offset:(parseInt(page)-1)*parseInt(limit), order:[['created_at','DESC']] });
  res.json({ success:true, data:{ farmers:rows, pagination:{ total:count, page:parseInt(page), pages:Math.ceil(count/parseInt(limit)) } } });
};
exports.getFarmer = async (req, res) => {
  const f = await User.findOne({ where:{ id:req.params.id, role:'farmer' }, attributes:{ exclude:['password_hash','refresh_token_hash','verification_token','reset_token'] }, include:[{ model:FarmerProfile, as:'farmerProfile' }] });
  if (!f) throw new AppError('Farmer not found', 404);
  res.json({ success:true, data:{ farmer:f } });
};

// ── SOIL ──────────────────────────────────────────────────
exports.getSoilReadings = async (req, res) => {
  const where = req.user.role==='admin' ? {} : { farmer_id:req.user.id };
  const r = await SoilReading.findAll({ where, order:[['reading_date','DESC']], limit:20 });
  res.json({ success:true, data:{ readings:r } });
};
exports.addSoilReading = async (req, res) => {
  const { ph, nitrogen, phosphorus, potassium } = req.body;
  const recs = [];
  if (ph && (ph<6.0||ph>7.5)) recs.push({ type:'ph', message:ph<6.0?'Apply agricultural lime to raise pH.':'Apply sulfur to lower pH.' });
  if (nitrogen && nitrogen<50) recs.push({ type:'nitrogen', message:'Low nitrogen. Apply CAN or urea at 50kg/ha.' });
  if (phosphorus && phosphorus<30) recs.push({ type:'phosphorus', message:'Low phosphorus. Apply DAP at planting.' });
  if (potassium && potassium<40) recs.push({ type:'potassium', message:'Low potassium. Apply muriate of potash.' });
  const reading = await SoilReading.create({ ...req.body, farmer_id:req.user.id, ai_recommendations:recs });
  res.status(201).json({ success:true, data:{ reading } });
};

// ── STORAGE ───────────────────────────────────────────────
exports.getStorages = async (req, res) => {
  const where = req.user.role==='admin' ? {} : { farmer_id:req.user.id };
  const facilities = await StorageFacility.findAll({ where, order:[['created_at','DESC']] });
  res.json({ success:true, data:{ facilities } });
};
exports.createStorage = async (req, res) => {
  const f = await StorageFacility.create({ ...req.body, farmer_id:req.user.id });
  res.status(201).json({ success:true, data:{ facility:f } });
};
exports.updateStorage = async (req, res) => {
  await StorageFacility.update(req.body, { where:{ id:req.params.id, farmer_id:req.user.id } });
  if (req.body.temperature>25 || req.body.humidity>70) {
    await createNotification({ userId:req.user.id, type:'system', title:'⚠️ Storage Alert', message:'Storage conditions exceed safe thresholds. Check ventilation.', data:{ facilityId:req.params.id }, priority:'high' });
  }
  res.json({ success:true, message:'Storage updated' });
};

// ── WEATHER ───────────────────────────────────────────────
exports.getWeather = async (req, res) => {
  const { lat, lon, city, country='KE' } = req.query;
  if (!process.env.OPENWEATHER_API_KEY) return res.json({ success:true, message:'Weather API not configured', data:null });
  let latitude=lat, longitude=lon;
  const API = process.env.OPENWEATHER_API_KEY;
  if (!latitude && city) {
    const cached = await get(`geo:${city}:${country}`);
    if (cached) { latitude=cached.lat; longitude=cached.lon; }
    else { const gr = await axios.get(`https://api.openweathermap.org/geo/1.0/direct?q=${city},${country}&limit=1&appid=${API}`); if (!gr.data?.[0]) throw new AppError('Location not found',404); latitude=gr.data[0].lat; longitude=gr.data[0].lon; await set(`geo:${city}:${country}`,{ lat:latitude, lon:longitude },86400); }
  }
  if (!latitude||!longitude) throw new AppError('Provide lat/lon or city name',400);
  const ck = `weather:${parseFloat(latitude).toFixed(2)}:${parseFloat(longitude).toFixed(2)}`;
  const cached = await get(ck);
  if (cached) return res.json({ success:true, data:cached, cached:true });
  const [cur, fore] = await Promise.all([
    axios.get(`https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${API}&units=metric`),
    axios.get(`https://api.openweathermap.org/data/2.5/forecast?lat=${latitude}&lon=${longitude}&appid=${API}&units=metric&cnt=40`),
  ]);
  const c=cur.data, hum=c.main.humidity, temp=c.main.temp;
  const riskScore=(hum>80?3:hum>70?2:hum>60?1:0)+(temp>=15&&temp<=25?2:0)+(c.weather[0]?.description?.includes('rain')?2:0);
  const data={ location:{ city:c.name, country:c.sys.country, lat:parseFloat(latitude), lon:parseFloat(longitude) }, current:{ temp:Math.round(temp), humidity:hum, wind_speed:c.wind.speed, description:c.weather[0]?.description, icon:c.weather[0]?.icon, clouds:c.clouds.all }, disease_risk:{ level:riskScore>=6?'critical':riskScore>=4?'high':riskScore>=2?'medium':'low', score:riskScore }, forecast:fore.data.list.slice(0,8).map(f=>({ time:new Date(f.dt*1000).toISOString(), temp:Math.round(f.main.temp), humidity:f.main.humidity, rain:f.rain?.['3h']||0, description:f.weather[0]?.description })) };
  await set(ck, data, 1800);
  res.json({ success:true, data });
};

// ── ADMIN ─────────────────────────────────────────────────
exports.getPlatformStats = async (req, res) => {
  const cached = await get('admin:stats');
  if (cached) return res.json({ success:true, data:cached, cached:true });
  const [users, farmers, buyers, detections, orders, revenue] = await Promise.all([
    User.count(), User.count({ where:{ role:'farmer' } }), User.count({ where:{ role:'buyer' } }),
    sequelize.query('SELECT COUNT(*) c FROM detections WHERE deleted_at IS NULL',{ type:sequelize.QueryTypes.SELECT }),
    sequelize.query('SELECT COUNT(*) c FROM orders WHERE deleted_at IS NULL',{ type:sequelize.QueryTypes.SELECT }),
    sequelize.query("SELECT COALESCE(SUM(total_amount),0) t FROM orders WHERE payment_status='paid' AND deleted_at IS NULL",{ type:sequelize.QueryTypes.SELECT }),
  ]);
  const data = { total_users:users, farmers, buyers, total_detections:parseInt(detections[0]?.c||0), total_orders:parseInt(orders[0]?.c||0), total_revenue_kes:parseFloat(revenue[0]?.t||0), countries_active:32 };
  await set('admin:stats', data, 300);
  res.json({ success:true, data });
};
exports.toggleUserStatus = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (user.role==='admin') throw new AppError('Cannot modify admin accounts', 403);
  await user.update({ is_active:!user.is_active });
  await del(`user:${user.id}`);
  res.json({ success:true, message:`User ${user.is_active?'activated':'deactivated'}` });
};
exports.sendBroadcast = async (req, res) => {
  const { title, message, target_role } = req.body;
  if (target_role) toRole(target_role,'broadcast',{ title, message, ts:new Date().toISOString() });
  else toAll('broadcast',{ title, message, ts:new Date().toISOString() });
  res.json({ success:true, message:'Broadcast sent' });
};
exports.getAdminReport = async (req, res) => {
  const { period='30' } = req.query;
  const days = parseInt(period);
  const [userGrowth, diseaseTop, revenueStats] = await Promise.all([
    sequelize.query(`SELECT DATE_TRUNC('day',created_at) d, COUNT(*) c FROM users WHERE created_at>=NOW()-INTERVAL '${days} days' AND deleted_at IS NULL GROUP BY d ORDER BY d`,{ type:sequelize.QueryTypes.SELECT }),
    sequelize.query(`SELECT dis.name, COUNT(*) cnt FROM detections det JOIN diseases dis ON det.detected_disease_id=dis.id WHERE det.created_at>=NOW()-INTERVAL '${days} days' GROUP BY dis.name ORDER BY cnt DESC LIMIT 5`,{ type:sequelize.QueryTypes.SELECT }),
    sequelize.query(`SELECT DATE_TRUNC('day',created_at) d, SUM(total_amount) rev FROM orders WHERE created_at>=NOW()-INTERVAL '${days} days' AND payment_status='paid' AND deleted_at IS NULL GROUP BY d ORDER BY d`,{ type:sequelize.QueryTypes.SELECT }),
  ]);
  res.json({ success:true, data:{ period_days:days, user_growth:userGrowth, top_diseases:diseaseTop, revenue:revenueStats } });
};