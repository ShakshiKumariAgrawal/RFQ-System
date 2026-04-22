# RFQ British Auction System - Database Schema

## Overview
This document defines the MongoDB schema for the RFQ British Auction System with all collections, fields, and relationships.

---

## Collections

### 1. **RFQ Collection** (`rfqs`)
Main collection to store Request for Quotation details.

```javascript
{
  _id: ObjectId,
  rfq_id: String, // Unique RFQ identifier (e.g., "RFQ-2024-001")
  rfq_name: String, // Display name
  description: String, // Optional description
  
  // Timing
  bid_start_time: Date, // When bidding opens
  bid_close_time: Date, // Initial close time
  forced_close_time: Date, // Absolute hard deadline (cannot extend beyond)
  pickup_service_date: Date, // Pickup or service date
  
  // Status
  status: String, // "Active" | "Closed" | "Force Closed"
  is_extended: Boolean, // Has auction been extended?
  extension_count: Number, // Total extensions applied
  
  // Metadata
  created_by: String, // Admin/Buyer ID
  created_at: Date,
  updated_at: Date,
  
  // Relationships
  auction_config_id: ObjectId, // Reference to AuctionConfig
  pickup_location: String,
  delivery_location: String,
  
  indexes: ["rfq_id", "status", "bid_close_time"]
}
```

---

### 2. **AuctionConfig Collection** (`auction_configs`)
Stores British Auction mechanism configurations.

```javascript
{
  _id: ObjectId,
  rfq_id: String, // Reference to RFQ
  
  // Trigger Configuration
  trigger_window: Number, // X minutes before closing (e.g., 10 minutes)
  extension_duration: Number, // Y minutes to extend (e.g., 5 minutes)
  
  // Extension Trigger Types (can be multiple)
  extension_trigger_types: [String], // ["NEW_BID", "RANK_CHANGE", "L1_CHANGE"]
  
  // Constraints
  max_extensions: Number, // Maximum number of extensions (0 = unlimited)
  
  // Configuration details
  created_at: Date,
  updated_at: Date,
  
  indexes: ["rfq_id"]
}
```

---

### 3. **Supplier Collection** (`suppliers`)
Store supplier/vendor information.

```javascript
{
  _id: ObjectId,
  supplier_id: String, // Unique supplier identifier
  company_name: String,
  contact_name: String,
  email: String,
  phone: String,
  address: String,
  city: String,
  country: String,
  
  // Metadata
  is_active: Boolean,
  created_at: Date,
  updated_at: Date,
  
  indexes: ["supplier_id", "email"]
}
```

---

### 4. **Bid Collection** (`bids`)
Store all bids submitted by suppliers.

```javascript
{
  _id: ObjectId,
  rfq_id: String, // Reference to RFQ
  supplier_id: String, // Reference to Supplier
  
  // Bid Details
  bid_price: Number, // Main bid price
  freight_charges: Number,
  origin_charges: Number,
  destination_charges: Number,
  total_price: Number, // bid_price + all charges (calculated)
  
  // Other Quote Details
  transit_time: Number, // Days
  quote_validity: Date, // When quote expires
  payment_terms: String, // e.g., "Net 30"
  delivery_terms: String, // e.g., "FOB", "CIF"
  
  // Ranking (calculated dynamically)
  current_rank: Number, // L1, L2, L3... (1 = lowest, 2 = second lowest, etc.)
  rank_index: String, // "L1", "L2", "L3"
  
  // Status
  bid_status: String, // "Active" | "Withdrawn" | "Rejected"
  is_current_l1: Boolean, // Is this the lowest bidder?
  
  // Timestamps
  submitted_at: Date,
  updated_at: Date,
  
  indexes: ["rfq_id", "supplier_id", "total_price", "submitted_at"]
}
```

---

### 5. **ActivityLog Collection** (`activity_logs`)
Track all activities in the auction for transparency and debugging.

```javascript
{
  _id: ObjectId,
  rfq_id: String, // Which auction
  
  // Event Details
  event_type: String, // "BID_SUBMITTED" | "EXTENSION_TRIGGERED" | "RANK_CHANGED" | "L1_CHANGED" | "AUCTION_FORCE_CLOSED"
  
  // Context
  supplier_id: String, // Who triggered the event (if applicable)
  bid_id: String, // Reference to bid (if applicable)
  old_rank: Number, // Previous rank (for rank change events)
  new_rank: Number, // New rank (for rank change events)
  
  // Extension Specifics (if event_type = "EXTENSION_TRIGGERED")
  extension_reason: String, // Why extension was triggered: "NEW_BID_IN_WINDOW", "RANK_CHANGED", "L1_CHANGED"
  old_close_time: Date,
  new_close_time: Date,
  extension_count: Number,
  
  // Metadata
  details: String, // Additional context
  timestamp: Date,
  
  indexes: ["rfq_id", "event_type", "timestamp"]
}
```

---

## Relationships

```
RFQ (1) -----> (1) AuctionConfig
RFQ (1) -----> (N) Bid
RFQ (1) -----> (N) ActivityLog
Supplier (1) -----> (N) Bid
Bid (1) -----> (N) ActivityLog
```

---

## Key Indexes

```javascript
// RFQ Collection
db.rfqs.createIndex({ rfq_id: 1 }, { unique: true });
db.rfqs.createIndex({ status: 1 });
db.rfqs.createIndex({ bid_close_time: 1 });
db.rfqs.createIndex({ forced_close_time: 1 });

// AuctionConfig Collection
db.auction_configs.createIndex({ rfq_id: 1 }, { unique: true });

// Supplier Collection
db.suppliers.createIndex({ supplier_id: 1 }, { unique: true });
db.suppliers.createIndex({ email: 1 });

// Bid Collection
db.bids.createIndex({ rfq_id: 1 });
db.bids.createIndex({ supplier_id: 1 });
db.bids.createIndex({ rfq_id: 1, total_price: 1 }); // For ranking
db.bids.createIndex({ submitted_at: 1 });

// ActivityLog Collection
db.activity_logs.createIndex({ rfq_id: 1 });
db.activity_logs.createIndex({ event_type: 1 });
db.activity_logs.createIndex({ timestamp: -1 });
```

---

## British Auction Flow (Data Perspective)

### 1. **New Bid Submitted**
   - Create entry in `Bid` collection
   - Recalculate rankings in all bids for this RFQ
   - Check if submission time is within trigger window
   - If yes, add extension to `RFQ.bid_close_time`
   - Log event in `ActivityLog`

### 2. **Ranking Change Detection**
   - After new bid, compare old rankings with new rankings
   - If ranks changed, trigger extension if conditions met
   - Update `Bid.current_rank` for affected bids
   - Log rank changes in `ActivityLog`

### 3. **L1 Change Detection**
   - Identify current L1 bidder
   - If new bid becomes L1, trigger extension
   - Update `Bid.is_current_l1` flag
   - Log L1 change in `ActivityLog`

### 4. **Extension Application**
   - Check if `new_close_time = bid_close_time + extension_duration` exceeds `forced_close_time`
   - If exceeds, set to `forced_close_time`
   - Update `RFQ.bid_close_time` and increment `RFQ.extension_count`
   - Log extension event with reason

### 5. **Force Close**
   - Background job checks if current time >= `forced_close_time`
   - Set `RFQ.status = "Force Closed"`
   - Mark all active bids as final
   - Log force close event

---

## Sample Data Examples

### RFQ Example
```json
{
  "_id": ObjectId("..."),
  "rfq_id": "RFQ-2024-001",
  "rfq_name": "IT Equipment Procurement Q1 2024",
  "bid_start_time": "2024-04-22T08:00:00Z",
  "bid_close_time": "2024-04-25T17:00:00Z",
  "forced_close_time": "2024-04-25T18:00:00Z",
  "status": "Active",
  "extension_count": 2
}
```

### AuctionConfig Example
```json
{
  "_id": ObjectId("..."),
  "rfq_id": "RFQ-2024-001",
  "trigger_window": 10,
  "extension_duration": 5,
  "extension_trigger_types": ["NEW_BID", "RANK_CHANGE", "L1_CHANGE"],
  "max_extensions": 0
}
```

### Bid Example
```json
{
  "_id": ObjectId("..."),
  "rfq_id": "RFQ-2024-001",
  "supplier_id": "SUP-001",
  "bid_price": 10000,
  "freight_charges": 500,
  "origin_charges": 200,
  "destination_charges": 300,
  "total_price": 11000,
  "transit_time": 5,
  "current_rank": 1,
  "rank_index": "L1",
  "is_current_l1": true,
  "submitted_at": "2024-04-25T16:45:00Z"
}
```

### ActivityLog Example
```json
{
  "_id": ObjectId("..."),
  "rfq_id": "RFQ-2024-001",
  "event_type": "EXTENSION_TRIGGERED",
  "extension_reason": "NEW_BID_IN_WINDOW",
  "old_close_time": "2024-04-25T17:00:00Z",
  "new_close_time": "2024-04-25T17:05:00Z",
  "timestamp": "2024-04-25T16:58:00Z"
}
```

