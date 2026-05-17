const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Xác thực JWT token
const protect = async (req, res, next) => {
  try {
    let token = req.session?.token || req.headers.authorization?.split(' ')[1];
    if (!token) return res.redirect('/login');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.redirect('/login');

    req.user = user;
    next();
  } catch (err) {
    req.session.token = null;
    res.redirect('/login');
  }
};

// Chỉ cho admin
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Bạn không có quyền admin' });
  }
  next();
};

// API protect (trả JSON thay vì redirect)
const apiProtect = async (req, res, next) => {
  try {
    let token = req.session?.token || req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'Chưa đăng nhập' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ success: false, message: 'Token không hợp lệ' });

    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Token không hợp lệ' });
  }
};

module.exports = { protect, adminOnly, apiProtect };
