const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Food = require('../models/Food');
const { apiProtect, adminOnly } = require('../middleware/auth');

// GET /api/users/me/favorites — Lấy danh sách yêu thích của user hiện tại
router.get('/me/favorites', apiProtect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('favorites');
    res.json({ success: true, data: user.favorites || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/users/me/favorites/:foodId — Thêm vào yêu thích
router.post('/me/favorites/:foodId', apiProtect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const foodId = req.params.foodId;
    if (!user.favorites.map(f => f.toString()).includes(foodId)) {
      user.favorites.push(foodId);
      await user.save();
    }
    res.json({ success: true, message: 'Đã lưu vào yêu thích' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/users/me/favorites/:foodId — Bỏ khỏi yêu thích
router.delete('/me/favorites/:foodId', apiProtect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { favorites: req.params.foodId }
    });
    res.json({ success: true, message: 'Đã xoá khỏi yêu thích' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/users/me/history — Lịch sử xem
router.get('/me/history', apiProtect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('behavior.viewHistory.foodId', 'name flavor description avgRating totalViews ingredients');
    const history = (user.behavior.viewHistory || [])
      .filter(h => h.foodId) // bỏ null nếu food đã xoá
      .sort((a, b) => new Date(b.lastViewed) - new Date(a.lastViewed))
      .slice(0, 20);
    res.json({ success: true, data: history });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/users/me/preferences - User cập nhật khẩu vị
router.put('/me/preferences', apiProtect, async (req, res) => {
  try {
    const { flavor, allergies } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { 'preferences.flavor': flavor, 'preferences.allergies': allergies },
      { new: true }
    ).select('-password');
    res.json({ success: true, message: 'Đã cập nhật khẩu vị', data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/users - Admin xem tất cả users
router.get('/', apiProtect, adminOnly, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/users/:id - Chi tiết user
router.get('/:id', apiProtect, adminOnly, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password').populate('behavior.viewHistory.foodId', 'name flavor');
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy user' });
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/users/:id - Admin sửa thông tin / đổi role
router.put('/:id', apiProtect, adminOnly, async (req, res) => {
  try {
    const { name, role } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { name, role }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy user' });
    res.json({ success: true, message: 'Cập nhật thành công', data: user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/users/:id - Admin xóa user
router.delete('/:id', apiProtect, adminOnly, async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Không thể tự xóa chính mình' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy user' });
    res.json({ success: true, message: 'Đã xóa user' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
