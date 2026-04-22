# RFQ British Auction System - Complete Implementation

## 🎯 Overview

A full-stack RFQ (Request for Quotation) system with British Auction mechanism support. The system enables dynamic bidding with automatic auction extensions based on activity within a trigger window, ensuring competitive and transparent procurement processes.

## 🏗️ Architecture

### System Layers

1. **Frontend Layer (EJS Templates)**
   - Responsive HTML/CSS/JavaScript interfaces
   - Real-time auction updates
   - Interactive bid submission forms
   - Activity log visualization

2. **Backend Layer (Node.js/Express)**
   - RESTful APIs for RFQ and Bid management
   - Business logic services
   - Database operations
   - Cron job for auction monitoring

3. **Business Logic Layer**
   - RFQ Service: Create and manage RFQs
   - Bid Service: Submit and rank bids
   - Auction Service: Monitor and extend auctions
   - Activity Logger: Track all events

4. **Data Layer (MongoDB)**
   - Collections: RFQ, AuctionConfig, Supplier, Bid, ActivityLog
   - Indexes for performance optimization
   - Relationships and referential integrity

5. **Background Jobs**
   - Auction Monitor (Cron): Runs every minute
   - Checks for extensions and force closes

## 🚀 Quick Start

### Prerequisites

- Node.js (v14+)
- MongoDB (local or Atlas)
- npm

### Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure MongoDB Connection**
   Edit `app.js` and update the MongoDB connection string:
   ```javascript
   mongoose.connect('mongodb://localhost:27017/rfq_auction_system', {
     useNewUrlParser: true,
     useUnifiedTopology: true
   });
   ```

3. **Start the Server**
   ```bash
   npm start
   ```
   Or for development with auto-reload:
   ```bash
   npm run dev
   ```

4. **Access the Application**
   - Homepage: `http://localhost:3000`
   - Auctions Listing: `http://localhost:3000/auctions`
   - API Docs: See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)

## 📋 Project Structure

```
new_project/
├── models/
│   ├── rfq.js                  # RFQ schema
│   ├── auctionConfig.js        # Auction configuration schema
│   ├── supplier.js             # Supplier schema
│   ├── bid.js                  # Bid schema
│   └── activityLog.js          # Activity log schema
├── services/
│   ├── rfqService.js           # RFQ management logic
│   ├── bidService.js           # Bid submission and ranking
│   ├── auctionService.js       # Auction monitoring and extension
│   └── activityLogger.js       # Activity logging
├── routes/
│   ├── rfqRoutes.js            # RFQ API endpoints
│   └── bidRoutes.js            # Bid API endpoints
├── views/
│   ├── index.ejs               # Home page
│   ├── read.ejs                # User listing (legacy)
│   └── auctions/
│       ├── listing.ejs         # All auctions page
│       ├── details.ejs         # Auction details page
│       └── bidForm.ejs         # Bid submission form
├── public/
│   ├── stylesheets/
│   │   └── style.css           # Global styles
│   ├── javascripts/            # Frontend JavaScript
│   └── images/                 # Images and assets
├── app.js                      # Express server & middleware setup
├── package.json                # Dependencies
├── DATABASE_SCHEMA.md          # Database design documentation
├── API_DOCUMENTATION.md        # API endpoints reference
└── README.md                   # This file
```

## 🎛️ British Auction Configuration

### Key Parameters

When creating an RFQ, you must specify:

- **Trigger Window** (X minutes): Minutes before closing to monitor activity
- **Extension Duration** (Y minutes): How many minutes to extend when triggered
- **Extension Trigger Types**: What events trigger extensions
  - `NEW_BID`: New bid submitted within trigger window
  - `RANK_CHANGE`: Any bid's ranking changed
  - `L1_CHANGE`: Lowest bidder changed

### Example Configuration

```json
{
  "trigger_window": 10,
  "extension_duration": 5,
  "extension_trigger_types": ["NEW_BID", "RANK_CHANGE", "L1_CHANGE"],
  "max_extensions": 0
}
```

**Flow:**
- If a bid is placed in the last 10 minutes before close time
- AND the extension triggers are active
- THEN the auction extends by 5 minutes
- BUT cannot exceed the forced close time

## 📊 Data Model

### RFQ (Request for Quotation)

```javascript
{
  rfq_id: "RFQ-2024-001",           // Unique identifier
  rfq_name: "IT Equipment Q1 2024",
  status: "Active",                  // Active | Closed | Force Closed
  bid_start_time: Date,
  bid_close_time: Date,              // Can be extended
  forced_close_time: Date,           // Hard deadline
  extension_count: 2,                // Number of extensions applied
  is_extended: true
}
```

### Bid

```javascript
{
  rfq_id: "RFQ-2024-001",
  supplier_id: "SUP-001",
  bid_price: 10000,
  freight_charges: 500,
  total_price: 11000,                // Calculated
  current_rank: 1,                   // L1, L2, L3...
  is_current_l1: true,               // Is lowest bidder
  submitted_at: Date
}
```

### ActivityLog

```javascript
{
  rfq_id: "RFQ-2024-001",
  event_type: "EXTENSION_TRIGGERED", // BID_SUBMITTED | RANK_CHANGED | L1_CHANGED | etc
  extension_reason: "NEW_BID_IN_WINDOW",
  old_close_time: Date,
  new_close_time: Date,
  timestamp: Date
}
```

## 🔄 British Auction Flow

### 1. RFQ Creation
```
POST /api/rfq/create
└─ Creates RFQ with auction configuration
   └─ Stores auction extension settings
      └─ RFQ starts in "Active" status
```

### 2. Bid Submission
```
POST /api/bid/submit
├─ Validates bid data
├─ Calculates total price
├─ Updates bid rankings
└─ Triggers extension check (if in trigger window)
   ├─ NEW_BID trigger: Any new bid in last X minutes?
   ├─ RANK_CHANGE trigger: Did rankings change?
   └─ L1_CHANGE trigger: Did lowest bidder change?
      └─ If triggered: Extend by Y minutes
         └─ Cannot exceed forced_close_time
```

### 3. Ranking Update
```
After each bid submission:
├─ Sort all active bids by total_price
├─ Assign ranks: L1 (lowest), L2, L3...
├─ Mark L1 bidder as is_current_l1=true
└─ Log any rank changes in ActivityLog
```

### 4. Auction Monitoring (Cron Job)
```
Every 1 minute:
├─ Find all Active auctions
├─ Check if bid_close_time <= now
│  └─ Set status to "Closed"
├─ Check if forced_close_time <= now
│  └─ Set status to "Force Closed"
└─ Log closure events
```

## 🔌 API Endpoints

### RFQ Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/rfq/create` | Create new RFQ |
| GET | `/api/rfq/all` | Get all RFQs |
| GET | `/api/rfq/:rfq_id` | Get single RFQ |
| GET | `/api/rfq/:rfq_id/summary` | Get auction summary with bids |
| GET | `/api/rfq/:rfq_id/activity-log` | Get activity log |
| PUT | `/api/rfq/:rfq_id` | Update RFQ |
| POST | `/api/rfq/:rfq_id/extend` | Manually extend (admin) |
| POST | `/api/rfq/:rfq_id/close` | Manually close (admin) |
| POST | `/api/rfq/:rfq_id/force-close` | Force close (admin) |

### Bid Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/bid/submit` | Submit new bid |
| GET | `/api/bid/rfq/:rfq_id` | Get all bids for RFQ |
| GET | `/api/bid/rfq/:rfq_id/top/:limit` | Get top N bids |
| GET | `/api/bid/rfq/:rfq_id/l1` | Get L1 (lowest) bid |
| GET | `/api/bid/:bid_id` | Get bid details |
| GET | `/api/bid/supplier/:rfq_id/:supplier_id` | Get supplier's bids |
| POST | `/api/bid/:bid_id/withdraw` | Withdraw a bid |

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for detailed endpoint specifications.

## 🖥️ Frontend Pages

### Home Page (`/`)
- System overview
- Quick links to auctions
- Feature highlights

### Auctions Listing (`/auctions`)
- List all RFQs with status
- Filter by status (Active, Closed, Force Closed)
- Show time remaining and lowest bid
- Auto-refresh every 10 seconds

### Auction Details (`/auction/:rfq_id`)
- Full RFQ and auction configuration
- L1 (lowest) bid highlight
- All bids table with ranking
- Activity log with real-time updates
- Time remaining countdown

### Bid Submission (`/auction/:rfq_id/bid`)
- Form with all bid fields
- Real-time price calculation
- Validation before submission
- Success/error messages
- Time remaining alert

## 🗄️ Database

### Collections

1. **rfqs**: RFQ master records
2. **auction_configs**: British Auction settings
3. **suppliers**: Vendor/supplier information
4. **bids**: Bid submissions
5. **activity_logs**: Audit trail

### Key Indexes

```javascript
// For fast queries
db.rfqs.createIndex({ rfq_id: 1 }, { unique: true });
db.bids.createIndex({ rfq_id: 1, total_price: 1 });
db.activity_logs.createIndex({ rfq_id: 1, timestamp: -1 });
```

## ⚙️ Configuration

### Environment Variables (Optional)

Create a `.env` file:
```
MONGODB_URI=mongodb://localhost:27017/rfq_auction_system
PORT=3000
NODE_ENV=development
```

### British Auction Parameters (Per RFQ)

Configurable per RFQ creation:
- `trigger_window`: 1-60 minutes (default: 10)
- `extension_duration`: 1-120 minutes (default: 5)
- `max_extensions`: 0 (unlimited) or positive number
- `extension_trigger_types`: Array of ["NEW_BID", "RANK_CHANGE", "L1_CHANGE"]

## 🧪 Testing

### Manual Testing with cURL

**Create RFQ:**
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

**Submit Bid:**
```bash
curl -X POST http://localhost:3000/api/bid/submit \
  -H "Content-Type: application/json" \
  -d '{
    "rfq_id": "RFQ-XXXXXXXXX",
    "supplier_id": "SUP-001",
    "bid_price": 10000,
    "freight_charges": 500,
    "transit_time": 5,
    "payment_terms": "Net 30"
  }'
```

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Verify MongoDB is running: `mongod --version`
- Check connection string in `app.js`
- Ensure database exists or is auto-created

### Cron Job Not Running
- Check Node.js console for any errors
- Verify `node-cron` package is installed
- Check server logs for "Auction monitor started"

### Bids Not Extending
- Verify `trigger_window` and `extension_duration` are set
- Check `extension_trigger_types` includes desired triggers
- Verify current time is within trigger window
- Check ActivityLog for extension events

## 📈 Performance Optimization

### Indexes Used
- `rfqs.rfq_id`: Fast RFQ lookup
- `bids.rfq_id + total_price`: Efficient ranking queries
- `activity_logs.rfq_id + timestamp`: Quick activity retrieval

### Query Optimization
- Use indexed fields in WHERE clauses
- Limit results with pagination (future enhancement)
- Cache auction config in memory (future enhancement)

## 🔐 Security Considerations

### Current Implementation
- Input validation on all forms
- MongoDB injection prevention via Mongoose
- CORS could be added for API protection

### Future Enhancements
- User authentication and authorization
- Role-based access control (admin, supplier, buyer)
- API key authentication
- Rate limiting
- Data encryption for sensitive fields

## 📝 Logging & Monitoring

### Activity Log Events
- `BID_SUBMITTED`: New bid created
- `EXTENSION_TRIGGERED`: Auction extended
- `RANK_CHANGED`: Bid ranking changed
- `L1_CHANGED`: New lowest bidder
- `AUCTION_FORCE_CLOSED`: Forced close time reached

### Logs Location
- Console output for cron jobs
- MongoDB `activity_logs` collection for permanent records
- Frontend activity log on auction details page

## 🚢 Deployment

### Prerequisites
- Node.js hosting (Heroku, AWS, Azure, etc.)
- MongoDB Atlas or self-hosted MongoDB
- Environment variables configured

### Deployment Checklist
- [ ] Update MongoDB connection to production
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS if needed
- [ ] Enable HTTPS
- [ ] Set up monitoring and alerts
- [ ] Configure backup strategy for MongoDB

## 📚 Documentation

- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) - Detailed database design
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) - Complete API reference

## 🤝 Contributing

Refer to CONTRIBUTING.md for development guidelines.

## 📄 License

This project is licensed under the MIT License.

## 📞 Support

For issues or questions:
1. Check [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
2. Review console logs and MongoDB activity logs
3. Open an issue with detailed error information

---

**Last Updated:** April 2024
**Version:** 1.0.0
**Status:** Production Ready
