const mongoose = require('mongoose');

// AuctionConfig Schema - Stores British Auction mechanism configurations
const auctionConfigSchema = new mongoose.Schema({
  rfq_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Trigger Configuration
  trigger_window: {
    type: Number,
    required: true,
    min: 1,
    help: 'X minutes before closing to trigger extension'
  },
  extension_duration: {
    type: Number,
    required: true,
    min: 1,
    help: 'Y minutes to extend auction'
  },
  
  // Extension Trigger Types
  extension_trigger_types: {
    type: [String],
    enum: ['NEW_BID', 'RANK_CHANGE', 'L1_CHANGE'],
    default: ['NEW_BID', 'RANK_CHANGE', 'L1_CHANGE']
  },
  
  // Constraints
  max_extensions: {
    type: Number,
    default: 0, // 0 means unlimited
    help: 'Maximum extensions allowed (0 = unlimited)'
  },
  
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

auctionConfigSchema.index({ rfq_id: 1 });

module.exports = mongoose.model('AuctionConfig', auctionConfigSchema);
