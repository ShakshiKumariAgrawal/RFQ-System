# RFQ British Auction System - Implementation Guide

## 🛠️ Tech Stack

### Backend
- **Runtime:** Node.js v14+
- **Framework:** Express.js v5.2.1
- **Database:** MongoDB 4.4+
- **ODM:** Mongoose 9.4.1
- **Scheduling:** node-cron 3.0.2
- **Utilities:** uuid, body-parser

### Frontend
- **Templating:** EJS 5.0.1
- **Styling:** HTML5 + CSS3
- **Scripts:** Vanilla JavaScript (ES6+)
- **Real-time Updates:** Fetch API + Auto-refresh

### DevOps (Optional)
- Docker containerization
- Docker Compose for MongoDB
- Environment variables for config

---

## 🔑 Key Components

### 1. Models (MongoDB Schemas)

#### [models/rfq.js](models/rfq.js)
```javascript
RFQ Schema:
├─ rfq_id (unique)
├─ rfq_name
├─ bid_start_time / bid_close_time / forced_close_time
├─ status (Active, Closed, Force Closed)
├─ extension_count
├─ is_extended
└─ auction_config_id (reference)
```

#### [models/auctionConfig.js](models/auctionConfig.js)
```javascript
AuctionConfig Schema:
├─ rfq_id (unique)
├─ trigger_window (minutes)
├─ extension_duration (minutes)
├─ extension_trigger_types (array)
└─ max_extensions
```

#### [models/bid.js](models/bid.js)
```javascript
Bid Schema:
├─ rfq_id, supplier_id
├─ Pricing: bid_price, freight_charges, origin_charges, destination_charges
├─ total_price (calculated)
├─ current_rank, rank_index, is_current_l1
├─ Quote details: transit_time, quote_validity, payment_terms, delivery_terms
└─ bid_status (Active, Withdrawn, Rejected)
```

#### [models/supplier.js](models/supplier.js)
```javascript
Supplier Schema:
├─ supplier_id (unique)
├─ company_name, contact_name, email, phone
├─ address, city, country
└─ is_active
```

#### [models/activityLog.js](models/activityLog.js)
```javascript
ActivityLog Schema:
├─ rfq_id
├─ event_type (BID_SUBMITTED, EXTENSION_TRIGGERED, RANK_CHANGED, L1_CHANGED, etc)
├─ supplier_id, bid_id
├─ Extension details: old_close_time, new_close_time, extension_reason
└─ timestamp
```

### 2. Services (Business Logic)

#### [services/rfqService.js](services/rfqService.js)
**Responsibilities:**
- Create RFQ with validation
- Fetch RFQ details
- Update RFQ properties
- Extend close time
- Validate time constraints
- Get auction configuration

**Key Methods:**
```javascript
createRFQ(rfqData)          // Create new auction
getAllRFQs()                // List all
getRFQById(rfq_id)          // Get single
updateRFQ(rfq_id, data)     // Update
updateRFQStatus(rfq_id, status)
extendRFQCloseTime(rfq_id, minutes)
isInTriggerWindow()         // Check time window
isForceCloseTime()          // Check hard deadline
```

#### [services/bidService.js](services/bidService.js)
**Responsibilities:**
- Submit new bids
- Calculate total price
- Update bid rankings
- Detect rank changes
- Get bids with rankings
- Withdraw bids

**Key Methods:**
```javascript
submitBid(bidData)          // Submit and trigger extension check
getBidsForRFQ(rfq_id)       // Get all bids sorted
updateBidRankings(rfq_id)   // Recalculate L1, L2, L3...
detectRankChanges()         // Find changes between old/new rankings
withdrawBid(bid_id)         // Withdraw and recalculate
getCurrentL1Bid(rfq_id)     // Get lowest bidder
```

**Ranking Algorithm:**
```javascript
1. Fetch all active bids for RFQ
2. Sort by total_price ascending (lowest = best)
3. For each bid in order:
   ├─ Assign rank = index + 1
   ├─ Create rank_index = "L" + rank
   ├─ Set is_current_l1 = (rank === 1)
   └─ Save to database
4. Return old & new rankings for comparison
```

#### [services/auctionService.js](services/auctionService.js)
**Responsibilities:**
- Monitor auctions (cron job)
- Check extension triggers
- Apply extensions
- Close/force-close auctions
- Generate auction summary
- Get activity logs

**Key Methods:**
```javascript
checkAndTriggerExtension()  // Main British Auction logic
applyExtension()            // Execute extension
monitorAuctions()           // Cron job function
closeAuction()              // Normal close
forceCloseAuction()         // Hard stop
getAuctionSummary()         // Get all data for details page
getAuctionActivityLog()      // Get activity with filtering
```

**British Auction Logic Flow:**
```
checkAndTriggerExtension(rfq_id, changeData, triggeredBySupplier)
├─ Load RFQ and AuctionConfig
├─ Verify status is "Active"
├─ Check if in trigger_window
│  └─ NO: Return (no extension)
│  └─ YES: Continue
├─ Check extension_trigger_types:
│  ├─ NEW_BID? Include if changeData.newBidInWindow
│  ├─ RANK_CHANGE? Include if changeData.hasRankChange
│  └─ L1_CHANGE? Include if changeData.l1Changed
├─ If any trigger matches:
│  └─ Call applyExtension()
│     ├─ Calculate: new_close = bid_close + extension_duration
│     ├─ Cap at: Math.min(new_close, forced_close_time)
│     ├─ Update RFQ: bid_close_time, extension_count++
│     └─ Log event with reason and details
└─ Return extension details or null
```

#### [services/activityLogger.js](services/activityLogger.js)
**Responsibilities:**
- Log bid submissions
- Log rank changes
- Log L1 changes
- Log extensions
- Log closures
- Provide activity statistics

**Key Methods:**
```javascript
logBidSubmission(rfq_id, supplier_id, bid_id, details)
logRankChange(rfq_id, supplier_id, oldRank, newRank)
logL1Change(rfq_id, oldL1, newL1)
logExtension(rfq_id, reason, oldTime, newTime, count)
logForcedClose(rfq_id, reason)
getActivities(rfq_id, limit, eventType)
getActivityStats(rfq_id)
```

### 3. Routes (API Endpoints)

#### [routes/rfqRoutes.js](routes/rfqRoutes.js)
```javascript
POST    /api/rfq/create              // Create RFQ
GET     /api/rfq/all                 // List all
GET     /api/rfq/:rfq_id             // Get single
GET     /api/rfq/:rfq_id/summary     // Get with bids
GET     /api/rfq/:rfq_id/activity-log  // Get activity
PUT     /api/rfq/:rfq_id             // Update
POST    /api/rfq/:rfq_id/extend      // Manual extend
POST    /api/rfq/:rfq_id/close       // Manual close
POST    /api/rfq/:rfq_id/force-close // Force close
```

**Endpoint Flow Example (Create RFQ):**
```
1. Validate input fields
2. Call rfqService.createRFQ(data)
   ├─ Validate forced_close_time > bid_close_time
   ├─ Create RFQ document
   ├─ Create AuctionConfig document
   ├─ Link them together
   └─ Return both
3. Send 201 response with created data
```

#### [routes/bidRoutes.js](routes/bidRoutes.js)
```javascript
POST    /api/bid/submit              // Submit bid
GET     /api/bid/rfq/:rfq_id         // Get all bids
GET     /api/bid/rfq/:rfq_id/top/:limit  // Get top N
GET     /api/bid/rfq/:rfq_id/l1      // Get L1
GET     /api/bid/:bid_id             // Get single
GET     /api/bid/supplier/:rfq_id/:supplier_id  // Get supplier's
POST    /api/bid/:bid_id/withdraw    // Withdraw
```

**Endpoint Flow Example (Submit Bid):**
```
1. Validate required fields: rfq_id, supplier_id, bid_price
2. Call bidService.submitBid(data)
   ├─ Calculate total_price
   ├─ Create Bid document
   ├─ Call updateBidRankings()
   │  ├─ Get old rankings (for comparison)
   │  ├─ Sort all bids by price
   │  ├─ Assign new ranks
   │  └─ Return old & new
   ├─ Detect rank changes
   ├─ Log bid submission
   ├─ Call auctionService.checkAndTriggerExtension()
   │  └─ May extend close time
   └─ Return saved bid
3. Send 201 response with created bid
```

### 4. Frontend (Views)

#### [views/index.ejs](views/index.ejs)
Home page with:
- System overview
- Feature highlights
- Links to auction listing and admin functions

#### [views/auctions/listing.ejs](views/auctions/listing.ejs)
Auction listing page with:
- Real-time fetch of all RFQs
- Filter by status
- Card display of each auction
- Time remaining countdown
- L1 bid display
- Auto-refresh every 10 seconds
- Links to details and bid form pages

**JavaScript Features:**
```javascript
loadAuctions()           // Fetch from /api/rfq/all
filterAuctions()         // Client-side filter
displayAuctions()        // Render cards
calculateTimeLeft()      // Countdown display
```

#### [views/auctions/details.ejs](views/auctions/details.ejs)
Auction details page with:
- RFQ information card
- Auction configuration display
- L1 bid highlight
- All bids in table (sorted by rank)
- Tabbed interface:
  - Bids tab: Full bid table
  - Activity tab: Complete activity log
- Time remaining countdown
- Auto-refresh every 5 seconds

**Real-time Updates:**
```javascript
loadAuctionDetails()     // Every 5 seconds
updateTimeRemaining()    // Every 1 second
switchTab()              // Tab switching
```

#### [views/auctions/bidForm.ejs](views/auctions/bidForm.ejs)
Bid submission form with:
- All bid fields (price, freight, charges, etc.)
- Real-time total price calculation
- Payment and delivery terms dropdowns
- Form validation
- Auction info display
- Submit and cancel buttons
- Success/error messaging

**Validation:**
```javascript
calculateTotal()         // Real-time price calculation
submitBid()             // Form validation + API call
showError/Success()     // User feedback
```

### 5. Background Job (Cron)

#### [app.js](app.js) - Lines with cron.schedule
```javascript
cron.schedule('* * * * *', async () => {
  // Runs every minute
  await auctionService.monitorAuctions();
});
```

**Auction Monitor Logic:**
```
Every 1 minute:
1. Fetch all RFQs with status = "Active"
2. For each RFQ:
   ├─ If current_time >= forced_close_time:
   │  └─ forceCloseAuction()
   │     ├─ Set status = "Force Closed"
   │     └─ Log closure event
   ├─ Else if current_time >= bid_close_time:
   │  └─ closeAuction()
   │     ├─ Set status = "Closed"
   │     └─ Log closure event
   └─ Continue to next RFQ
3. Log completion
```

---

## 📊 Data Flow Diagrams

### Bid Submission Flow

```
User submits bid form
    ↓
POST /api/bid/submit (bidRoutes.js)
    ↓
bidService.submitBid()
├─ Calculate total_price
├─ Save Bid document → MongoDB
├─ bidService.updateBidRankings()
│  ├─ Fetch all active bids
│  ├─ Sort by total_price
│  ├─ Assign ranks & save
│  └─ Return old & new rankings
├─ Detect rank changes
├─ Log bid submission → ActivityLog
└─ auctionService.checkAndTriggerExtension()
   ├─ Check if in trigger_window
   ├─ Check extension_trigger_types
   └─ If triggered:
      ├─ auctionService.applyExtension()
      │  ├─ Calculate new_close_time
      │  ├─ Update RFQ → MongoDB
      │  ├─ Increment extension_count
      │  └─ Log extension → ActivityLog
      └─ Return extension details
    ↓
Return 201 + bid data
    ↓
Frontend displays success message
    ↓
Auto-redirect to auction details page
```

### Ranking Update Flow

```
New bid submitted → triggers updateBidRankings()
    ↓
Query all Active bids for RFQ
    ↓
Sort ascending by total_price
    ↓
For each bid (index 0 to N):
├─ new_rank = index + 1
├─ rank_index = "L" + new_rank
├─ is_current_l1 = (new_rank === 1)
└─ Update document → MongoDB
    ↓
Return comparison of old vs new rankings
    ↓
detectRankChanges() identifies:
├─ hasRankChange (any rank moved?)
├─ l1Changed (did L1 bidder change?)
├─ oldL1 (previous L1 details)
└─ newL1 (current L1 details)
    ↓
Use for extension trigger decision
```

### Extension Trigger Flow

```
After bid ranking update, check extension:
    ↓
auctionService.checkAndTriggerExtension()
├─ Load RFQ & AuctionConfig
├─ Is auction still Active? NO → Exit
├─ Is current time in trigger window?
│  └─ window = (bid_close_time - trigger_window) to bid_close_time
│  └─ NO → Exit
│  └─ YES → Continue
├─ Check each trigger type:
│  ├─ NEW_BID in extension_trigger_types?
│  │  └─ YES → shouldTrigger = true
│  ├─ RANK_CHANGE in extension_trigger_types?
│  │  └─ changeData.hasRankChange? → shouldTrigger = true
│  └─ L1_CHANGE in extension_trigger_types?
│     └─ changeData.l1Changed? → shouldTrigger = true
├─ If shouldTrigger:
│  └─ applyExtension()
│     ├─ new_time = bid_close_time + extension_duration
│     ├─ Cap: new_time = min(new_time, forced_close_time)
│     ├─ Update RFQ document
│     ├─ Increment extension_count
│     └─ Log with reason & details
└─ Return result
```

---

## 🔐 Data Validation

### RFQ Creation Validation

```javascript
Required fields:
✓ rfq_name (string, non-empty)
✓ bid_start_time (valid date)
✓ bid_close_time (valid date)
✓ forced_close_time (valid date, > bid_close_time)
✓ pickup_service_date (valid date)

Time constraints:
✓ forced_close_time > bid_close_time
✓ bid_close_time > bid_start_time
✓ pickup_service_date >= forced_close_time

Auction config:
✓ trigger_window: 1-60 minutes
✓ extension_duration: 1-120 minutes
✓ max_extensions: 0 or positive integer
```

### Bid Submission Validation

```javascript
Required fields:
✓ rfq_id (valid RFQ exists)
✓ supplier_id (non-empty string)
✓ bid_price (number >= 0)

Optional but validated:
✓ freight_charges >= 0
✓ origin_charges >= 0
✓ destination_charges >= 0
✓ total_price = sum of all charges
✓ transit_time >= 0 (if provided)
✓ quote_validity (valid future date)

Business rules:
✓ RFQ status must be "Active"
✓ Current time must be between bid_start and bid_close_time
```

---

## 🚀 Performance Considerations

### Database Indexes

```javascript
// RFQ queries
db.rfqs.createIndex({ rfq_id: 1 }, { unique: true });
db.rfqs.createIndex({ status: 1 });
db.rfqs.createIndex({ bid_close_time: 1 });

// Bid ranking queries
db.bids.createIndex({ rfq_id: 1, total_price: 1 });
db.bids.createIndex({ rfq_id: 1, is_current_l1: 1 });

// Activity log sorting
db.activity_logs.createIndex({ rfq_id: 1, timestamp: -1 });
```

### Query Optimization Examples

```javascript
// Bad: Full collection scan
db.bids.find({ total_price: { $gt: 10000 } });

// Good: Uses index
db.bids.find({ rfq_id: "RFQ-001" }).sort({ total_price: 1 });

// Cache opportunities:
// - Auction config (read-only per RFQ)
// - Current L1 bid (updated infrequently)
```

### Cron Job Optimization

```javascript
// Current: Checks all active RFQs every minute
// Could be optimized:
// 1. Index on bid_close_time for faster filtering
// 2. Only fetch RFQs with close_time in next 2 minutes
// 3. Batch updates using bulkWrite()
```

---

## 🐛 Debugging Tips

### Enable Detailed Logging

Add to services:
```javascript
console.log(`[${new Date().toISOString()}] Service action: detail`);
```

### Check MongoDB Directly

```bash
# Connect to MongoDB
mongosh

# Check RFQ
db.rfqs.findOne({ rfq_id: "RFQ-2024-001" });

# Check bids
db.bids.find({ rfq_id: "RFQ-2024-001" }).sort({ total_price: 1 });

# Check activity log
db.activity_logs.find({ rfq_id: "RFQ-2024-001" }).sort({ timestamp: -1 });
```

### Test Trigger Window Logic

```javascript
// In browser console:
// Test time window calculation
const closeTime = new Date("2024-04-22T17:00:00Z");
const triggerWindow = 10; // minutes
const windowStart = new Date(closeTime - triggerWindow * 60000);
const now = new Date();
console.log("In window?", now >= windowStart && now < closeTime);
```

---

## 📝 Common Issues & Solutions

### Issue: Extensions Not Triggering

**Causes:**
- trigger_window too small
- Current time not actually in window
- extension_trigger_types array doesn't match events

**Solution:**
1. Check ActivityLog for extension_triggered events
2. Verify trigger_window in auction config
3. Check browser/server time sync
4. Increase trigger_window temporarily for testing

### Issue: Rankings Not Updating

**Causes:**
- Database connection lost
- Transaction failed silently
- Ranks not being recalculated

**Solution:**
1. Check console for errors
2. Verify all bids saved correctly
3. Manually call updateBidRankings() endpoint (future: admin)
4. Check MongoDB indexes

### Issue: Force Close Not Happening

**Causes:**
- Cron job not running
- Timezone issues
- Status already "Closed" before reaching forced time

**Solution:**
1. Check "Auction monitor started" message on server startup
2. Verify server time is correct
3. Check RFQ status in MongoDB

---

## 🎓 Learning Path

### Understanding the System

1. **Start with:** [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)
   - Understand data relationships
   - Review sample data

2. **Then read:** [README.md](README.md)
   - High-level architecture
   - System flow

3. **Study:** [services/auctionService.js](services/auctionService.js)
   - British Auction core logic
   - Extension trigger logic

4. **Explore:** [routes/bidRoutes.js](routes/bidRoutes.js)
   - How bid submission flows through system

5. **Review:** [views/auctions/details.ejs](views/auctions/details.ejs)
   - Frontend real-time updates
   - User experience

---

**Last Updated:** April 2024  
**Implementation Version:** 1.0.0  
**Author:** AI Assistant
