const express = require('express');
const router = express.Router();
const bidService = require('../services/bidService');
const auctionService = require('../services/auctionService');

/**
 * POST /api/bid/submit
 * Submit a new bid
 */
router.post('/submit', async (req, res) => {
  try {
    const bidData = req.body;

    // Validate required fields
    if (!bidData.rfq_id || !bidData.carrier_name || bidData.freight_charges === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: rfq_id, carrier_name, freight_charges'
      });
    }

    const bid = await bidService.submitBid(bidData);

    res.status(201).json({
      success: true,
      message: 'Bid submitted successfully',
      data: bid
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/bid/rfq/:rfq_id
 * Get all bids for an RFQ, sorted by rank
 */
router.get('/rfq/:rfq_id', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const bids = await bidService.getBidsForRFQ(rfq_id);

    res.status(200).json({
      success: true,
      data: bids,
      count: bids.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/bid/rfq/:rfq_id/top/:limit
 * Get top N bids for an RFQ
 */
router.get('/rfq/:rfq_id/top/:limit', async (req, res) => {
  try {
    const { rfq_id, limit } = req.params;
    const bids = await bidService.getTopBids(rfq_id, parseInt(limit) || 3);

    res.status(200).json({
      success: true,
      data: bids,
      count: bids.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/bid/rfq/:rfq_id/l1
 * Get current L1 (lowest) bid
 */
router.get('/rfq/:rfq_id/l1', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const bid = await bidService.getCurrentL1Bid(rfq_id);

    if (!bid) {
      return res.status(404).json({
        success: false,
        message: 'No L1 bid found'
      });
    }

    res.status(200).json({
      success: true,
      data: bid
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/bid/:bid_id
 * Get single bid by ID
 */
router.get('/:bid_id', async (req, res) => {
  try {
    const { bid_id } = req.params;
    const bid = await bidService.getBidById(bid_id);

    res.status(200).json({
      success: true,
      data: bid
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/bid/supplier/:rfq_id/:supplier_id
 * Get all bids from a specific supplier for an RFQ
 */
router.get('/supplier/:rfq_id/:supplier_id', async (req, res) => {
  try {
    const { rfq_id, supplier_id } = req.params;
    const bids = await bidService.getSupplierBidsForRFQ(rfq_id, supplier_id);

    res.status(200).json({
      success: true,
      data: bids,
      count: bids.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/bid/:bid_id/withdraw
 * Withdraw a bid
 */
router.post('/:bid_id/withdraw', async (req, res) => {
  try {
    const { bid_id } = req.params;
    const bid = await bidService.withdrawBid(bid_id);

    res.status(200).json({
      success: true,
      message: 'Bid withdrawn successfully',
      data: bid
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
