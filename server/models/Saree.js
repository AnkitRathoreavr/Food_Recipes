const mongoose = require('mongoose');

const sareeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: 'This field is required.'
  },
  description: {
    type: String,
    required: 'This field is required.'
  },
  email: {
    type: String,
    required: 'This field is required.'
  },
  highlights: {
    type: Array,
    required: 'This field is required.'
  },
  category: {
    type: String,
    enum: ['Banarasi', 'Kanjivaram', 'Chanderi', 'Cotton', 'Silk', 'Bridal'],
    required: 'This field is required.'
  },
  price: {
    type: Number,
    default: 0
  },
  fabric: {
    type: String,
    default: ''
  },
  featuredCarousel: {
    type: Boolean,
    default: false
  },
  carouselOrder: {
    type: Number,
    default: 0
  },
  assetSource: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    required: 'This field is required.'
  }
});

sareeSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Saree', sareeSchema);
