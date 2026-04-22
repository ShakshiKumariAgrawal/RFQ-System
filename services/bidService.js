const Bid = require('../models/bid');
const ActivityLog = require('../models/activityLog');
const AuctionService = require('./auctionService');

class BidService {
  
  /**
   * Submit a new bid
   */
  async submitBid(bidData) {
    try {
      // Calculate total price (freight + origin + destination, no base bid price)
      const total_price = 
        (bidData.freight_charges || 0) + 
        (bidData.origin_charges || 0) + 
        (bidData.destination_charges || 0);

      // Create bid
      const bid = new Bid({
        rfq_id: bidData.rfq_id,
        carrier_name: bidData.carrier_name,
        freight_charges: bidData.freight_charges || 0,
        origin_charges: bidData.origin_charges || 0,
        destination_charges: bidData.destination_charges || 0,
        total_price,
        transit_time: bidData.transit_time,
        quote_validity: bidData.quote_validity
      });

      const savedBid = await bid.save();

      // Update rankings
      const { oldRankings, newRankings } = await this.updateBidRankings(bidData.rfq_id);

      // Log the bid submission
      await ActivityLog.create({
        rfq_id: bidData.rfq_id,
        event_type: 'BID_SUBMITTED',
        carrier_name: bidData.carrier_name,
        bid_id: savedBid._id,
        details: `Bid submitted with total price: ${total_price}`,
        timestamp: new Date()
      });

      // Check for rank changes and trigger extension if needed
      const rankChanges = this.detectRankChanges(oldRankings, newRankings);
      if (rankChanges.hasRankChange || rankChanges.l1Changed) {
        await AuctionService.checkAndTriggerExtension(
          bidData.rfq_id,
          rankChanges,
          bidData.carrier_name
        );
      } else {
        // Even if rank didn't change, check if new bid in window triggers extension
        await AuctionService.checkAndTriggerExtension(
          bidData.rfq_id,
          { newBidInWindow: true },
          bidData.carrier_name
        );
      }

      return savedBid;
    } catch (error) {
      throw new Error(`Failed to submit bid: ${error.message}`);
    }
  }

  /**
   * Get all bids for an RFQ, sorted by rank
   */
  async getBidsForRFQ(rfq_id) {
    try {
      const bids = await Bid.find({ rfq_id, bid_status: 'Active' })
        .sort({ total_price: 1 });
      
      return bids;
    } catch (error) {
      throw new Error(`Failed to fetch bids: ${error.message}`);
    }
  }

  /**
   * Get bid by ID
   */
  async getBidById(bid_id) {
    try {
      const bid = await Bid.findById(bid_id);
      
      if (!bid) {
        throw new Error('Bid not found');
      }

      return bid;
    } catch (error) {
      throw new Error(`Failed to fetch bid: ${error.message}`);
    }
  }

  /**
   * Get all bids for a supplier in an RFQ
   */
  async getSupplierBidsForRFQ(rfq_id, supplier_id) {
    try {
      const bids = await Bid.find({ rfq_id, supplier_id });
      return bids;
    } catch (error) {
      throw new Error(`Failed to fetch supplier bids: ${error.message}`);
    }
  }

  /**
   * Update bid rankings after new bid submission
   * Returns old and new rankings for comparison
   */
  async updateBidRankings(rfq_id) {
    try {
      // Get old rankings
      const oldBids = await Bid.find({ rfq_id, bid_status: 'Active' });
      const oldRankings = {};
      oldBids.forEach(bid => {
        oldRankings[bid._id.toString()] = {
          current_rank: bid.current_rank,
          is_current_l1: bid.is_current_l1,
          total_price: bid.total_price,
          supplier_id: bid.supplier_id
        };
      });

      // Get all active bids sorted by price
      const sortedBids = await Bid.find({ rfq_id, bid_status: 'Active' })
        .sort({ total_price: 1 });

      // Assign new rankings
      let newRankings = {};
      const updatePromises = [];

      sortedBids.forEach((bid, index) => {
        const newRank = index + 1;
        const rankIndex = `L${newRank}`;
        const is_current_l1 = (newRank === 1);

        newRankings[bid._id.toString()] = {
          current_rank: newRank,
          rank_index: rankIndex,
          is_current_l1,
          total_price: bid.total_price,
          supplier_id: bid.supplier_id
        };

        updatePromises.push(
          Bid.findByIdAndUpdate(
            bid._id,
            {
              current_rank: newRank,
              rank_index: rankIndex,
              is_current_l1,
              updated_at: new Date()
            }
          )
        );
      });

      await Promise.all(updatePromises);

      return { oldRankings, newRankings };
    } catch (error) {
      throw new Error(`Failed to update bid rankings: ${error.message}`);
    }
  }

  /**
   * Detect rank changes between old and new rankings
   */
  detectRankChanges(oldRankings, newRankings) {
    let hasRankChange = false;
    let l1Changed = false;
    let oldL1 = null;
    let newL1 = null;

    // Find old L1
    for (const [bidId, rankInfo] of Object.entries(oldRankings)) {
      if (rankInfo.is_current_l1) {
        oldL1 = rankInfo;
        break;
      }
    }

    // Find new L1
    for (const [bidId, rankInfo] of Object.entries(newRankings)) {
      if (rankInfo.is_current_l1) {
        newL1 = rankInfo;
        break;
      }
    }

    // Check if L1 changed
    if (oldL1 && newL1) {
      if (oldL1.supplier_id !== newL1.supplier_id || oldL1.total_price !== newL1.total_price) {
        l1Changed = true;
        hasRankChange = true;
      }
    }

    // Check for any rank changes
    for (const [bidId, oldRank] of Object.entries(oldRankings)) {
      if (newRankings[bidId]) {
        if (oldRank.current_rank !== newRankings[bidId].current_rank) {
          hasRankChange = true;
        }
      }
    }

    return {
      hasRankChange,
      l1Changed,
      oldL1,
      newL1
    };
  }

  /**
   * Withdraw a bid
   */
  async withdrawBid(bid_id) {
    try {
      const bid = await Bid.findByIdAndUpdate(
        bid_id,
        { bid_status: 'Withdrawn', updated_at: new Date() },
        { new: true }
      );

      if (!bid) {
        throw new Error('Bid not found');
      }

      // Update rankings after withdrawal
      await this.updateBidRankings(bid.rfq_id);

      // Log the withdrawal
      await ActivityLog.create({
        rfq_id: bid.rfq_id,
        event_type: 'BID_WITHDRAWN',
        supplier_id: bid.supplier_id,
        bid_id: bid._id,
        details: 'Bid withdrawn',
        timestamp: new Date()
      });

      return bid;
    } catch (error) {
      throw new Error(`Failed to withdraw bid: ${error.message}`);
    }
  }

  /**
   * Get top N bids (L1, L2, L3, etc.)
   */
  async getTopBids(rfq_id, limit = 3) {
    try {
      const bids = await Bid.find({ rfq_id, bid_status: 'Active' })
        .sort({ total_price: 1 })
        .limit(limit);
      
      return bids;
    } catch (error) {
      throw new Error(`Failed to fetch top bids: ${error.message}`);
    }
  }

  /**
   * Get current L1 (lowest) bid
   */
  async getCurrentL1Bid(rfq_id) {
    try {
      const bid = await Bid.findOne({ 
        rfq_id, 
        bid_status: 'Active',
        is_current_l1: true 
      });
      
      return bid;
    } catch (error) {
      throw new Error(`Failed to fetch L1 bid: ${error.message}`);
    }
  }
}

module.exports = new BidService();
