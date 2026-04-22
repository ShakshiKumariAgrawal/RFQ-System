# RFQ British Auction System - API Documentation

## Base URL

```
http://localhost:3000/api
```

## Response Format

All endpoints return JSON with this structure:

```javascript
{
  "success": true/false,
  "message": "Optional message",
  "data": { /* Response data */ },
  "count": 0 // For list endpoints
}
```

---

## 🏢 RFQ Endpoints

### 1. Create RFQ

Create a new RFQ with British Auction configuration.

```
POST /rfq/create
```

**Request Body:**
```javascript
{
  "rfq_name": "IT Equipment Procurement Q1 2024",
  "description": "Optional description",
  "bid_start_time": "2024-04-22T08:00:00Z",
  "bid_close_time": "2024-04-25T17:00:00Z",
  "forced_close_time": "2024-04-25T18:00:00Z",  // Must be > bid_close_time
  "pickup_service_date": "2024-04-28T00:00:00Z",
  "pickup_location": "Warehouse A",
  "delivery_location": "Customer Site B",
  "created_by": "admin",
  
  // British Auction Configuration
  "trigger_window": 10,           // Minutes before close to monitor
  "extension_duration": 5,        // Minutes to extend
  "extension_trigger_types": ["NEW_BID", "RANK_CHANGE", "L1_CHANGE"],
  "max_extensions": 0             // 0 = unlimited
}
```

**Required Fields:** 
- `rfq_name`
- `bid_start_time`
- `bid_close_time`
- `forced_close_time`
- `pickup_service_date`

**Response:**
```javascript
{
  "success": true,
  "message": "RFQ created successfully",
  "data": {
    "rfq": { /* RFQ document */ },
    "auctionConfig": { /* AuctionConfig document */ }
  }
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/rfq/create \
  -H "Content-Type: application/json" \
  -d '{
    "rfq_name": "Test RFQ",
    "bid_start_time": "2024-04-22T08:00:00Z",
    "bid_close_time": "2024-04-22T12:00:00Z",
    "forced_close_time": "2024-04-22T13:00:00Z",
    "pickup_service_date": "2024-04-25T00:00:00Z",
    "trigger_window": 10,
    "extension_duration": 5
  }'
```

---

### 2. Get All RFQs

Retrieve all RFQs with their auction configurations.

```
GET /rfq/all
```

**Query Parameters:** None

**Response:**
```javascript
{
  "success": true,
  "data": [
    {
      "rfq_id": "RFQ-...",
      "rfq_name": "...",
      "status": "Active",
      "bid_close_time": "...",
      "forced_close_time": "...",
      "extension_count": 2,
      "auction_config_id": { /* AuctionConfig */ }
    }
  ],
  "count": 5
}
```

---

### 3. Get Single RFQ

Retrieve a specific RFQ by ID.

```
GET /rfq/:rfq_id
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier (e.g., "RFQ-2024-001")

**Response:**
```javascript
{
  "success": true,
  "data": {
    "_id": "...",
    "rfq_id": "RFQ-2024-001",
    "rfq_name": "...",
    "status": "Active",
    "bid_close_time": "...",
    "forced_close_time": "...",
    "auction_config_id": { /* Details */ }
  }
}
```

**Error Response (404):**
```javascript
{
  "success": false,
  "message": "RFQ not found"
}
```

---

### 4. Get Auction Summary

Get complete auction information including bids, rankings, and activity.

```
GET /rfq/:rfq_id/summary
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Response:**
```javascript
{
  "success": true,
  "data": {
    "rfq": { /* RFQ details */ },
    "totalBids": 5,
    "l1Bid": {
      "_id": "...",
      "supplier_id": "SUP-001",
      "total_price": 11000,
      "bid_price": 10000,
      "freight_charges": 500,
      "rank_index": "L1",
      "is_current_l1": true
    },
    "bids": [ /* Top 5 bids sorted by price */ ],
    "activityLog": [ /* Recent activities */ ],
    "timeRemaining": 3600000,  // Milliseconds
    "isInTriggerWindow": true
  }
}
```

---

### 5. Get Activity Log

Retrieve all activities for an auction.

```
GET /rfq/:rfq_id/activity-log?limit=100
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Query Parameters:**
- `limit` (number, optional): Max results (default: 100)

**Response:**
```javascript
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "rfq_id": "RFQ-2024-001",
      "event_type": "EXTENSION_TRIGGERED",
      "extension_reason": "NEW_BID_IN_WINDOW",
      "old_close_time": "...",
      "new_close_time": "...",
      "timestamp": "2024-04-22T16:58:00Z",
      "details": "Auction extended due to NEW_BID_IN_WINDOW"
    }
  ],
  "count": 42
}
```

---

### 6. Update RFQ

Update RFQ details.

```
PUT /rfq/:rfq_id
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Request Body:**
```javascript
{
  "rfq_name": "Updated Name",
  "description": "Updated description",
  // Any other fields to update
}
```

**Response:**
```javascript
{
  "success": true,
  "message": "RFQ updated successfully",
  "data": { /* Updated RFQ */ }
}
```

---

### 7. Extend RFQ Close Time

Manually extend the auction close time (admin only).

```
POST /rfq/:rfq_id/extend
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Request Body:**
```javascript
{
  "minutes": 10  // Number of minutes to extend
}
```

**Response:**
```javascript
{
  "success": true,
  "message": "RFQ extended by 10 minutes",
  "data": {
    "rfq": { /* Updated RFQ */ },
    "oldCloseTime": "2024-04-22T16:50:00Z",
    "newCloseTime": "2024-04-22T17:00:00Z"
  }
}
```

**Validations:**
- `minutes` must be positive
- New close time cannot exceed forced_close_time

---

### 8. Close RFQ

Manually close an auction.

```
POST /rfq/:rfq_id/close
```

**Response:**
```javascript
{
  "success": true,
  "message": "RFQ closed successfully",
  "data": {
    "rfq_id": "RFQ-2024-001",
    "status": "Closed"
  }
}
```

---

### 9. Force Close RFQ

Force close an auction (when forced_close_time reached).

```
POST /rfq/:rfq_id/force-close
```

**Response:**
```javascript
{
  "success": true,
  "message": "RFQ force closed successfully",
  "data": {
    "rfq_id": "RFQ-2024-001",
    "status": "Force Closed"
  }
}
```

---

## 💰 Bid Endpoints

### 1. Submit Bid

Submit a new bid for an RFQ.

```
POST /bid/submit
```

**Request Body:**
```javascript
{
  "rfq_id": "RFQ-2024-001",      // Required
  "supplier_id": "SUP-001",      // Required
  "bid_price": 10000,            // Required, minimum price
  "freight_charges": 500,        // Optional, default: 0
  "origin_charges": 200,         // Optional, default: 0
  "destination_charges": 300,    // Optional, default: 0
  "transit_time": 5,             // Optional, days
  "quote_validity": "2024-05-01T00:00:00Z",  // Optional
  "payment_terms": "Net 30",     // Optional
  "delivery_terms": "FOB"        // Optional
}
```

**Response:**
```javascript
{
  "success": true,
  "message": "Bid submitted successfully",
  "data": {
    "_id": "...",
    "rfq_id": "RFQ-2024-001",
    "supplier_id": "SUP-001",
    "total_price": 11000,
    "bid_price": 10000,
    "freight_charges": 500,
    "current_rank": 1,
    "rank_index": "L1",
    "is_current_l1": true,
    "submitted_at": "2024-04-22T16:55:00Z"
  }
}
```

**Side Effects:**
- Updates rankings for all bids in RFQ
- Checks and triggers auction extension if conditions met
- Logs bid submission in ActivityLog
- Logs rank changes in ActivityLog

---

### 2. Get All Bids for RFQ

Get all active bids for an RFQ, sorted by price (lowest first).

```
GET /bid/rfq/:rfq_id
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Response:**
```javascript
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "rfq_id": "RFQ-2024-001",
      "supplier_id": "SUP-001",
      "total_price": 11000,
      "current_rank": 1,
      "rank_index": "L1",
      "is_current_l1": true
    },
    {
      "_id": "...",
      "rfq_id": "RFQ-2024-001",
      "supplier_id": "SUP-002",
      "total_price": 12000,
      "current_rank": 2,
      "rank_index": "L2",
      "is_current_l1": false
    }
  ],
  "count": 2
}
```

**Note:** Returns only Active bids, sorted by total_price ascending.

---

### 3. Get Top N Bids

Get the top N bids (L1, L2, L3, etc.).

```
GET /bid/rfq/:rfq_id/top/:limit
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier
- `limit` (number, optional): Default 3

**Response:**
```javascript
{
  "success": true,
  "data": [
    { /* L1 bid */ },
    { /* L2 bid */ },
    { /* L3 bid */ }
  ],
  "count": 3
}
```

---

### 4. Get L1 (Lowest) Bid

Get the current lowest bid for an RFQ.

```
GET /bid/rfq/:rfq_id/l1
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier

**Response:**
```javascript
{
  "success": true,
  "data": {
    "_id": "...",
    "rfq_id": "RFQ-2024-001",
    "supplier_id": "SUP-001",
    "total_price": 11000,
    "current_rank": 1,
    "rank_index": "L1",
    "is_current_l1": true,
    "submitted_at": "2024-04-22T14:30:00Z"
  }
}
```

**Error (404):**
```javascript
{
  "success": false,
  "message": "No L1 bid found"
}
```

---

### 5. Get Bid Details

Get details of a specific bid.

```
GET /bid/:bid_id
```

**Path Parameters:**
- `bid_id` (string, required): MongoDB ObjectId of the bid

**Response:**
```javascript
{
  "success": true,
  "data": {
    "_id": "...",
    "rfq_id": "RFQ-2024-001",
    "supplier_id": "SUP-001",
    "bid_price": 10000,
    "freight_charges": 500,
    "total_price": 11000,
    "transit_time": 5,
    "quote_validity": "2024-05-01T00:00:00Z",
    "payment_terms": "Net 30",
    "delivery_terms": "FOB",
    "current_rank": 1,
    "rank_index": "L1",
    "is_current_l1": true,
    "bid_status": "Active",
    "submitted_at": "2024-04-22T14:30:00Z"
  }
}
```

---

### 6. Get Supplier's Bids

Get all bids from a specific supplier for an RFQ.

```
GET /bid/supplier/:rfq_id/:supplier_id
```

**Path Parameters:**
- `rfq_id` (string, required): The RFQ identifier
- `supplier_id` (string, required): The supplier identifier

**Response:**
```javascript
{
  "success": true,
  "data": [
    { /* First bid */ },
    { /* Second bid */ }
  ],
  "count": 2
}
```

**Note:** Shows all bids (Active, Withdrawn, etc.) from the supplier.

---

### 7. Withdraw Bid

Withdraw a submitted bid.

```
POST /bid/:bid_id/withdraw
```

**Path Parameters:**
- `bid_id` (string, required): MongoDB ObjectId of the bid

**Response:**
```javascript
{
  "success": true,
  "message": "Bid withdrawn successfully",
  "data": {
    "_id": "...",
    "rfq_id": "RFQ-2024-001",
    "bid_status": "Withdrawn",
    "updated_at": "2024-04-22T17:00:00Z"
  }
}
```

**Side Effects:**
- Sets bid_status to "Withdrawn"
- Recalculates rankings for all remaining active bids
- May trigger extension if L1 bid is withdrawn
- Logs the withdrawal event

---

## 🎯 British Auction Trigger Logic

### Trigger Detection

When a new bid is submitted, the system checks if extension should be triggered:

```
1. Is current time within trigger_window of bid_close_time?
   └─ NO: No extension triggered
   └─ YES: Continue to step 2

2. Check configured extension_trigger_types:
   a) NEW_BID: Always true when bid submitted in window
   b) RANK_CHANGE: Did any bid's rank change?
   c) L1_CHANGE: Did the L1 (lowest) bidder change?

3. If any trigger matched:
   └─ Extend bid_close_time by extension_duration
   └─ Verify new_close_time ≤ forced_close_time
   └─ Log extension event with reason
   └─ Increment extension_count
```

### Extension Limits

- If `max_extensions = 0`: Unlimited extensions
- If `max_extensions > 0`: Stop extending after N extensions
- Always respect `forced_close_time` as absolute deadline

### Example Scenario

```
RFQ Config:
  bid_close_time: 2024-04-22 17:00:00
  forced_close_time: 2024-04-22 18:00:00
  trigger_window: 10 minutes
  extension_duration: 5 minutes
  triggers: [NEW_BID, RANK_CHANGE, L1_CHANGE]

Timeline:
  16:50 - Bid 1 submitted (L1: $11,000) - Not in window
  16:55 - Bid 2 submitted (L1: $10,000) - At 16:55, window is 16:50-17:00
           └─ L1_CHANGED: true → Trigger!
           └─ Extend by 5 min → New close: 17:05 ✓
           └─ Can't exceed 18:00 ✓
  
  17:03 - Bid 3 submitted (L1: $9,500) - Window now: 16:55-17:05
           └─ L1_CHANGED: true → Trigger!
           └─ Extend by 5 min → New close: 17:10 ✓
  
  17:08 - Bid 4 submitted (No rank change) - Window: 17:00-17:10
           └─ NEW_BID: true (still in window) → Trigger!
           └─ Extend by 5 min → New close: 17:15 ✓
  
  17:15 - No more bids, close time reached
           └─ Auction closes at 17:15
           └─ L1 winner: SUP-003 at $9,500
```

---

## ⚠️ Error Responses

All endpoints may return error responses with appropriate HTTP status codes:

### 400 Bad Request
```javascript
{
  "success": false,
  "message": "Missing required field: bid_price"
}
```

### 404 Not Found
```javascript
{
  "success": false,
  "message": "RFQ not found"
}
```

### 500 Internal Server Error
```javascript
{
  "success": false,
  "message": "Failed to submit bid: [error details]"
}
```

---

## 📊 Data Types & Formats

### Prices
- Type: Number (float)
- Format: Cents precision (e.g., 10000.50)
- Range: >= 0

### Dates/Times
- Type: ISO 8601 string or JavaScript Date
- Format: "2024-04-22T17:00:00Z" or "2024-04-22"
- Timezone: UTC recommended

### Identifiers
- `rfq_id`: String, format "RFQ-TIMESTAMP-UUID"
- `supplier_id`: String, user-defined
- `bid_id`: MongoDB ObjectId string

### Rank Index
- Format: "L1", "L2", "L3", ... "L99"
- L = Lowest
- 1 = Best (lowest price), 2 = Second best, etc.

---

## 🔄 Workflow Example

### Complete Auction Flow

```
1. Admin creates RFQ
   POST /api/rfq/create

2. Multiple suppliers submit bids
   POST /api/bid/submit (Supplier A)
   POST /api/bid/submit (Supplier B)
   POST /api/bid/submit (Supplier C)
   → Each bid triggers ranking update
   → If in window, extension may trigger

3. Buyer monitors auction
   GET /api/rfq/all
   GET /api/rfq/{rfq_id}/summary
   → Sees live bid ranking and extensions

4. At bid_close_time
   Cron job runs (every minute)
   → Checks if any RFQ's close time reached
   → Sets status to "Closed"

5. Buyer awards to L1
   GET /api/bid/rfq/{rfq_id}/l1
   → Gets lowest bidder details

6. Audit trail available
   GET /api/rfq/{rfq_id}/activity-log
   → Complete history of all events
```

---

## 📞 Rate Limiting

Currently no rate limiting implemented. Consider adding for production.

---

## 🔐 Authentication

Currently no authentication. Recommend adding for production deployment.

---

**Last Updated:** April 2024  
**API Version:** 1.0.0  
**Status:** Production Ready
