const mongoose = require('mongoose');

// Bid Schema
const bidSchema = new mongoose.Schema({
  rfq_id: {
    type: String,
    required: true,
    index: true
  },
  carrier_name: {
    type: String,
    required: true,
    index: true
  },
  
  // Bid Details - Freight Charges
  freight_charges: {
    type: Number,
    default: 0,
    min: 0,
    required: true
  },
  origin_charges: {
    type: Number,
    default: 0,
    min: 0
  },
  destination_charges: {
    type: Number,
    default: 0,
    min: 0
  },
  total_price: {
    type: Number,
    default: 0,
    min: 0,
    help: 'freight + origin + destination charges'
  },
  
  // Quote Details
  transit_time: {
    type: Number,
    help: 'Days'
  },
  quote_validity: Date,
  
  // Ranking (calculated dynamically)
  current_rank: {
    type: Number,
    default: null,
    help: '1=L1 (lowest), 2=L2, etc.'
  },
  rank_index: {
    type: String,
    default: null,
    help: 'L1, L2, L3, etc.'
  },
  
  // Status
  bid_status: {
    type: String,
    enum: ['Active', 'Withdrawn', 'Rejected'],
    default: 'Active'
  },
  is_current_l1: {
    type: Boolean,
    default: false
  },
  
  submitted_at: {
    type: Date,
    default: Date.now,
    index: true
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Indexes
bidSchema.index({ rfq_id: 1 });
bidSchema.index({ supplier_id: 1 });
bidSchema.index({ rfq_id: 1, total_price: 1 }); // For ranking queries
bidSchema.index({ submitted_at: 1 });

// Virtual to format rank
bidSchema.virtual('rank_display').get(function() {
  return this.rank_index || 'N/A';
});

module.exports = mongoose.model('Bid', bidSchema);
