/**
 * Hridoy LMS - Clean Backend - ONLY SurjoPay + MongoDB via Alada JSON
 * Files: data/mongo.json (MongoDB) + data/surjopay.json (SurjoPay ONLY)
 * No other payment method - User request: SurjoPay thakbe anno kono payment method thakbe na
 * Stack: 100% JS + Node.js
 */

require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const net = require('net');
const path = require('path'); // path মডিউল রিকোয়ার করা নিশ্চিত করুন
const os = require('os');    // os মডিউল যোগ করা হয়েছে /tmp ব্যবহারের জন্য

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Vercel-এর জন্য ডিরেক্টরি পাথ সেটআপ (নিরাপদ উপায়)
const DATA_DIR = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');

// ❌ পুরাতন 'data_uploads' পরিবর্তন করে Vercel-এর রাইটেবল '/tmp' ফোল্ডারে দেওয়া হলো
const UPLOAD_DIR = path.join(os.tmpdir(), 'data_uploads', 'videos');

// try-catch ব্লক যোগ করা হয়েছে যাতে ফোল্ডার তৈরিতে বাধা পেলেও সার্ভার ক্র্যাশ না করে
[DATA_DIR, UPLOAD_DIR, PUBLIC_DIR].forEach(d => { 
    try {
        if (!fs.existsSync(d)) {
            fs.mkdirSync(d, { recursive: true }); 
        }
    } catch (error) {
        console.log(`ফোল্ডার তৈরি করা যায়নি (${d}), তবে সার্ভার সচল থাকবে।`);
    }
});

function loadJSON(name, fallback) {
  const p = path.join(DATA_DIR, name + '.json');
  if (!fs.existsSync(p)) { 
      try {
          fs.writeFileSync(p, JSON.stringify(fallback, null, 2)); 
          return fallback;
      } catch(e) {
          return fallback; 
      }
  }
  try { return JSON.parse(fs.readFileSync(p, 'utf-8')); } catch(e){ return fallback; }
}

function saveJSON(name, data) {
  const p = path.join(DATA_DIR, name + '.json');
  try {
      fs.writeFileSync(p, JSON.stringify(data, null, 2));
  } catch(e) {
      console.log("JSON সেভ করা যায়নি (Vercel Read-Only)");
  }
}


// Defaults
const DEFAULT_COURSES = [
  { id: 'c1', title: 'SEO Masterclass - Complete A-Z', shortDescription: 'Complete A-Z SEO training.', instructor: 'Hridoy Chowdhury', instructorTitle: 'Top Rated Plus SEO Expert', instructorAvatar: 'https://i.pravatar.cc/150?img=11', level: 'Beginner', price: 3500, period: 'one-time', thumbnail: 'https://images.unsplash.com/photo-1432888622747-4eb9a8efeb07?w=800', rating: 5.0, ratingCount: 124, enrolled: 2100, lastUpdated: 'June 2026', certificate: true, published: true },
  { id: 'c2', title: 'AEO-GEO Masterclass 2026', shortDescription: "Bangladesh's first AEO & GEO course.", instructor: 'Hridoy Chowdhury', instructorTitle: 'Top Rated Plus SEO Expert', instructorAvatar: 'https://i.pravatar.cc/150?img=12', level: 'Expert', price: 499, period: 'month', thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800', rating: 5.0, ratingCount: 89, enrolled: 980, lastUpdated: 'June 2026', certificate: true, published: true },
  { id: 'c3', title: 'Freelancing Communication Mastery', shortDescription: 'Master art of winning clients.', instructor: 'Hridoy Chowdhury', level: 'Intermediate', price: 2000, period: 'one-time', thumbnail: 'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=800', rating: 4.95, ratingCount: 67, enrolled: 1500, lastUpdated: 'May 2026', certificate: true, published: true },
  { id: 'c4', title: 'Upwork Domination', shortDescription: 'Zero to Top Rated on Upwork.', instructor: 'Hridoy Chowdhury', level: 'Beginner', price: 3000, period: 'one-time', thumbnail: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800', rating: 5.0, ratingCount: 210, enrolled: 3200, lastUpdated: 'May 2026', certificate: true, published: true },
  { id: 'c5', title: 'Personal Branding', shortDescription: 'Build personal brand.', instructor: 'Shakib Sheikh', level: 'Beginner', price: 1500, period: 'one-time', thumbnail: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800', rating: 4.9, ratingCount: 54, enrolled: 870, lastUpdated: 'April 2026', certificate: true, published: true },
  { id: 'c6', title: 'Elite Club Membership', shortDescription: 'Exclusive membership.', instructor: 'Hridoy Chowdhury', level: 'Expert', price: 999, period: 'month', thumbnail: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=800', rating: 5.0, ratingCount: 42, enrolled: 320, lastUpdated: 'June 2026', certificate: true, published: true }
];
const DEFAULT_BLOGS = [
  { id: 'b1', title: 'What is AEO?', thumbnail: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800', excerpt: 'AEO is changing SEO.', date: '2026-06-10', content: 'AEO next evolution...', published: true },
  { id: 'b2', title: 'Top Rated Plus on Upwork', thumbnail: 'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=800', excerpt: 'My journey $0 to $500k+', date: '2026-05-28', content: 'Started $5 gigs...', published: true },
  { id: 'b3', title: 'Local SEO BD', thumbnail: 'https://images.unsplash.com/photo-1432888622747-4eb9a8efeb07?w=800', excerpt: 'Local SEO checklist.', date: '2026-05-15', content: 'GMB optimization...', published: true }
];
const DEFAULT_VIDEOS = [
  { id: 'v1', courseId: 'c1', title: 'Intro Modern SEO 2026', module: 'Module 01', duration: '12:45', url: 'https://www.youtube.com/watch?v=3nQNiWdeH2Q', order: 1 },
  { id: 'v2', courseId: 'c1', title: 'Keyword Research AI', module: 'Module 01', duration: '22:10', url: 'https://www.youtube.com/watch?v=3nQNiWdeH2Q', order: 2 },
  { id: 'v3', courseId: 'c1', title: 'On-Page SEO Deep', module: 'Module 02', duration: '35:20', url: '', order: 3 },
  { id: 'v4', courseId: 'c1', title: 'Technical Audit', module: 'Module 02', duration: '28:15', url: '', order: 4 },
  { id: 'v5', courseId: 'c2', title: 'What is AEO & GEO?', module: 'June 2026', duration: '18:30', url: 'https://www.youtube.com/watch?v=3nQNiWdeH2Q', order: 1 },
  { id: 'v6', courseId: 'c2', title: 'Optimizing ChatGPT Search', module: 'June 2026', duration: '26:44', url: '', order: 2 },
];
const DEFAULT_QA = [
  { id: 'qa1', courseId: 'c1', question: 'Need previous knowledge?', answer: 'No, start zero.', order: 1 },
  { id: 'qa2', courseId: 'c1', question: 'Certificate?', answer: 'Yes after 100%.', order: 2 },
  { id: 'qa3', courseId: 'c2', question: 'AEO vs SEO?', answer: 'Traditional vs AI answers.', order: 1 },
];

// Load core data
let users = loadJSON('users', []);
let courses = loadJSON('courses', DEFAULT_COURSES);
let blogs = loadJSON('blogs', DEFAULT_BLOGS);
let videos = loadJSON('videos', DEFAULT_VIDEOS);
let qa = loadJSON('qa', DEFAULT_QA);
let orders = loadJSON('orders', []);
let messages = loadJSON('messages', []);
let paymentSessions = loadJSON('payment-sessions', []);

// ALADA JSON FILES AS PER USER REQUEST:
// - surjopay.json for SurjoPay (ONLY payment method)
// - mongo.json for MongoDB (NOT mongodb.json)
let mongoConfig = loadJSON('mongo', {
  _comment: "MongoDB Alada JSON - Ei file edit kore MongoDB connect korba",
  enabled: true,
  uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/hridoy_lms',
  atlas_example: 'mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/hridoy_lms?retryWrites=true&w=majority',
  options: { serverSelectionTimeoutMS: 5000, autoCreate: true },
  fallback_to_json: true
});

let surjopayConfig = loadJSON('surjopay', {
  _comment: "SurjoPay ONLY - Tomar live account thik korar jonno ei file edit koro",
  enabled: true,
  sandboxMode: true,
  username: "mayer_doyashoes",
  password: "maye4b8cudkm3shg",
  prefix: "MDS",
  endpoint: "https://sandbox.shurjopayment.com",
  return_url: "/api/payment/surjopay/success",
  cancel_url: "/api/payment/surjopay/cancel",
  ipn_url: "/api/payment/surjopay/ipn",
  currency: "BDT"
});

// payment-settings.json now ONLY SurjoPay
let paymentSettings = loadJSON('payment-settings', {
  sslcommerz: { enabled: false, storeId: '', storePassword: '', sandboxMode: true },
  surjopay: surjopayConfig,
  manualMode: false,
  currency: 'BDT',
  methods: [{ id: 'surjopay', name: 'SurjoPay', icon: 'bolt', color: '#6b21a8' }]
});

// Merge alada surjopay.json -> paymentSettings
paymentSettings.surjopay = { ...paymentSettings.surjopay, ...surjopayConfig, enabled: surjopayConfig.enabled !== false };
paymentSettings.manualMode = false;
paymentSettings.sslcommerz = { ...(paymentSettings.sslcommerz||{}), enabled: false };
paymentSettings.methods = [{ id: 'surjopay', name: 'SurjoPay', icon: 'bolt', color: '#6b21a8' }];

function getSurjoPayConfig() {
  const cfg = loadJSON('surjopay', {
    _comment: "SurjoPay ONLY - Tomar live account thik korar jonno ei file edit koro",
    enabled: true,
    sandboxMode: true,
    username: "sp_sandbox",
    password: "pyyk97hu&6u6",
    prefix: "SP",
    endpoint: "https://sandbox.shurjopayment.com",
    return_url: "/api/payment/surjopay/success",
    cancel_url: "/api/payment/surjopay/cancel",
    ipn_url: "/api/payment/surjopay/ipn",
    currency: "BDT"
  });
  surjopayConfig = {
    ...cfg,
    enabled: cfg.enabled !== false,
    sandboxMode: cfg.sandboxMode !== false,
    prefix: cfg.prefix || 'SP',
    endpoint: cfg.endpoint || (cfg.sandboxMode ? 'https://sandbox.shurjopayment.com' : 'https://engine.shurjopayment.com')
  };
  paymentSettings.surjopay = { ...paymentSettings.surjopay, ...surjopayConfig, enabled: surjopayConfig.enabled };
  return surjopayConfig;
}

surjopayConfig = getSurjoPayConfig();

console.log('✅ Loaded MongoDB from alada JSON: data/mongo.json ->', mongoConfig.uri);
console.log('✅ Loaded SurjoPay from alada JSON: data/surjopay.json ->', surjopayConfig.username, '@', surjopayConfig.endpoint);

if (users.length === 0) {
  const adminHash = bcrypt.hashSync('admin123', 10);
  users = [
    { id: 'u_admin', firstName: 'Hridoy', lastName: 'Chowdhury', username: 'admin', email: 'admin@hridoy.com', passwordHash: adminHash, role: 'admin', enrolledCourses: [], cart: [], wishlist: [], progress: {}, phone: '+8801700000000', skill: 'SEO Expert', timezone: 'Dhaka', bio: 'Top Rated', socials: {}, createdAt: new Date().toISOString() },
    { id: 'u_demo', firstName: 'Demo', lastName: 'Student', username: 'student', email: 'student@test.com', passwordHash: bcrypt.hashSync('student123', 10), role: 'student', enrolledCourses: [], cart: [], wishlist: [], progress: {}, phone: '', skill: 'Student', timezone: 'Dhaka', bio: '', socials: {}, createdAt: new Date().toISOString() }
  ];
  saveJSON('users', users);
}

// MongoDB
let mongoConnected = false;
let Models = null;

async function connectMongo() {
  const uri = (mongoConfig && mongoConfig.enabled !== false && mongoConfig.uri) ? mongoConfig.uri : (process.env.MONGODB_URI || 'mongodb://localhost:27017/hridoy_lms');
  if (mongoConfig.enabled === false) { console.log('⚠️ MongoDB disabled in mongo.json - using JSON fallback'); return; }
  try {
    console.log(`🔌 Trying MongoDB connect: ${uri}`);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    mongoConnected = true;
    console.log('✅ MongoDB Connected!');
    Models = require('./models');
    const counts = { users: await Models.User.countDocuments(), courses: await Models.Course.countDocuments() };
    console.log('📊 MongoDB counts:', counts);
    if (counts.users === 0 && users.length > 0) {
      console.log('📥 Seeding MongoDB from JSON...');
      await Models.User.insertMany(users);
      await Models.Course.insertMany(courses);
      await Models.Blog.insertMany(blogs);
      await Models.Video.insertMany(videos);
      await Models.QA.insertMany(qa);
      if (orders.length) await Models.Order.insertMany(orders);
      if (messages.length) await Models.Message.insertMany(messages);
      await Models.PaymentSetting.deleteMany({}); await Models.PaymentSetting.create(paymentSettings);
      if (paymentSessions.length) await Models.PaymentSession.insertMany(paymentSessions);
      console.log('✅ Seeded!');
    } else if (mongoConnected) {
      users = (await Models.User.find().lean()).map(u=>{ delete u._id; delete u.__v; return u; });
      courses = (await Models.Course.find().lean()).map(c=>{ delete c._id; delete c.__v; return c; });
      blogs = (await Models.Blog.find().lean()).map(b=>{ delete b._id; delete b.__v; return b; });
      videos = (await Models.Video.find().lean()).map(v=>{ delete v._id; delete v.__v; return v; });
      qa = (await Models.QA.find().lean()).map(q=>{ delete q._id; delete q.__v; return q; });
      orders = (await Models.Order.find().lean()).map(o=>{ delete o._id; delete o.__v; return o; });
      messages = (await Models.Message.find().lean()).map(m=>{ delete m._id; delete m.__v; return m; });
      const ps = await Models.PaymentSetting.findOne().lean(); if(ps){ delete ps._id; delete ps.__v; paymentSettings=ps; }
      paymentSessions = (await Models.PaymentSession.find().lean()).map(p=>{ delete p._id; delete p.__v; return p; });
      console.log('✅ Loaded from MongoDB');
    }
  } catch (e) {
    console.error('⚠️ MongoDB failed, JSON fallback:', e.message);
    mongoConnected = false;
  }
}
connectMongo();

async function findAvailablePort(startPort, host='0.0.0.0') {
  const maxAttempts = 20;
  for (let port = startPort; port < startPort + maxAttempts; port += 1) {
    const isFree = await new Promise(resolve => {
      const tester = net.createServer();
      tester.once('error', () => resolve(false));
      tester.once('listening', () => {
        tester.close(() => resolve(true));
      });
      tester.listen(port, host);
    });
    if (isFree) return port;
  }
  throw new Error(`No available port found in range ${startPort}-${startPort + maxAttempts - 1}`);
}

async function startServer() {
  const requestedPort = PORT;
  const actualPort = await findAvailablePort(requestedPort);
  return new Promise((resolve, reject) => {
    const server = app.listen(actualPort, () => {
      console.log(`✅ LMS Backend - ONLY SurjoPay + MongoDB (mongo.json + surjopay.json) running at http://localhost:${actualPort}`);
      console.log(`   Payment: ONLY SurjoPay (no other method)`);
      console.log(`   MongoDB: ${mongoConfig.uri} - ${mongoConnected?'Connected':'JSON Fallback'}`);
      console.log(`   SurjoPay: ${surjopayConfig.username} @ ${surjopayConfig.endpoint} - Enabled:${surjopayConfig.enabled}`);
      resolve(server);
    });
    server.on('error', err => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`⚠️ Port ${actualPort} busy, retrying...`);
        server.close(() => resolve(startServer()));
      } else {
        reject(err);
      }
    });
  });
}

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(session({ secret: process.env.SESSION_SECRET || 'hridoy-surjopay-mongo-only', resave: false, saveUninitialized: false, cookie: { httpOnly: true, maxAge: 7*24*60*60*1000, sameSite: 'lax' } }));

function requireAuth(req,res,next){ if(!req.session.userId) return res.status(401).json({ ok:false, error:'Unauthorized' }); const user=users.find(u=>u.id===req.session.userId); if(!user){ req.session.destroy(()=>{}); return res.status(401).json({ ok:false, error:'Invalid' }); } req.user=user; next(); }
function requireAdmin(req,res,next){ if(!req.session.userId) return res.status(401).json({ ok:false, error:'Unauthorized' }); const user=users.find(u=>u.id===req.session.userId); if(!user||user.role!=='admin') return res.status(403).json({ ok:false, error:'Admin required' }); req.user=user; next(); }
function safeUser(u){ const {passwordHash, ...rest}=u; return rest; }
function expandCourses(ids){ if(!ids) return []; return ids.map(id=>courses.find(c=>c.id===id)).filter(Boolean); }

// PUBLIC APIS
app.get('/api/courses', (req,res)=>res.json({ ok:true, courses }));
app.get('/api/blogs', (req,res)=>res.json({ ok:true, blogs: blogs.filter(b=>b.published!==false) }));
app.get('/api/blog', (req,res)=>{ const b=blogs.find(x=>x.id===req.query.id); if(!b) return res.status(404).json({ ok:false }); res.json({ ok:true, blog:b }); });
app.get('/api/videos', (req,res)=>{ let list=videos; if(req.query.courseId) list=list.filter(v=>v.courseId===req.query.courseId); list=list.slice().sort((a,b)=>(a.order||0)-(b.order||0)); res.json({ ok:true, videos:list }); });
app.get('/api/video', (req,res)=>{ const video=videos.find(v=>v.id===req.query.id); if(!video) return res.status(404).json({ ok:false }); let enrolled=false; if(req.session.userId){ const u=users.find(x=>x.id===req.session.userId); if(u&&(u.role==='admin'||u.enrolledCourses.includes(video.courseId))) enrolled=true; } res.json({ ok:true, video, enrolled }); });
app.get('/api/video/stream', (req,res)=>{
  const video=videos.find(v=>v.id===req.query.id); if(!video) return res.status(404).send('Not found');
  if(!req.session.userId) return res.status(401).send('Login'); const user=users.find(u=>u.id===req.session.userId); if(!user) return res.status(401).send('No user');
  if(!(user.role==='admin'||user.enrolledCourses.includes(video.courseId))) return res.status(403).send('Locked');
  if(!video.file) return res.status(404).send('No file'); const fp=path.join(UPLOAD_DIR, path.basename(video.file)); if(!fs.existsSync(fp)) return res.status(404).send('Missing');
  const stat=fs.statSync(fp); const fileSize=stat.size; const range=req.headers.range;
  if(range){ const parts=range.replace(/bytes=/,"").split("-"); const start=parseInt(parts[0],10); const end=parts[1]?parseInt(parts[1],10):fileSize-1; const file=fs.createReadStream(fp,{start,end}); res.writeHead(206,{ 'Content-Range':`bytes ${start}-${end}/${fileSize}`, 'Accept-Ranges':'bytes', 'Content-Length':(end-start)+1, 'Content-Type':'video/mp4' }); file.pipe(res); }
  else{ res.writeHead(200,{ 'Content-Length':fileSize, 'Content-Type':'video/mp4' }); fs.createReadStream(fp).pipe(res); }
});
app.get('/api/qa', (req,res)=>{ let list=qa; if(req.query.courseId) list=list.filter(q=>q.courseId===req.query.courseId); list=list.slice().sort((a,b)=>(a.order||0)-(b.order||0)); res.json({ ok:true, qa:list }); });
app.post('/api/contact', async (req,res)=>{ const {firstName,lastName,email,subject,message}=req.body; if(!firstName||!email||!subject||!message) return res.status(400).json({ ok:false }); const msg={ id: Date.now(), firstName, lastName:lastName||'', email, subject, message, read:false, createdAt: new Date().toISOString() }; messages.push(msg); saveJSON('messages', messages); if(mongoConnected) await Models.Message.create(msg); res.json({ ok:true }); });

// AUTH
app.post('/api/register', async (req,res)=>{
  const {firstName,lastName,username,email,password}=req.body; if(!firstName||!username||!email||!password) return res.status(400).json({ ok:false });
  if(users.some(u=>u.username.toLowerCase()===username.toLowerCase())) return res.status(400).json({ ok:false, error:'Username taken' });
  if(users.some(u=>u.email.toLowerCase()===email.toLowerCase())) return res.status(400).json({ ok:false, error:'Email exists' });
  const hash=await bcrypt.hash(password,10);
  const nu={ id:'u_'+Date.now()+'_'+Math.floor(Math.random()*1000), firstName, lastName:lastName||'', username, email, passwordHash:hash, role:'student', enrolledCourses:[], cart:[], wishlist:[], progress:{}, phone:'', skill:'', timezone:'Dhaka', bio:'', socials:{}, createdAt:new Date().toISOString() };
  users.push(nu); saveJSON('users', users); if(mongoConnected) await Models.User.create(nu);
  req.session.userId=nu.id; res.json({ ok:true, user:safeUser(nu), redirect:'/student-portal.html' });
});
app.post('/api/login', async (req,res)=>{
  const loginId=req.body.identifier||req.body.username||req.body.email; const password=req.body.password;
  const user=users.find(u=>u.email.toLowerCase()===loginId.toLowerCase()||u.username.toLowerCase()===loginId.toLowerCase());
  if(!user) return res.status(400).json({ ok:false, error:'Invalid' });
  if(!(await bcrypt.compare(password,user.passwordHash))) return res.status(400).json({ ok:false, error:'Wrong pass' });
  req.session.userId=user.id; res.json({ ok:true, user:safeUser(user), redirect:user.role==='admin'?'/admin.html':'/student-portal.html' });
});
app.get('/api/me', (req,res)=>{ if(!req.session.userId) return res.status(401).json({ ok:false }); const user=users.find(u=>u.id===req.session.userId); if(!user) return res.status(401).json({ ok:false }); res.json({ ok:true, user:safeUser(user), cart:expandCourses(user.cart), wishlist:expandCourses(user.wishlist), enrolled:expandCourses(user.enrolledCourses) }); });
app.post('/api/logout', (req,res)=>{ req.session.destroy(()=>{ res.clearCookie('connect.sid'); res.json({ ok:true }); }); });
app.post('/api/cart', requireAuth, async (req,res)=>{ const {courseId}=req.body; const c=courses.find(x=>x.id===courseId); if(!c) return res.status(404).json({ ok:false }); if((req.user.enrolledCourses||[]).includes(courseId)) return res.json({ ok:true, added:false, reason:'enrolled' }); if((req.user.cart||[]).includes(courseId)) return res.json({ ok:true, added:false, reason:'exists' }); req.user.cart=[...(req.user.cart||[]), courseId]; saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:req.user.id},{cart:req.user.cart}); res.json({ ok:true, added:true }); });
app.post('/api/cart/remove', requireAuth, async (req,res)=>{ req.user.cart=(req.user.cart||[]).filter(id=>id!==req.body.courseId); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:req.user.id},{cart:req.user.cart}); res.json({ ok:true }); });
app.post('/api/wishlist', requireAuth, async (req,res)=>{ let added=false; if((req.user.wishlist||[]).includes(req.body.courseId)) req.user.wishlist=req.user.wishlist.filter(id=>id!==req.body.courseId); else { req.user.wishlist=[...(req.user.wishlist||[]), req.body.courseId]; added=true; } saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:req.user.id},{wishlist:req.user.wishlist}); res.json({ ok:true, added }); });
app.get('/api/orders', requireAuth, (req,res)=>{ res.json({ ok:true, orders: orders.filter(o=>o.userId===req.user.id).sort((a,b)=>new Date(b.date)-new Date(a.date)) }); });
app.put('/api/profile', requireAuth, async (req,res)=>{ const {firstName,lastName,phone,skill,timezone,bio,socials}=req.body; if(firstName!==undefined) req.user.firstName=firstName; if(lastName!==undefined) req.user.lastName=lastName; if(phone!==undefined) req.user.phone=phone; if(skill!==undefined) req.user.skill=skill; if(timezone!==undefined) req.user.timezone=timezone; if(bio!==undefined) req.user.bio=bio; if(socials!==undefined) req.user.socials=socials; saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:req.user.id}, req.user); res.json({ ok:true, user:safeUser(req.user) }); });
app.post('/api/change-password', requireAuth, async (req,res)=>{ const cur=req.body.current||req.body.currentPassword; if(!cur||!req.body.newPassword) return res.status(400).json({ ok:false }); if(!(await bcrypt.compare(cur,req.user.passwordHash))) return res.status(400).json({ ok:false, error:'Current wrong' }); req.user.passwordHash=await bcrypt.hash(req.body.newPassword,10); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:req.user.id},{passwordHash:req.user.passwordHash}); res.json({ ok:true }); });

// SURJOPAY HELPERS - ONLY METHOD
function getSurjoPayBaseUrl(cfg){
  if(cfg && cfg.endpoint) return cfg.endpoint.replace(/\/$/,'');
  if(cfg && cfg.endpoints){
    return (cfg.sandboxMode ? cfg.endpoints.sandbox : cfg.endpoints.live || cfg.endpoints.sandbox).replace(/\/$/,'');
  }
  return cfg && cfg.sandboxMode ? 'https://sandbox.shurjopayment.com' : 'https://engine.shurjopayment.com';
}
async function surjopayGetToken(cfg){
  const url=getSurjoPayBaseUrl(cfg) + '/api/get_token';
  try{ const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:cfg.username,password:cfg.password})}); const data=await res.json(); if(Array.isArray(data)&&data[0]) return data[0]; return data; }catch(e){ return {error:e.message}; }
}
async function surjopaySecretPay(cfg,token,store_id,payload){
  const url=getSurjoPayBaseUrl(cfg) + '/api/secret-pay';
  try{ const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(payload)}); return await res.json(); }catch(e){ return {error:e.message}; }
}
async function surjopayVerify(cfg,token,order_id){
  const url=getSurjoPayBaseUrl(cfg) + '/api/verification';
  try{ const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({order_id})}); return await res.json(); }catch(e){ return {error:e.message}; }
}

// PAYMENT - ONLY SURJOPAY
app.get('/api/payment/methods', (req,res)=>{
  const cfg = getSurjoPayConfig();
  paymentSettings.surjopay = { ...paymentSettings.surjopay, ...cfg, enabled: cfg.enabled };
  res.json({ ok:true, liveMode: cfg.sandboxMode===false, surjopayLive: cfg.enabled, sslcommerzLive:false, manualMode:false, currency:'BDT', methods:paymentSettings.methods, settings:paymentSettings, mongoConnected, mongoConfig, surjopayConfig: cfg });
});

async function handleSurjoPayInitiate(req,res){
  const cfg = getSurjoPayConfig();
  if(!cfg||!cfg.enabled) return res.status(400).json({ ok:false, error:'SurjoPay disabled in surjopay.json' });
  const user=req.user; const cartIds=user.cart||[]; if(!cartIds.length) return res.status(400).json({ ok:false, error:'Cart empty' });
  const cartCourses=expandCourses(cartIds); const total=cartCourses.reduce((s,c)=>s+(c.price||0),0);
  const order_id=(cfg.prefix||'SP')+'_'+Date.now()+'_'+Math.floor(Math.random()*1000);
  const tokenData=await surjopayGetToken(cfg);
  if(!tokenData||!tokenData.token) return res.status(400).json({ ok:false, error:'SurjoPay token failed: '+(tokenData.message||tokenData.error||'No token'), tokenData });
  const host=req.protocol+'://'+req.get('host');
  const payload={ prefix:cfg.prefix||'SP', token:tokenData.token, return_url:host+'/api/payment/surjopay/success', cancel_url:host+'/api/payment/surjopay/cancel', store_id:tokenData.store_id, amount:total, order_id:order_id, currency:'BDT', customer_name:(user.firstName+' '+user.lastName).trim()||'Customer', customer_address:'Dhaka, Bangladesh', customer_phone:user.phone||'01700000000', customer_city:'Dhaka', customer_post_code:'1212', client_ip:req.ip||'127.0.0.1', customer_email:user.email||'customer@example.com', customer_state:'Dhaka', customer_country:'Bangladesh', shipping_address:'Dhaka, Bangladesh', shipping_city:'Dhaka', shipping_country:'Bangladesh', received_person_name:(user.firstName+' '+user.lastName).trim(), shipping_phone_number:user.phone||'01700000000', value1:cartCourses.map(c=>c.id).join(','), value2:user.id };
  const payRes=await surjopaySecretPay(cfg, tokenData.token, tokenData.store_id, payload);
  if(!payRes||!payRes.checkout_url) return res.status(400).json({ ok:false, error:'SurjoPay checkout URL failed', payRes });
  for(const course of cartCourses){ const o={ id: Date.now()+Math.floor(Math.random()*100000), userId:user.id, courseId:course.id, courseTitle:course.title, amount:course.price, status:'pending', date:new Date().toISOString(), createdAt:new Date().toISOString(), tran_id:order_id, sp_order_id:payRes.sp_order_id||'', payment:{ cardType:'SurjoPay', cardLast4:'', cardName:user.firstName, billingEmail:user.email, billingPhone:user.phone||'' }, gateway:'surjopay' }; orders.push(o); if(mongoConnected) await Models.Order.create(o); }
  saveJSON('orders', orders);
  const sess={ tran_id:order_id, sp_order_id:payRes.sp_order_id, token:tokenData.token, store_id:tokenData.store_id, userId:user.id, amount:total, courseIds:cartIds, courseTitles:cartCourses.map(c=>c.title), status:'initiated', gateway:'surjopay', checkout_url:payRes.checkout_url, createdAt:new Date().toISOString() };
  paymentSessions.push(sess); saveJSON('payment-sessions', paymentSessions); if(mongoConnected) await Models.PaymentSession.create(sess);
  return res.json({ ok:true, redirectUrl:payRes.checkout_url, checkout_url:payRes.checkout_url, mode:'surjopay', tran_id:order_id, sp_order_id:payRes.sp_order_id, amount:total });
}

app.post('/api/payment/initiate', requireAuth, async (req,res)=>handleSurjoPayInitiate(req,res));
app.post('/api/payment/surjopay/initiate', requireAuth, async (req,res)=>handleSurjoPayInitiate(req,res));
app.post('/api/payment/surjopay/test-token', requireAdmin, async (req,res)=>{
  const {username,password,endpoint,sandboxMode}=req.body;
  const cfg={ username:username||'sp_sandbox', password:password||'pyyk97hu&6u6', endpoint:endpoint||'https://sandbox.shurjopayment.com', sandboxMode: sandboxMode!==undefined ? !!sandboxMode : true };
  const data=await surjopayGetToken(cfg);
  if(data&&data.token) res.json({ ok:true, token:data.token, store_id:data.store_id, raw:data });
  else res.status(400).json({ ok:false, error:data.message||data.error||'Failed', raw:data });
});

app.get('/api/payment/surjopay/success', async (req,res)=>{
  const order_id=req.query.order_id||req.query.sp_order_id||req.query.tran_id;
  if(!order_id) return res.redirect('/payment-failed.html?error=No+order_id');
  let sess=paymentSessions.find(s=>s.tran_id===order_id||s.sp_order_id===order_id);
  if(!sess){ const ord=orders.find(o=>o.tran_id===order_id||o.sp_order_id===order_id); if(ord) sess=paymentSessions.find(s=>s.tran_id===ord.tran_id||s.sp_order_id===ord.sp_order_id); }
  if(!sess) return res.redirect('/payment-failed.html?error=Session+not+found');
  if(['cancelled','failed'].includes(sess.status)){
    return res.redirect('/payment-failed.html?error=Payment+was+cancelled+or+failed');
  }
  const cfg = getSurjoPayConfig();
  const isLive = cfg && cfg.sandboxMode===false;
  let verifyData=null;
  let tokenToUse=sess.token;
  if(!tokenToUse && cfg){ const td=await surjopayGetToken(cfg); if(td&&td.token) tokenToUse=td.token; }
  if(cfg && tokenToUse){ verifyData=await surjopayVerify(cfg, tokenToUse, sess.sp_order_id||order_id); }
  let isVerified=false;
  if(verifyData){
    const f = Array.isArray(verifyData) ? verifyData[0] : verifyData;
    if(f){
      const statusText = String(f.transactionStatus||f.status||'').toLowerCase();
      isVerified = f.sp_code==='1000' || f.sp_code===1000 || statusText==='completed';
    }
  }
  if(!isLive && !isVerified && verifyData && !verifyData.error){
    const f = Array.isArray(verifyData) ? verifyData[0] : verifyData;
    if(f){
      const statusText = String(f.transactionStatus||f.status||'').toLowerCase();
      isVerified = f.sp_code==='1000' || f.sp_code===1000 || statusText==='completed';
    }
  }

  if(isVerified){
    const user=users.find(u=>u.id===sess.userId);
    if(user){ sess.courseIds.forEach(cid=>{ if(!user.enrolledCourses.includes(cid)) user.enrolledCourses.push(cid); }); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); }
    for(const o of orders.filter(o=>o.tran_id===sess.tran_id||o.sp_order_id===sess.sp_order_id||o.tran_id===order_id)){ o.status='completed'; o.payment={...o.payment, cardType:'SurjoPay', cardLast4:'Verified'}; o.sp_order_id=sess.sp_order_id||order_id; o.verification=verifyData; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id}, o); }
    sess.status='completed'; sess.completedAt=new Date().toISOString(); sess.verification=verifyData; saveJSON('orders', orders); saveJSON('payment-sessions', paymentSessions); if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id}, sess);
    return res.redirect(`/payment-success.html?txn_id=${sess.tran_id}&sp_order_id=${sess.sp_order_id||''}&amount=${sess.amount}&method=SurjoPay&course=${encodeURIComponent(sess.courseTitles?.[0]||'')}`);
  } else {
    const failUser=users.find(u=>u.id===sess.userId);
    if(failUser){ sess.courseIds.forEach(cid=>{ failUser.enrolledCourses=failUser.enrolledCourses.filter(id=>id!==cid); }); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:failUser.id},{enrolledCourses:failUser.enrolledCourses}); }
    for(const o of orders.filter(o=>o.tran_id===sess.tran_id||o.sp_order_id===sess.sp_order_id||o.tran_id===order_id)){ o.status='failed'; o.sp_order_id=sess.sp_order_id||order_id; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id}, {status:'failed', sp_order_id:o.sp_order_id}); }
    sess.status='failed'; sess.failedAt=new Date().toISOString(); sess.verification=verifyData; saveJSON('orders', orders); saveJSON('payment-sessions', paymentSessions); if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id}, sess);
    return res.redirect('/payment-failed.html?error=Verification+failed');
  }
});

app.get('/api/payment/surjopay/cancel', async (req,res)=>{
  const order_id=req.query.order_id||req.query.tran_id||req.query.sp_order_id;
  if(order_id){
    const sess=paymentSessions.find(s=>s.tran_id===order_id||s.sp_order_id===order_id||s.tran_id===req.query.tran_id);
    if(sess){
      sess.status='cancelled';
      sess.cancelledAt=new Date().toISOString();
      saveJSON('payment-sessions', paymentSessions);
      if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id},{status:'cancelled', cancelledAt:sess.cancelledAt});
      const user=users.find(u=>u.id===sess.userId);
      if(user){
        sess.courseIds.forEach(cid=>{ user.enrolledCourses=user.enrolledCourses.filter(id=>id!==cid); });
        saveJSON('users', users);
        if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses});
      }
      for(const o of orders.filter(o=>o.tran_id===sess.tran_id||o.sp_order_id===sess.sp_order_id||o.tran_id===order_id||o.sp_order_id===order_id)){
        o.status='cancelled';
        if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id},{status:'cancelled'});
      }
      saveJSON('orders', orders);
    }
  }
  res.redirect('/payment-failed.html?cancelled=1');
});

app.post('/api/payment/surjopay/ipn', express.json(), async (req,res)=>{
  console.log('🔔 SurjoPay IPN:', req.body);
  const {order_id, sp_order_id, status, sp_code} = req.body||{};
  const oid=order_id||sp_order_id;
  if(oid){
    let sess=paymentSessions.find(s=>s.tran_id===oid||s.sp_order_id===oid);
    if(sess){
      const user=users.find(u=>u.id===sess.userId);
      const completed = status==='Completed'||status==='completed'||sp_code==='1000'||sp_code===1000;
      const failed = ['Failed','failed','Canceled','canceled','Cancelled','cancelled','Refunded','refunded','Rejected','rejected'].includes(status) || sp_code==='1064' || sp_code===1064;
      if(completed){
        sess.status='completed'; sess.ipnReceived=true; sess.ipnData=req.body;
        if(user){ sess.courseIds.forEach(cid=>{ if(!user.enrolledCourses.includes(cid)) user.enrolledCourses.push(cid); }); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); }
        for(const o of orders.filter(o=>o.tran_id===sess.tran_id||o.sp_order_id===sess.sp_order_id||o.tran_id===oid||o.sp_order_id===oid)){ o.status='completed'; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id},{status:'completed'}); }
      } else if(failed){
        sess.status='failed'; sess.ipnReceived=true; sess.ipnData=req.body;
        if(user){ sess.courseIds.forEach(cid=>{ user.enrolledCourses=user.enrolledCourses.filter(id=>id!==cid); }); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); }
        for(const o of orders.filter(o=>o.tran_id===sess.tran_id||o.sp_order_id===sess.sp_order_id||o.tran_id===oid||o.sp_order_id===oid)){ o.status='failed'; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id},{status:'failed'}); }
      }
      saveJSON('orders', orders); saveJSON('payment-sessions', paymentSessions);
      if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id}, sess);
    }
  }
  res.json({ ok:true });
});

app.get('/api/payment/fake-gateway', (req,res)=>{
  const sess=paymentSessions.find(s=>s.tran_id===req.query.tran_id); if(!sess) return res.status(404).send('Not found');
  res.send(`<html><body style="font-family:sans-serif;padding:40px;text-align:center"><h1>Test Payment ${sess.tran_id}</h1><p>Amount ${sess.amount}৳ - SurjoPay Only</p><a href="/api/payment/surjopay/success?order_id=${sess.tran_id}" style="display:inline-block;background:green;color:white;padding:12px 24px;border-radius:10px;text-decoration:none">Simulate Success</a></body></html>`);
});
app.get('/api/payment/success', async (req,res)=>{
  const tran_id=req.query.tran_id; const sess=paymentSessions.find(s=>s.tran_id===tran_id); if(!sess) return res.redirect('/payment-failed.html');
  const user=users.find(u=>u.id===sess.userId); if(user){ sess.courseIds.forEach(cid=>{ if(!user.enrolledCourses.includes(cid)) user.enrolledCourses.push(cid); }); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); }
  for(const o of orders.filter(o=>o.tran_id===tran_id)){ o.status='completed'; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id}, {status:'completed'}); }
  sess.status='completed'; saveJSON('orders', orders); saveJSON('payment-sessions', paymentSessions); if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id}, sess);
  res.redirect(`/payment-success.html?txn_id=${tran_id}&amount=${sess.amount}&method=SurjoPay`);
});
app.get('/api/payment/fail', async (req,res)=>{
  const tran_id=req.query.tran_id; if(tran_id){ const sess=paymentSessions.find(s=>s.tran_id===tran_id); if(sess){ sess.status='failed'; saveJSON('payment-sessions', paymentSessions); if(mongoConnected) await Models.PaymentSession.findOneAndUpdate({tran_id:sess.tran_id},{status:'failed'}); for(const o of orders.filter(o=>o.tran_id===tran_id)){ o.status='failed'; if(mongoConnected) await Models.Order.findOneAndUpdate({id:o.id},{status:'failed'}); } saveJSON('orders', orders); } }
  res.redirect('/payment-failed.html');
});

// ADMIN
app.get('/api/admin/stats', requireAdmin, (req,res)=>{ res.json({ ok:true, stats:{ students: users.filter(u=>u.role==='student').length, courses: courses.length, orders: orders.length, revenue: orders.filter(o=>o.status==='completed').reduce((s,o)=>s+(o.amount||0),0), unreadMessages: messages.filter(m=>!m.read).length, users: users.length, videos: videos.length, blogs: blogs.length, qa: qa.length, mongoConnected } }); });
app.get('/api/admin/users', requireAdmin, (req,res)=>res.json({ ok:true, users: users.map(u=>safeUser(u)) }));
app.post('/api/admin/users', requireAdmin, async (req,res)=>{
  const {firstName,lastName,username,email,password,role}=req.body; if(!firstName||!username||!email) return res.status(400).json({ ok:false });
  if(users.some(u=>u.username===username)||users.some(u=>u.email===email)) return res.status(400).json({ ok:false, error:'Exists' });
  const nu={ id:'u_'+Date.now(), firstName, lastName:lastName||'', username, email, passwordHash: await bcrypt.hash(password||'123456',10), role:role||'student', enrolledCourses:[], cart:[], wishlist:[], progress:{}, phone:'', skill:'', timezone:'Dhaka', bio:'', socials:{}, createdAt: new Date().toISOString() };
  users.push(nu); saveJSON('users', users); if(mongoConnected) await Models.User.create(nu); res.json({ ok:true, user:safeUser(nu) });
});
app.put('/api/admin/users', requireAdmin, async (req,res)=>{
  const {id,firstName,lastName,username,email,role,password}=req.body; const u=users.find(x=>x.id===id); if(!u) return res.status(404).json({ ok:false });
  if(firstName!==undefined) u.firstName=firstName; if(lastName!==undefined) u.lastName=lastName; if(username!==undefined) u.username=username; if(email!==undefined) u.email=email; if(role!==undefined) u.role=role; if(password) u.passwordHash=await bcrypt.hash(password,10);
  saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:u.id}, u); res.json({ ok:true, user:safeUser(u) });
});
app.delete('/api/admin/users', requireAdmin, async (req,res)=>{ const {id}=req.body; if(id==='u_admin') return res.status(400).json({ ok:false }); const idx=users.findIndex(u=>u.id===id); if(idx===-1) return res.status(404).json({ ok:false }); users.splice(idx,1); saveJSON('users', users); if(mongoConnected) await Models.User.deleteOne({id}); res.json({ ok:true }); });
app.post('/api/admin/enroll', requireAdmin, async (req,res)=>{
  const {userId,courseId,action,progress}=req.body; const user=users.find(u=>u.id===userId); const course=courses.find(c=>c.id===courseId); if(!user||!course) return res.status(404).json({ ok:false });
  if(progress!==undefined){ user.progress=user.progress||{}; user.progress[courseId]=Number(progress); saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{progress:user.progress}); return res.json({ ok:true }); }
  if(action==='enroll'){ if(!user.enrolledCourses.includes(courseId)) user.enrolledCourses.push(courseId); } else if(action==='unenroll'){ user.enrolledCourses=user.enrolledCourses.filter(id=>id!==courseId); if(user.progress&&user.progress[courseId]!==undefined) delete user.progress[courseId]; }
  saveJSON('users', users); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses, progress:user.progress}); res.json({ ok:true });
});
app.get('/api/admin/courses', requireAdmin, (req,res)=>res.json({ ok:true, courses }));
app.post('/api/admin/courses', requireAdmin, async (req,res)=>{
  const {title,shortDescription,instructor,level,price,period,thumbnail}=req.body; if(!title) return res.status(400).json({ ok:false });
  const nc={ id:'c'+Date.now(), title, shortDescription:shortDescription||'', instructor:instructor||'Hridoy Chowdhury', instructorTitle:'Top Rated', level:level||'Beginner', price:Number(price||0), period:period||'one-time', thumbnail:thumbnail||'https://via.placeholder.com/800x450', rating:5, ratingCount:0, enrolled:0, lastUpdated:new Date().toLocaleDateString(), certificate:true, published:true };
  courses.push(nc); saveJSON('courses', courses); if(mongoConnected) await Models.Course.create(nc); res.json({ ok:true, course:nc });
});
app.put('/api/admin/courses', requireAdmin, async (req,res)=>{ const {id,...updates}=req.body; const c=courses.find(x=>x.id===id); if(!c) return res.status(404).json({ ok:false }); Object.assign(c, updates); saveJSON('courses', courses); if(mongoConnected) await Models.Course.findOneAndUpdate({id:c.id}, c, {upsert:true}); res.json({ ok:true, course:c }); });
app.delete('/api/admin/courses', requireAdmin, async (req,res)=>{ const idx=courses.findIndex(c=>c.id===req.body.id); if(idx===-1) return res.status(404).json({ ok:false }); courses.splice(idx,1); saveJSON('courses', courses); if(mongoConnected) await Models.Course.deleteOne({id:req.body.id}); res.json({ ok:true }); });
app.get('/api/admin/orders', requireAdmin, (req,res)=>res.json({ ok:true, orders: orders.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)) }));
app.post('/api/admin/create-order', requireAdmin, async (req,res)=>{
  const {userId,courseId,courseTitle,amount,status}=req.body; if(!userId||!courseId) return res.status(400).json({ ok:false });
  const user=users.find(u=>u.id===userId); const course=courses.find(c=>c.id===courseId); if(!user||!course) return res.status(404).json({ ok:false });
  const order={ id: Date.now()+Math.floor(Math.random()*10000), userId, courseId, courseTitle:courseTitle||course.title, amount:Number(amount||course.price), status:status||'completed', date:new Date().toISOString(), createdAt:new Date().toISOString(), tran_id:'ADMIN_'+Date.now(), payment:{ cardType:'SurjoPay', cardName:user.firstName, billingEmail:user.email }, gateway:'surjopay' };
  orders.push(order); if(order.status==='completed'&&!user.enrolledCourses.includes(courseId)) user.enrolledCourses.push(courseId); saveJSON('orders', orders); saveJSON('users', users); if(mongoConnected){ await Models.Order.create(order); await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); } res.json({ ok:true, order });
});
app.put('/api/admin/orders', requireAdmin, async (req,res)=>{
  const order=orders.find(o=>String(o.id)===String(req.body.id)); if(!order) return res.status(404).json({ ok:false });
  if(req.body.status!==undefined){ order.status=req.body.status; const user=users.find(u=>u.id===order.userId); if(req.body.status==='completed'){ if(user&&!user.enrolledCourses.includes(order.courseId)) user.enrolledCourses.push(order.courseId); if(mongoConnected&&user) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); } else if(['refunded','failed'].includes(req.body.status)){ if(user){ user.enrolledCourses=user.enrolledCourses.filter(cid=>cid!==order.courseId); if(mongoConnected) await Models.User.findOneAndUpdate({id:user.id},{enrolledCourses:user.enrolledCourses}); } } }
  if(req.body.amount!==undefined) order.amount=Number(req.body.amount); saveJSON('orders', orders); if(mongoConnected) await Models.Order.findOneAndUpdate({id:order.id}, order); res.json({ ok:true, order });
});
app.delete('/api/admin/orders', requireAdmin, async (req,res)=>{ const idx=orders.findIndex(o=>String(o.id)===String(req.body.id)); if(idx===-1) return res.status(404).json({ ok:false }); orders.splice(idx,1); saveJSON('orders', orders); if(mongoConnected) await Models.Order.deleteOne({id:req.body.id}); res.json({ ok:true }); });
app.get('/api/admin/messages', requireAdmin, (req,res)=>res.json({ ok:true, messages: messages.slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)) }));
app.put('/api/admin/messages', requireAdmin, async (req,res)=>{ const m=messages.find(x=>String(x.id)===String(req.body.id)); if(!m) return res.status(404).json({ ok:false }); if(req.body.read!==undefined) m.read=!!req.body.read; saveJSON('messages', messages); if(mongoConnected) await Models.Message.findOneAndUpdate({id:m.id}, m); res.json({ ok:true }); });
app.delete('/api/admin/messages', requireAdmin, async (req,res)=>{ const idx=messages.findIndex(m=>String(m.id)===String(req.body.id)); if(idx===-1) return res.status(404).json({ ok:false }); messages.splice(idx,1); saveJSON('messages', messages); if(mongoConnected) await Models.Message.deleteOne({id:req.body.id}); res.json({ ok:true }); });
app.get('/api/admin/videos', requireAdmin, (req,res)=>res.json({ ok:true, videos }));
app.post('/api/admin/videos', requireAdmin, async (req,res)=>{ const {courseId,title,module,duration,url,file,order}=req.body; if(!courseId||!title) return res.status(400).json({ ok:false }); const v={ id:'v'+Date.now(), courseId, title, module:module||'General', duration:duration||'', url:url||'', file:file||'', order:Number(order||0) }; videos.push(v); saveJSON('videos', videos); if(mongoConnected) await Models.Video.create(v); res.json({ ok:true, video:v }); });
app.put('/api/admin/videos', requireAdmin, async (req,res)=>{ const v=videos.find(x=>x.id===req.body.id); if(!v) return res.status(404).json({ ok:false }); Object.assign(v, req.body); saveJSON('videos', videos); if(mongoConnected) await Models.Video.findOneAndUpdate({id:v.id}, v); res.json({ ok:true, video:v }); });
app.delete('/api/admin/videos', requireAdmin, async (req,res)=>{ const idx=videos.findIndex(v=>v.id===req.body.id); if(idx===-1) return res.status(404).json({ ok:false }); const v=videos[idx]; if(v.file){ const fp=path.join(UPLOAD_DIR, path.basename(v.file)); if(fs.existsSync(fp)) fs.unlinkSync(fp); } videos.splice(idx,1); saveJSON('videos', videos); if(mongoConnected) await Models.Video.deleteOne({id:req.body.id}); res.json({ ok:true }); });
const storage=multer.diskStorage({ destination:(req,file,cb)=>cb(null,UPLOAD_DIR), filename:(req,file,cb)=>{ const ext=path.extname(file.originalname)||'.mp4'; cb(null,'vid_'+Date.now()+'_'+Math.floor(Math.random()*10000)+ext); } });
const upload=multer({ storage, limits:{ fileSize:500*1024*1024 } });
app.post('/api/admin/upload', requireAdmin, upload.single('video'), (req,res)=>{ if(!req.file) return res.status(400).json({ ok:false }); res.json({ ok:true, file:req.file.filename }); });
app.get('/api/admin/blogs', requireAdmin, (req,res)=>res.json({ ok:true, blogs }));
app.post('/api/admin/blogs', requireAdmin, async (req,res)=>{ const {title,thumbnail,excerpt,date,content,published}=req.body; if(!title) return res.status(400).json({ ok:false }); const b={ id:'b'+Date.now(), title, thumbnail:thumbnail||'', excerpt:excerpt||'', date:date||new Date().toISOString().slice(0,10), content:content||'', published:published!==undefined?!!published:true }; blogs.push(b); saveJSON('blogs', blogs); if(mongoConnected) await Models.Blog.create(b); res.json({ ok:true, blog:b }); });
app.put('/api/admin/blogs', requireAdmin, async (req,res)=>{ const b=blogs.find(x=>x.id===req.body.id); if(!b) return res.status(404).json({ ok:false }); Object.assign(b, req.body); saveJSON('blogs', blogs); if(mongoConnected) await Models.Blog.findOneAndUpdate({id:b.id}, b); res.json({ ok:true, blog:b }); });
app.delete('/api/admin/blogs', requireAdmin, async (req,res)=>{ const idx=blogs.findIndex(b=>b.id===req.body.id); if(idx===-1) return res.status(404).json({ ok:false }); blogs.splice(idx,1); saveJSON('blogs', blogs); if(mongoConnected) await Models.Blog.deleteOne({id:req.body.id}); res.json({ ok:true }); });
app.get('/api/admin/qa', requireAdmin, (req,res)=>res.json({ ok:true, qa }));
app.post('/api/admin/qa', requireAdmin, async (req,res)=>{ const {courseId,question,answer,order}=req.body; if(!courseId||!question) return res.status(400).json({ ok:false }); const q={ id:'qa'+Date.now(), courseId, question, answer:answer||'', order:Number(order||0)}; qa.push(q); saveJSON('qa', qa); if(mongoConnected) await Models.QA.create(q); res.json({ ok:true, qa:q }); });
app.put('/api/admin/qa', requireAdmin, async (req,res)=>{ const q=qa.find(x=>x.id===req.body.id); if(!q) return res.status(404).json({ ok:false }); Object.assign(q, req.body); saveJSON('qa', qa); if(mongoConnected) await Models.QA.findOneAndUpdate({id:q.id}, q); res.json({ ok:true, qa:q }); });
app.delete('/api/admin/qa', requireAdmin, async (req,res)=>{ const idx=qa.findIndex(x=>x.id===req.body.id); if(idx===-1) return res.status(404).json({ ok:false }); qa.splice(idx,1); saveJSON('qa', qa); if(mongoConnected) await Models.QA.deleteOne({id:req.body.id}); res.json({ ok:true }); });

app.get('/api/admin/payment-settings', requireAdmin, (req,res)=>res.json({ ok:true, settings:paymentSettings }));
app.put('/api/admin/payment-settings', requireAdmin, async (req,res)=>{
  const {surjopay,sslcommerz,manualMode,currency,methods}=req.body;
  if(surjopay){ paymentSettings.surjopay={ username:surjopay.username||'sp_sandbox', password:surjopay.password||'', prefix:surjopay.prefix||'SP', endpoint:surjopay.endpoint||'https://sandbox.shurjopayment.com', sandboxMode:surjopay.sandboxMode!==undefined?!!surjopay.sandboxMode:true, enabled:surjopay.enabled!==false }; saveJSON('surjopay', paymentSettings.surjopay); }
  if(sslcommerz){ paymentSettings.sslcommerz={...paymentSettings.sslcommerz, enabled:!!sslcommerz.enabled}; }
  paymentSettings.manualMode=false;
  paymentSettings.methods=[{ id:'surjopay', name:'SurjoPay', icon:'bolt', color:'#6b21a8' }];
  saveJSON('payment-settings', paymentSettings);
  if(mongoConnected){ await Models.PaymentSetting.deleteMany({}); await Models.PaymentSetting.create(paymentSettings); }
  res.json({ ok:true, settings:paymentSettings });
});

// ALADA JSON APIS
app.get('/api/admin/mongodb-config', requireAdmin, (req,res)=>{ res.json({ ok:true, config:mongoConfig, connected:mongoConnected, uri:mongoConfig.uri, file:'data/mongo.json' }); });
app.put('/api/admin/mongodb-config', requireAdmin, async (req,res)=>{ const {uri,enabled}=req.body; if(uri) mongoConfig.uri=uri; if(enabled!==undefined) mongoConfig.enabled=!!enabled; saveJSON('mongo', mongoConfig); res.json({ ok:true, config:mongoConfig, message:'Saved to mongo.json - Restart needed' }); });
app.get('/api/admin/surjopay-config', requireAdmin, (req,res)=>{ const cfg=getSurjoPayConfig(); res.json({ ok:true, config:cfg, merged:paymentSettings.surjopay, file:'data/surjopay.json' }); });
app.put('/api/admin/surjopay-config', requireAdmin, async (req,res)=>{
  const {username,password,prefix,endpoint,enabled,sandboxMode}=req.body;
  if(username!==undefined) surjopayConfig.username=username; if(password!==undefined) surjopayConfig.password=password; if(prefix!==undefined) surjopayConfig.prefix=prefix; if(endpoint!==undefined) surjopayConfig.endpoint=endpoint; if(enabled!==undefined) surjopayConfig.enabled=!!enabled; if(sandboxMode!==undefined) surjopayConfig.sandboxMode=!!sandboxMode;
  saveJSON('surjopay', surjopayConfig);
  paymentSettings.surjopay={...surjopayConfig}; saveJSON('payment-settings', paymentSettings);
  res.json({ ok:true, config:surjopayConfig });
});

app.get('/api/health', (req,res)=>{ res.json({ ok:true, mongoConnected, db:mongoConnected?'MongoDB':'JSON File', mongoConfig, surjopayConfig, collections:{ users:users.length, courses:courses.length, orders:orders.length }, paymentGateways:{ surjopay:paymentSettings.surjopay?.enabled, sslcommerz:false, manual:false } }); });

app.use(express.static(PUBLIC_DIR));
app.get('*', (req,res)=>{
  if(req.path.startsWith('/api/')) return res.status(404).json({ ok:false, error:'API not found' });
  const decoded=decodeURIComponent(req.path); const maybe=path.join(PUBLIC_DIR, decoded.replace(/^\//,'')); if(fs.existsSync(maybe)&&fs.statSync(maybe).isFile()) return res.sendFile(maybe);
  if(req.path==='/'||!path.extname(req.path)){ const idx=path.join(PUBLIC_DIR,'index.html'); if(fs.existsSync(idx)) return res.sendFile(idx); }
  res.status(404).sendFile(path.join(PUBLIC_DIR,'index.html'));
});

if (require.main === module) {
  startServer().catch(err => {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { app, startServer, findAvailablePort };
