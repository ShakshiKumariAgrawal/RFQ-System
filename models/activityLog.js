const mongoose = require('mongoose');

// ActivityLog Schema - Track all auction activities
const activityLogSchema = new mongoose.Schema({
  rfq_id: {
    type: String,
    required: true,
    index: true
  },
  
  // Event Details
  event_type: {
    type: String,
    enum: ['BID_SUBMITTED', 'EXTENSION_TRIGGERED', 'RANK_CHANGED', 'L1_CHANGED', 'AUCTION_FORCE_CLOSED', 'BID_WITHDRAWN'],
    required: true,
    index: true
  },
  
  // Context
  supplier_id: String,
  carrier_name: String,
  bid_id: mongoose.Schema.Types.ObjectId,
  
  // Ranking changes
  old_rank: Number,
  new_rank: Number,
  
  // Extension specifics
  extension_reason: {
    type: String,
    enum: ['NEW_BID_IN_WINDOW', 'RANK_CHANGED', 'L1_CHANGED']
  },
  old_close_time: Date,
  new_close_time: Date,
  extension_count: Number,
  
  // Old L1 vs New L1
  old_l1_supplier_id: String,
  new_l1_supplier_id: String,
  old_l1_price: Number,
  new_l1_price: Number,
  
  // Additional context
  details: String,
  
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Indexes
activityLogSchema.index({ rfq_id: 1 });
activityLogSchema.index({ event_type: 1 });
activityLogSchema.index({ timestamp: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
