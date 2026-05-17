require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');

const authRoutes = require('./routes/auth');
const foodRoutes = require('./routes/foods');
const userRoutes = require('./routes/users');

const app = express();

// === MIDDLEWARE ===
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 7 * 24 * 60 * 60 * 1000 } // 7 ngày
}));
app.use(express.static(path.join(__dirname, 'public')));

// === KẾT NỐI MONGODB ===
mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('✅ MongoDB đã kết nối:', process.env.MONGODB_URI);
    await seedData(); // Tạo dữ liệu mẫu nếu DB trống
  })
  .catch(err => console.error('❌ MongoDB lỗi:', err));

// === ROUTES ===
app.use('/api/auth', authRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/users', userRoutes);

// Serve pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/dashboard.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));

// === SEED DATA: tạo admin + món ăn mẫu ===
async function seedData() {
  const User = require('./models/User');
  const Food = require('./models/Food');

  // Tạo admin mặc định nếu chưa có
  const adminExists = await User.findOne({ email: 'admin@food.com' });
  if (!adminExists) {
    await User.create({
      name: 'Admin Hệ Thống',
      email: 'admin@food.com',
      password: 'admin123',
      role: 'admin'
    });
    console.log('👤 Đã tạo tài khoản admin: admin@food.com / admin123');
  }

  // Tạo món ăn mẫu nếu chưa có
  const foodCount = await Food.countDocuments();
  if (foodCount === 0) {
    const sampleFoods = [
      { name: 'Phở bò tái nạm', description: 'Phở bò truyền thống với nước dùng đậm đà', ingredients: ['thịt bò', 'bánh phở', 'hành tây', 'gừng', 'quế', 'hồi'], flavor: 'man', category: 'mon_chinh', cookingTime: 120, avgRating: 4.8 },
      { name: 'Cơm tấm sườn bì', description: 'Cơm tấm miền Nam thơm ngon', ingredients: ['cơm tấm', 'sườn nướng', 'bì heo', 'chả', 'đồ chua'], flavor: 'man', category: 'mon_chinh', cookingTime: 45, avgRating: 4.6 },
      { name: 'Bún bò Huế', description: 'Bún bò cay cay đặc trưng xứ Huế', ingredients: ['bún', 'thịt bò', 'mắm ruốc', 'sả', 'ớt', 'hả chả'], flavor: 'cay', category: 'mon_chinh', cookingTime: 90, avgRating: 4.5 },
      { name: 'Bún riêu cua', description: 'Bún riêu cua đồng thơm ngon', ingredients: ['bún', 'cua đồng', 'cà chua', 'đậu hũ', 'mắm tôm'], flavor: 'man', category: 'mon_chinh', cookingTime: 60, avgRating: 4.4 },
      { name: 'Rau muống xào tỏi', description: 'Rau muống xào giòn ngon, chay', ingredients: ['rau muống', 'tỏi', 'dầu ăn', 'muối'], flavor: 'chay', category: 'mon_phu', cookingTime: 10, avgRating: 4.2 },
      { name: 'Đậu hũ sốt cà chua', description: 'Đậu hũ chiên sốt cà chua ngọt cay', ingredients: ['đậu hũ', 'cà chua', 'hành lá', 'tỏi', 'nước tương'], flavor: 'chay', category: 'mon_chinh', cookingTime: 20, avgRating: 4.3 },
      { name: 'Chè đậu xanh', description: 'Chè đậu xanh thanh mát đường phèn', ingredients: ['đậu xanh', 'đường phèn', 'lá dứa', 'nước cốt dừa'], flavor: 'ngot', category: 'trang_mieng', cookingTime: 30, avgRating: 4.5 },
      { name: 'Bánh mì thịt nướng', description: 'Bánh mì Sài Gòn thịt nướng thơm lừng', ingredients: ['bánh mì', 'thịt heo nướng', 'dưa leo', 'đồ chua', 'nước tương', 'hành ngò'], flavor: 'man', category: 'mon_chinh', cookingTime: 15, avgRating: 4.7 },
      { name: 'Lẩu Thái chua cay', description: 'Lẩu Thái hải sản chua cay đặc trưng', ingredients: ['tôm', 'mực', 'sả', 'ớt', 'nấm', 'cà chua', 'me'], flavor: 'cay', category: 'mon_chinh', cookingTime: 40, avgRating: 4.6 },
      { name: 'Sinh tố bơ', description: 'Sinh tố bơ béo ngậy bổ dưỡng', ingredients: ['quả bơ', 'sữa đặc', 'đá xay', 'sữa tươi'], flavor: 'ngot', category: 'do_uong', cookingTime: 5, avgRating: 4.8 },
    ];
    await Food.insertMany(sampleFoods);
    console.log('🍜 Đã tạo', sampleFoods.length, 'món ăn mẫu');
  }
}

// === KHỞI ĐỘNG SERVER ===
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server đang chạy tại: http://localhost:${PORT}`);
  console.log('📄 Trang đăng nhập: http://localhost:' + PORT);
  console.log('🔑 Admin mặc định: admin@food.com / admin123\n');
});
