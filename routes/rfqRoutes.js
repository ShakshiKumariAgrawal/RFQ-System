const express = require('express');
const router = express.Router();
const rfqService = require('../services/rfqService');
const auctionService = require('../services/auctionService');

/**
 * POST /api/rfq/create
 * Create a new RFQ with auction configuration
 */
router.post('/create', async (req, res) => {
  try {
    const rfqData = req.body;

    // Validate required fields
    if (!rfqData.rfq_name || !rfqData.bid_start_time || !rfqData.bid_close_time || !rfqData.forced_close_time) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: rfq_name, bid_start_time, bid_close_time, forced_close_time'
      });
    }

    const result = await rfqService.createRFQ(rfqData);

    res.status(201).json({
      success: true,
      message: 'RFQ created successfully',
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/rfq/all
 * Get all RFQs
 */
router.get('/all', async (req, res) => {
  try {
    const rfqs = await rfqService.getAllRFQs();

    res.status(200).json({
      success: true,
      data: rfqs,
      count: rfqs.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/rfq/:rfq_id
 * Get single RFQ by ID
 */
router.get('/:rfq_id', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const rfq = await rfqService.getRFQById(rfq_id);

    res.status(200).json({
      success: true,
      data: rfq
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/rfq/:rfq_id/summary
 * Get auction summary with bids and activity
 */
router.get('/:rfq_id/summary', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const summary = await auctionService.getAuctionSummary(rfq_id);

    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/rfq/:rfq_id/activity-log
 * Get activity log for an RFQ
 */
router.get('/:rfq_id/activity-log', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const limit = req.query.limit || 100;
    const activityLog = await auctionService.getAuctionActivityLog(rfq_id, limit);

    res.status(200).json({
      success: true,
      data: activityLog,
      count: activityLog.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * PUT /api/rfq/:rfq_id
 * Update RFQ
 */
router.put('/:rfq_id', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const updateData = req.body;

    const rfq = await rfqService.updateRFQ(rfq_id, updateData);

    res.status(200).json({
      success: true,
      message: 'RFQ updated successfully',
      data: rfq
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/rfq/:rfq_id/extend
 * Manually extend RFQ close time (admin only)
 */
router.post('/:rfq_id/extend', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const { minutes } = req.body;

    if (!minutes || minutes <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid extension duration. Must be positive number.'
      });
    }

    const result = await rfqService.extendRFQCloseTime(rfq_id, minutes);

    res.status(200).json({
      success: true,
      message: `RFQ extended by ${minutes} minutes`,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/rfq/:rfq_id/close
 * Manually close RFQ (admin only)
 */
router.post('/:rfq_id/close', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const rfq = await auctionService.closeAuction(rfq_id);

    res.status(200).json({
      success: true,
      message: 'RFQ closed successfully',
      data: rfq
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/rfq/:rfq_id/force-close
 * Force close RFQ (admin only)
 */
router.post('/:rfq_id/force-close', async (req, res) => {
  try {
    const { rfq_id } = req.params;
    const rfq = await auctionService.forceCloseAuction(rfq_id);

    res.status(200).json({
      success: true,
      message: 'RFQ force closed successfully',
      data: rfq
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
