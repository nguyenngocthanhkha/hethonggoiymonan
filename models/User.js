const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Tên không được để trống'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email không được để trống'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: [true, 'Mật khẩu không được để trống'],
    minlength: 6
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  preferences: {
    flavor: { type: String, enum: ['man', 'chay', 'cay', 'ngot', ''], default: '' },
    allergies: [String]
  },
  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
  behavior: {
    searchHistory: [{ keyword: String, timestamp: { type: Date, default: Date.now } }],
    viewHistory:   [{ foodId: { type: mongoose.Schema.Types.ObjectId, ref: 'Food' }, count: { type: Number, default: 1 }, lastViewed: { type: Date, default: Date.now } }],
    ratings:       [{ foodId: { type: mongoose.Schema.Types.ObjectId, ref: 'Food' }, score: Number, createdAt: { type: Date, default: Date.now } }]
  },
  createdAt: { type: Date, default: Date.now }
});

// Hash password trước khi lưu
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// So sánh password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
