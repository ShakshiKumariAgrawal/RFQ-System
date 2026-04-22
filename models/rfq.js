const mongoose = require('mongoose');

// RFQ Schema
const rfqSchema = new mongoose.Schema({
  rfq_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  rfq_name: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  
  // Timing
  bid_start_time: {
    type: Date,
    required: true
  },
  bid_close_time: {
    type: Date,
    required: true
  },
  forced_close_time: {
    type: Date,
    required: true,
    validate: {
      validator: function(value) {
        return value > this.bid_close_time;
      },
      message: 'Forced close time must be greater than bid close time'
    }
  },
  pickup_service_date: {
    type: Date,
    required: true
  },
  
  // Status
  status: {
    type: String,
    enum: ['Active', 'Closed', 'Force Closed'],
    default: 'Active',
    index: true
  },
  is_extended: {
    type: Boolean,
    default: false
  },
  extension_count: {
    type: Number,
    default: 0
  },
  
  // Location
  pickup_location: String,
  delivery_location: String,
  
  // Metadata
  created_by: String,
  created_at: {
    type: Date,
    default: Date.now,
    index: true
  },
  updated_at: {
    type: Date,
    default: Date.now
  },
  
  // Reference to AuctionConfig
  auction_config_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AuctionConfig'
  }
}, { timestamps: true });

// Indexes
rfqSchema.index({ rfq_id: 1 });
rfqSchema.index({ status: 1 });
rfqSchema.index({ bid_close_time: 1 });
rfqSchema.index({ forced_close_time: 1 });

module.exports = mongoose.model('RFQ', rfqSchema);
