const ActivityLog = require('../models/activityLog');

class ActivityLogger {
  
  /**
   * Log a bid submission event
   */
  async logBidSubmission(rfq_id, supplier_id, bid_id, bidDetails) {
    try {
      await ActivityLog.create({
        rfq_id,
        event_type: 'BID_SUBMITTED',
        supplier_id,
        bid_id,
        details: `Bid submitted - Price: ${bidDetails.total_price}, Supplier: ${bidDetails.supplier_id}`,
        timestamp: new Date()
      });
    } catch (error) {
      console.error(`Failed to log bid submission: ${error.message}`);
    }
  }

  /**
   * Log rank change event
   */
  async logRankChange(rfq_id, supplier_id, oldRank, newRank) {
    try {
      await ActivityLog.create({
        rfq_id,
        event_type: 'RANK_CHANGED',
        supplier_id,
        old_rank: oldRank,
        new_rank: newRank,
        details: `Rank changed from L${oldRank} to L${newRank}`,
        timestamp: new Date()
      });
    } catch (error) {
      console.error(`Failed to log rank change: ${error.message}`);
    }
  }

  /**
   * Log L1 change event
   */
  async logL1Change(rfq_id, oldL1, newL1) {
    try {
      await ActivityLog.create({
        rfq_id,
        event_type: 'L1_CHANGED',
        old_l1_supplier_id: oldL1.supplier_id,
        old_l1_price: oldL1.total_price,
        new_l1_supplier_id: newL1.supplier_id,
        new_l1_price: newL1.total_price,
        details: `L1 (lowest bidder) changed from ${oldL1.supplier_id} (${oldL1.total_price}) to ${newL1.supplier_id} (${newL1.total_price})`,
        timestamp: new Date()
      });
    } catch (error) {
      console.error(`Failed to log L1 change: ${error.message}`);
    }
  }

  /**
   * Log extension event
   */
  async logExtension(rfq_id, extensionReason, oldCloseTime, newCloseTime, extensionCount) {
    try {
      await ActivityLog.create({
        rfq_id,
        event_type: 'EXTENSION_TRIGGERED',
        extension_reason: extensionReason,
        old_close_time: oldCloseTime,
        new_close_time: newCloseTime,
        extension_count: extensionCount,
        details: `Auction extended due to ${extensionReason}. New close time: ${newCloseTime}`,
        timestamp: new Date()
      });
    } catch (error) {
      console.error(`Failed to log extension: ${error.message}`);
    }
  }

  /**
   * Log auction force close event
   */
  async logForcedClose(rfq_id, reason = 'Forced close time reached') {
    try {
      await ActivityLog.create({
        rfq_id,
        event_type: 'AUCTION_FORCE_CLOSED',
        details: reason,
        timestamp: new Date()
      });
    } catch (error) {
      console.error(`Failed to log forced close: ${error.message}`);
    }
  }

  /**
   * Get all activities for an RFQ
   */
  async getActivities(rfq_id, limit = 100, eventType = null) {
    try {
      const query = { rfq_id };
      if (eventType) {
        query.event_type = eventType;
      }

      const activities = await ActivityLog.find(query)
        .sort({ timestamp: -1 })
        .limit(limit);

      return activities;
    } catch (error) {
      throw new Error(`Failed to fetch activities: ${error.message}`);
    }
  }

  /**
   * Get activity statistics for an RFQ
   */
  async getActivityStats(rfq_id) {
    try {
      const stats = await ActivityLog.aggregate([
        { $match: { rfq_id } },
        {
          $group: {
            _id: '$event_type',
            count: { $sum: 1 }
          }
        }
      ]);

      return stats;
    } catch (error) {
      throw new Error(`Failed to fetch activity stats: ${error.message}`);
    }
  }
}

module.exports = new ActivityLogger();
