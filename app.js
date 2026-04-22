const express = require('express');
const app = express();
const path = require('path');
const mongoose = require('mongoose');
const cron = require('node-cron');
const auctionService = require('./services/auctionService');
const rfqService = require('./services/rfqService');

// Routes
const rfqRoutes = require('./routes/rfqRoutes');
const bidRoutes = require('./routes/bidRoutes');

// MongoDB Connection
mongoose.connect('mongodb://127.0.0.1:27017/testapp1')
  .then(() => {
    console.log('✅ Connected to MongoDB');
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
  });

// View Engine
app.set('view engine', 'ejs');

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/rfq', rfqRoutes);
app.use('/api/bid', bidRoutes);

// Frontend Pages
app.get('/', (req, res) => {
  res.render("index");
});

app.get('/auctions', async (req, res) => {
  res.render("auctions/listing");
});

app.get('/auction/:rfq_id', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    res.render("auctions/details", { rfq_id });
  } catch (error) {
    res.status(500).render("error", { error: error.message });
  }
});

app.get('/auction/:rfq_id/bid', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    res.render("auctions/bidForm", { rfq_id });
  } catch (error) {
    res.status(500).render("error", { error: error.message });
  }
});

app.get('/create-rfq', (req, res) => {
  res.render("create-rfq");
});

app.post('/create-rfq', async (req, res) => {
  try {
    const rfqData = req.body;

    // Validate required fields
    if (!rfqData.rfq_name || !rfqData.bid_start_time || !rfqData.bid_close_time || !rfqData.forced_close_time) {
      return res.status(400).render("create-rfq", { 
        error: 'Missing required fields: rfq_name, bid_start_time, bid_close_time, forced_close_time',
        formData: rfqData 
      });
    }

    const result = await rfqService.createRFQ(rfqData);

    res.redirect('/auctions?success=RFQ created successfully');
  } catch (error) {
    res.status(500).render("create-rfq", { 
      error: error.message,
      formData: req.body 
    });
  }
});

/**
 * Cron Job: Monitor auctions every minute
 * - Check for auctions that need to be closed
 * - Check for auctions that need to be force closed
 */
cron.schedule('* * * * *', async () => {
  try {
    await auctionService.monitorAuctions();
  } catch (error) {
    console.error('Error in auction monitor cron job:', error);
  }
});

console.log('Auction monitor cron job started - runs every minute');

app.listen(3000, () => {
  console.log('Server running on port 3000');
  console.log('API endpoints:');
  console.log('  POST   /api/rfq/create');
  console.log('  GET    /api/rfq/all');
  console.log('  GET    /api/rfq/:rfq_id');
  console.log('  GET    /api/rfq/:rfq_id/summary');
  console.log('  POST   /api/bid/submit');
  console.log('  GET    /api/bid/rfq/:rfq_id');
  console.log('  GET    /api/bid/rfq/:rfq_id/l1');
  console.log('\nFrontend pages:');
  console.log('  GET    / (home)');
  console.log('  GET    /auctions (listing)');
  console.log('  GET    /auction/:rfq_id (details)');
  console.log('  GET    /auction/:rfq_id/bid (bid form)');
});