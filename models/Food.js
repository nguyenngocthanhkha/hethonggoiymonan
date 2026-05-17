const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  ingredients: [{ type: String }],
  flavor: { type: String, enum: ['man', 'chay', 'cay', 'ngot'], required: true },
  category: { type: String, enum: ['mon_chinh', 'mon_phu', 'trang_mieng', 'do_uong'], default: 'mon_chinh' },
  cookingTime: { type: Number, default: 30 }, // phút
  image: { type: String, default: '' },
  tags: [String],
  ratings: [{ userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, score: Number }],
  avgRating: { type: Number, default: 0 },
  totalViews: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

// Tính avgRating tự động
foodSchema.methods.calcAvgRating = function() {
  if (this.ratings.length === 0) return 0;
  const sum = this.ratings.reduce((acc, r) => acc + r.score, 0);
  this.avgRating = Math.round((sum / this.ratings.length) * 10) / 10;
};

module.exports = mongoose.model('Food', foodSchema);
