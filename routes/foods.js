const express = require('express');
const router = express.Router();
const Food = require('../models/Food');
const User = require('../models/User');
const { apiProtect, adminOnly } = require('../middleware/auth');

// GET /api/foods - Lấy tất cả món ăn (có filter)
router.get('/', async (req, res) => {
  try {
    const { flavor, category, search } = req.query;
    let query = {};
    if (flavor) query.flavor = flavor;
    if (category) query.category = category;
    if (search) query.name = { $regex: search, $options: 'i' };
    const foods = await Food.find(query).sort({ avgRating: -1, totalViews: -1 });
    res.json({ success: true, count: foods.length, data: foods });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/foods/recommend/me - Gợi ý cá nhân hóa (phải đặt TRƯỚC /:id)
router.get('/recommend/me', apiProtect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    let recommended = [];
    if (user.preferences.flavor) {
      const byFlavor = await Food.find({ flavor: user.preferences.flavor }).sort({ avgRating: -1 }).limit(3);
      recommended.push(...byFlavor.map(f => ({ ...f._doc, reason: `Khớp khẩu vị "${user.preferences.flavor}" của bạn` })));
    }
    if (user.behavior.ratings.length > 0) {
      const highRated = user.behavior.ratings.filter(r => r.score >= 4).map(r => r.foodId);
      if (highRated.length > 0) {
        const ratedFoods = await Food.find({ _id: { $in: highRated } });
        const flavors = [...new Set(ratedFoods.map(f => f.flavor))];
        const similar = await Food.find({ flavor: { $in: flavors }, _id: { $nin: highRated } }).limit(3);
        recommended.push(...similar.map(f => ({ ...f._doc, reason: 'Tương tự món bạn từng đánh giá cao' })));
      }
    }
    if (recommended.length < 5) {
      const popular = await Food.find().sort({ totalViews: -1, avgRating: -1 }).limit(5);
      recommended.push(...popular.map(f => ({ ...f._doc, reason: 'Phổ biến trên hệ thống' })));
    }
    const seen = new Set();
    const unique = recommended.filter(f => {
      const id = f._id?.toString();
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }).slice(0, 6);
    res.json({ success: true, data: unique });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/foods/:id - Chi tiết món ăn + ghi lịch sử xem
router.get('/:id', async (req, res) => {
  try {
    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: 'Không tìm thấy món ăn' });
    food.totalViews += 1;
    await food.save();
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        if (user) {
          const existingIdx = user.behavior.viewHistory.findIndex(v => v.foodId?.toString() === food._id.toString());
          if (existingIdx >= 0) {
            user.behavior.viewHistory[existingIdx].count += 1;
            user.behavior.viewHistory[existingIdx].lastViewed = new Date();
          } else {
            if (user.behavior.viewHistory.length >= 20) {
              user.behavior.viewHistory.sort((a, b) => a.lastViewed - b.lastViewed);
              user.behavior.viewHistory.shift();
            }
            user.behavior.viewHistory.push({ foodId: food._id, count: 1, lastViewed: new Date() });
          }
          await user.save();
        }
      } catch (_) {}
    }
    res.json({ success: true, data: food });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/foods/:id/cooking-guide — AI sinh hướng dẫn nấu (Groq)
router.post('/:id/cooking-guide', apiProtect, async (req, res) => {
  try {
    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: 'Không tìm thấy món ăn' });

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey === 'your_groq_api_key_here') {
      return res.status(500).json({ success: false, message: 'Chưa cấu hình GROQ_API_KEY' });
    }

    const prompt = `Bạn là đầu bếp chuyên nghiệp. Hãy viết hướng dẫn nấu món "${food.name}" theo từng bước chi tiết.
Thông tin món ăn:
- Mô tả: ${food.description}
- Nguyên liệu: ${food.ingredients.join(', ')}
- Thời gian nấu: khoảng ${food.cookingTime} phút
- Khẩu vị: ${food.flavor}

Yêu cầu:
- Viết bằng tiếng Việt, dễ hiểu, thực tế
- Chia thành các bước đánh số rõ ràng (Bước 1, Bước 2...)
- Mỗi bước có tiêu đề ngắn và hướng dẫn chi tiết
- Thêm 1-2 mẹo nhỏ cuối bài (bắt đầu bằng "Mẹo:")
- Tổng không quá 400 từ`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(502).json({ success: false, message: 'Lỗi Groq: ' + errText });
    }

    const data = await response.json();
    const guide = data.choices?.[0]?.message?.content || '';
    if (!guide) return res.status(502).json({ success: false, message: 'Groq không trả về kết quả' });

    res.json({ success: true, foodName: food.name, guide });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/foods - Thêm món ăn (admin only)
router.post('/', apiProtect, adminOnly, async (req, res) => {
  try {
    const food = await Food.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, message: 'Thêm món ăn thành công', data: food });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/foods/:id - Sửa món ăn (admin only)
router.put('/:id', apiProtect, adminOnly, async (req, res) => {
  try {
    const food = await Food.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!food) return res.status(404).json({ success: false, message: 'Không tìm thấy món ăn' });
    res.json({ success: true, message: 'Cập nhật thành công', data: food });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/foods/:id - Xóa món ăn (admin only)
router.delete('/:id', apiProtect, adminOnly, async (req, res) => {
  try {
    const food = await Food.findByIdAndDelete(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: 'Không tìm thấy món ăn' });
    res.json({ success: true, message: 'Đã xóa món ăn' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/foods/:id/rate - User đánh giá món ăn
router.post('/:id/rate', apiProtect, async (req, res) => {
  try {
    const { score } = req.body;
    if (!score || score < 1 || score > 5) return res.status(400).json({ success: false, message: 'Điểm từ 1-5' });
    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: 'Không tìm thấy món ăn' });
    const existing = food.ratings.findIndex(r => r.userId.toString() === req.user._id.toString());
    if (existing >= 0) {
      food.ratings[existing].score = score;
    } else {
      food.ratings.push({ userId: req.user._id, score });
    }
    food.calcAvgRating();
    await food.save();
    await User.findByIdAndUpdate(req.user._id, {
      $push: { 'behavior.ratings': { foodId: food._id, score } }
    });
    res.json({ success: true, message: 'Đánh giá thành công', avgRating: food.avgRating });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
