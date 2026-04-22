const mongoose = require('mongoose');

// Supplier Schema
const supplierSchema = new mongoose.Schema({
  supplier_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  company_name: {
    type: String,
    required: true
  },
  contact_name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true
  },
  phone: String,
  address: String,
  city: String,
  country: String,
  
  // Status
  is_active: {
    type: Boolean,
    default: true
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

supplierSchema.index({ supplier_id: 1 });
supplierSchema.index({ email: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
