/**
 * MongoDB Models for Hridoy LMS - JavaScript / Node.js + Mongoose
 * Supports SurjoPay, SSLCommerz, Manual payments
 */
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  id: { type: String, unique: true, required: true },
  firstName: String,
  lastName: String,
  username: { type: String, unique: true },
  email: { type: String, unique: true },
  passwordHash: String,
  role: { type: String, default: 'student' },
  enrolledCourses: [String],
  cart: [String],
  wishlist: [String],
  progress: { type: Object, default: {} },
  phone: String,
  skill: String,
  timezone: String,
  bio: String,
  socials: { type: Object, default: {} },
  createdAt: String
}, { strict: false, collection: 'users' });

const courseSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  title: String,
  shortDescription: String,
  instructor: String,
  instructorTitle: String,
  instructorAvatar: String,
  level: String,
  price: Number,
  period: String,
  thumbnail: String,
  rating: Number,
  ratingCount: Number,
  enrolled: Number,
  lastUpdated: String,
  certificate: Boolean,
  published: Boolean
}, { strict: false, collection: 'courses' });

const blogSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  title: String,
  thumbnail: String,
  excerpt: String,
  date: String,
  content: String,
  published: Boolean
}, { strict: false, collection: 'blogs' });

const videoSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  courseId: String,
  title: String,
  module: String,
  duration: String,
  url: String,
  file: String,
  order: Number
}, { strict: false, collection: 'videos' });

const qaSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  courseId: String,
  question: String,
  answer: String,
  order: Number
}, { strict: false, collection: 'qas' });

const orderSchema = new mongoose.Schema({
  id: { type: Number, unique: true },
  userId: String,
  courseId: String,
  courseTitle: String,
  amount: Number,
  status: String,
  date: String,
  createdAt: String,
  tran_id: String,
  sp_order_id: String,
  payment: Object,
  gateway: String,
  verification: Object
}, { strict: false, collection: 'orders' });

const messageSchema = new mongoose.Schema({
  id: { type: Number, unique: true },
  firstName: String,
  lastName: String,
  email: String,
  subject: String,
  message: String,
  read: Boolean,
  createdAt: String
}, { strict: false, collection: 'messages' });

const paymentSettingSchema = new mongoose.Schema({
  sslcommerz: Object,
  surjopay: Object,
  manualMode: Boolean,
  currency: String,
  methods: Array
}, { strict: false, collection: 'payment_settings' });

const paymentSessionSchema = new mongoose.Schema({
  tran_id: String,
  sp_order_id: String,
  token: String,
  store_id: mongoose.Schema.Types.Mixed,
  userId: String,
  amount: Number,
  courseIds: [String],
  courseTitles: [String],
  status: String,
  gateway: String,
  checkout_url: String,
  verification: Object,
  createdAt: String,
  completedAt: String,
  method: String
}, { strict: false, collection: 'payment_sessions' });

module.exports = {
  User: mongoose.model('User', userSchema),
  Course: mongoose.model('Course', courseSchema),
  Blog: mongoose.model('Blog', blogSchema),
  Video: mongoose.model('Video', videoSchema),
  QA: mongoose.model('QA', qaSchema),
  Order: mongoose.model('Order', orderSchema),
  Message: mongoose.model('Message', messageSchema),
  PaymentSetting: mongoose.model('PaymentSetting', paymentSettingSchema),
  PaymentSession: mongoose.model('PaymentSession', paymentSessionSchema)
};
