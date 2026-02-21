const mongoose = require('mongoose');

const businessClaimSchema = new mongoose.Schema({
  profileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AccessibilityProfile',
    required: true
  },
  
  claimedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  role: {
    type: String,
    enum: ['owner', 'manager', 'staff'],
    required: true
  },
  
  documents: [{
    type: {
      type: String,
      enum: ['business_license', 'government_id', 'utility_bill', 'tax_document']
    },
    url: String,
    publicId: String,  // Cloudinary
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  additionalInfo: {
    position: String,
    phone: String,
    email: String
  },
  
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  
  aiAnalysis: {
    documentVerification: Object,
    confidence: Number,
    recommendedAction: String,
    humanReviewRequired: Boolean
  },
  
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  reviewNotes: String,
  
  createdAt: {
    type: Date,
    default: Date.now
  },
  approvedAt: Date,
  rejectedAt: Date
});

module.exports = mongoose.model('BusinessClaim', businessClaimSchema);
