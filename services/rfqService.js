const RFQ = require('../models/rfq');
const AuctionConfig = require('../models/auctionConfig');
const { v4: uuidv4 } = require('uuid');

class RFQService {
  
  /**
   * Create a new RFQ with auction configuration
   */
  async createRFQ(rfqData) {
    try {
      // Validate that forced_close_time > bid_close_time
      if (new Date(rfqData.forced_close_time) <= new Date(rfqData.bid_close_time)) {
        throw new Error('Forced close time must be greater than bid close time');
      }

      // Generate unique RFQ ID
      const rfq_id = `RFQ-${Date.now()}-${uuidv4().substring(0, 8)}`;

      // Create RFQ
      const rfq = new RFQ({
        rfq_id,
        rfq_name: rfqData.rfq_name,
        description: rfqData.description,
        bid_start_time: new Date(rfqData.bid_start_time),
        bid_close_time: new Date(rfqData.bid_close_time),
        forced_close_time: new Date(rfqData.forced_close_time),
        pickup_service_date: new Date(rfqData.pickup_service_date),
        pickup_location: rfqData.pickup_location,
        delivery_location: rfqData.delivery_location,
        created_by: rfqData.created_by || 'admin'
      });

      const savedRFQ = await rfq.save();

      // Create AuctionConfig
      const auctionConfig = new AuctionConfig({
        rfq_id,
        trigger_window: rfqData.trigger_window || 10,
        extension_duration: rfqData.extension_duration || 5,
        extension_trigger_types: rfqData.extension_trigger_types || ['NEW_BID', 'RANK_CHANGE', 'L1_CHANGE'],
        max_extensions: rfqData.max_extensions || 0
      });

      const savedConfig = await auctionConfig.save();

      // Update RFQ with reference to AuctionConfig
      savedRFQ.auction_config_id = savedConfig._id;
      await savedRFQ.save();

      return {
        rfq: savedRFQ,
        auctionConfig: savedConfig
      };
    } catch (error) {
      throw new Error(`Failed to create RFQ: ${error.message}`);
    }
  }

  /**
   * Get all RFQs
   */
  async getAllRFQs() {
    try {
      const rfqs = await RFQ.find()
        .populate('auction_config_id')
        .sort({ created_at: -1 });
      return rfqs;
    } catch (error) {
      throw new Error(`Failed to fetch RFQs: ${error.message}`);
    }
  }

  /**
   * Get single RFQ by ID
   */
  async getRFQById(rfq_id) {
    try {
      const rfq = await RFQ.findOne({ rfq_id })
        .populate('auction_config_id');
      
      if (!rfq) {
        throw new Error('RFQ not found');
      }

      return rfq;
    } catch (error) {
      throw new Error(`Failed to fetch RFQ: ${error.message}`);
    }
  }

  /**
   * Update RFQ
   */
  async updateRFQ(rfq_id, updateData) {
    try {
      // Validate if forced_close_time is being updated
      if (updateData.forced_close_time && updateData.bid_close_time) {
        if (new Date(updateData.forced_close_time) <= new Date(updateData.bid_close_time)) {
          throw new Error('Forced close time must be greater than bid close time');
        }
      }

      const rfq = await RFQ.findOneAndUpdate(
        { rfq_id },
        updateData,
        { new: true }
      ).populate('auction_config_id');

      if (!rfq) {
        throw new Error('RFQ not found');
      }

      return rfq;
    } catch (error) {
      throw new Error(`Failed to update RFQ: ${error.message}`);
    }
  }

  /**
   * Update RFQ status
   */
  async updateRFQStatus(rfq_id, status) {
    try {
      const validStatuses = ['Active', 'Closed', 'Force Closed'];
      if (!validStatuses.includes(status)) {
        throw new Error('Invalid status');
      }

      const rfq = await RFQ.findOneAndUpdate(
        { rfq_id },
        { status, updated_at: new Date() },
        { new: true }
      );

      if (!rfq) {
        throw new Error('RFQ not found');
      }

      return rfq;
    } catch (error) {
      throw new Error(`Failed to update RFQ status: ${error.message}`);
    }
  }

  /**
   * Extend RFQ close time
   */
  async extendRFQCloseTime(rfq_id, extensionMinutes) {
    try {
      const rfq = await RFQ.findOne({ rfq_id });
      
      if (!rfq) {
        throw new Error('RFQ not found');
      }

      const oldCloseTime = new Date(rfq.bid_close_time);
      const newCloseTime = new Date(oldCloseTime.getTime() + extensionMinutes * 60000);
      const forcedCloseTime = new Date(rfq.forced_close_time);

      // Ensure extension doesn't exceed forced close time
      if (newCloseTime > forcedCloseTime) {
        newCloseTime.setTime(forcedCloseTime.getTime());
      }

      rfq.bid_close_time = newCloseTime;
      rfq.is_extended = true;
      rfq.extension_count += 1;
      rfq.updated_at = new Date();

      const updatedRFQ = await rfq.save();

      return {
        rfq: updatedRFQ,
        oldCloseTime,
        newCloseTime
      };
    } catch (error) {
      throw new Error(`Failed to extend RFQ close time: ${error.message}`);
    }
  }

  /**
   * Get RFQ auction configuration
   */
  async getAuctionConfig(rfq_id) {
    try {
      const config = await AuctionConfig.findOne({ rfq_id });
      
      if (!config) {
        throw new Error('Auction configuration not found');
      }

      return config;
    } catch (error) {
      throw new Error(`Failed to fetch auction config: ${error.message}`);
    }
  }

  /**
   * Check if RFQ is in trigger window
   */
  isInTriggerWindow(bid_close_time, trigger_window_minutes) {
    const now = new Date();
    const closeTime = new Date(bid_close_time);
    const windowStart = new Date(closeTime.getTime() - trigger_window_minutes * 60000);

    return now >= windowStart && now < closeTime;
  }

  /**
   * Check if current time has exceeded forced close time
   */
  isForceCloseTime(forced_close_time) {
    return new Date() >= new Date(forced_close_time);
  }
}

module.exports = new RFQService();
