const RFQ = require('../models/rfq');
const AuctionConfig = require('../models/auctionConfig');
const ActivityLog = require('../models/activityLog');
const Bid = require('../models/bid');
const RFQService = require('./rfqService');

class AuctionService {
  
  /**
   * Check and trigger extension based on activity
   * This is the core British Auction logic
   */
  async checkAndTriggerExtension(rfq_id, changeData, triggeredBySupplier = null) {
    try {
      const rfq = await RFQ.findOne({ rfq_id });
      const config = await AuctionConfig.findOne({ rfq_id });

      if (!rfq || !config) {
        throw new Error('RFQ or AuctionConfig not found');
      }

      // Check if auction is still active
      if (rfq.status !== 'Active') {
        return null;
      }

      // Check if we're in the trigger window
      const isInWindow = RFQService.isInTriggerWindow(
        rfq.bid_close_time,
        config.trigger_window
      );

      if (!isInWindow) {
        return null;
      }

      // Determine if extension should trigger
      let shouldTrigger = false;
      let triggerReason = null;

      // Check for NEW_BID trigger
      if (changeData.newBidInWindow && config.extension_trigger_types.includes('NEW_BID')) {
        shouldTrigger = true;
        triggerReason = 'NEW_BID_IN_WINDOW';
      }

      // Check for RANK_CHANGE trigger
      if (changeData.hasRankChange && config.extension_trigger_types.includes('RANK_CHANGE')) {
        shouldTrigger = true;
        triggerReason = 'RANK_CHANGED';
      }

      // Check for L1_CHANGE trigger
      if (changeData.l1Changed && config.extension_trigger_types.includes('L1_CHANGE')) {
        shouldTrigger = true;
        triggerReason = 'L1_CHANGED';
      }

      // If extension should trigger, apply it
      if (shouldTrigger) {
        return await this.applyExtension(
          rfq_id,
          config.extension_duration,
          triggerReason,
          changeData,
          triggeredBySupplier
        );
      }

      return null;
    } catch (error) {
      console.error(`Error in checkAndTriggerExtension: ${error.message}`);
      throw error;
    }
  }

  /**
   * Apply extension to the auction
   */
  async applyExtension(rfq_id, extensionMinutes, triggerReason, changeData, triggeredBySupplier) {
    try {
      const rfq = await RFQ.findOne({ rfq_id });
      const config = await AuctionConfig.findOne({ rfq_id });

      if (!rfq) {
        throw new Error('RFQ not found');
      }

      // Check max extensions limit
      if (config.max_extensions > 0 && rfq.extension_count >= config.max_extensions) {
        console.log(`Max extensions reached for RFQ: ${rfq_id}`);
        return null;
      }

      const oldCloseTime = new Date(rfq.bid_close_time);
      const newCloseTime = new Date(oldCloseTime.getTime() + extensionMinutes * 60000);
      const forcedCloseTime = new Date(rfq.forced_close_time);

      // Ensure extension doesn't exceed forced close time
      if (newCloseTime > forcedCloseTime) {
        newCloseTime.setTime(forcedCloseTime.getTime());
      }

      // Update RFQ
      rfq.bid_close_time = newCloseTime;
      rfq.is_extended = true;
      rfq.extension_count += 1;
      rfq.updated_at = new Date();

      const updatedRFQ = await rfq.save();

      // Log the extension
      const logData = {
        rfq_id,
        event_type: 'EXTENSION_TRIGGERED',
        supplier_id: triggeredBySupplier,
        extension_reason: triggerReason,
        old_close_time: oldCloseTime,
        new_close_time: newCloseTime,
        extension_count: rfq.extension_count,
        details: `Auction extended by ${extensionMinutes} minutes due to ${triggerReason}`,
        timestamp: new Date()
      };

      // Add L1 change details if applicable
      if (changeData.oldL1) {
        logData.old_l1_supplier_id = changeData.oldL1.supplier_id;
        logData.old_l1_price = changeData.oldL1.total_price;
      }
      if (changeData.newL1) {
        logData.new_l1_supplier_id = changeData.newL1.supplier_id;
        logData.new_l1_price = changeData.newL1.total_price;
      }

      await ActivityLog.create(logData);

      return {
        rfq: updatedRFQ,
        extension: {
          oldCloseTime,
          newCloseTime,
          extensionMinutes,
          triggerReason,
          extensionCount: rfq.extension_count
        }
      };
    } catch (error) {
      console.error(`Error in applyExtension: ${error.message}`);
      throw error;
    }
  }

  /**
   * Monitor auctions and handle force closing
   * This should be called by a cron job
   */
  async monitorAuctions() {
    try {
      const now = new Date();

      // Find all active auctions
      const activeAuctions = await RFQ.find({ status: 'Active' });

      for (const rfq of activeAuctions) {
        // Check if auction time has expired
        if (now >= new Date(rfq.forced_close_time)) {
          // Force close the auction
          await this.forceCloseAuction(rfq.rfq_id);
        } else if (now >= new Date(rfq.bid_close_time)) {
          // Bid close time reached but not forced close time
          await this.closeAuction(rfq.rfq_id);
        }
      }

      console.log(`Auction monitor completed at ${now}`);
    } catch (error) {
      console.error(`Error in monitorAuctions: ${error.message}`);
    }
  }

  /**
   * Close auction when bid close time is reached
   */
  async closeAuction(rfq_id) {
    try {
      const rfq = await RFQ.findOneAndUpdate(
        { rfq_id, status: 'Active' },
        { status: 'Closed', updated_at: new Date() },
        { new: true }
      );

      if (rfq) {
        await ActivityLog.create({
          rfq_id,
          event_type: 'AUCTION_FORCE_CLOSED',
          details: 'Auction closed when bid close time reached',
          timestamp: new Date()
        });
      }

      return rfq;
    } catch (error) {
      console.error(`Error in closeAuction: ${error.message}`);
      throw error;
    }
  }

  /**
   * Force close auction when forced close time is reached
   */
  async forceCloseAuction(rfq_id) {
    try {
      const rfq = await RFQ.findOneAndUpdate(
        { rfq_id, status: 'Active' },
        { status: 'Force Closed', updated_at: new Date() },
        { new: true }
      );

      if (rfq) {
        await ActivityLog.create({
          rfq_id,
          event_type: 'AUCTION_FORCE_CLOSED',
          details: 'Auction force closed when forced close time reached',
          timestamp: new Date()
        });

        console.log(`Auction ${rfq_id} force closed at ${new Date()}`);
      }

      return rfq;
    } catch (error) {
      console.error(`Error in forceCloseAuction: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get auction activity log
   */
  async getAuctionActivityLog(rfq_id, limit = 100) {
    try {
      const activities = await ActivityLog.find({ rfq_id })
        .sort({ timestamp: -1 })
        .limit(limit);

      return activities;
    } catch (error) {
      throw new Error(`Failed to fetch activity log: ${error.message}`);
    }
  }

  /**
   * Get auction summary
   */
  async getAuctionSummary(rfq_id) {
    try {
      const rfq = await RFQ.findOne({ rfq_id }).populate('auction_config_id');
      const bids = await Bid.find({ rfq_id, bid_status: 'Active' }).sort({ total_price: 1 });
      const activityLog = await this.getAuctionActivityLog(rfq_id, 50);

      if (!rfq) {
        throw new Error('RFQ not found');
      }

      if (!rfq.auction_config_id) {
        throw new Error('Auction configuration not found for this RFQ');
      }

      // Calculate rank for each bid
      const bidsWithRank = bids.map((bid, index) => {
        bid.rank_index = index + 1;
        bid.is_current_l1 = index === 0;
        return bid;
      });
      
      const l1Bid = bidsWithRank.length > 0 ? bidsWithRank[0] : null;

      return {
        rfq,
        bids: bidsWithRank,
        activityLog
      };
    } catch (error) {
      throw new Error(`Failed to fetch auction summary: ${error.message}`);
    }
  }

  /**
   * Check time until forced close
   */
  getTimeUntilForceClose(rfq) {
    return new Date(rfq.forced_close_time) - new Date();
  }

  /**
   * Check time until bid close
   */
  getTimeUntilClose(rfq) {
    return new Date(rfq.bid_close_time) - new Date();
  }
}

module.exports = new AuctionService();
