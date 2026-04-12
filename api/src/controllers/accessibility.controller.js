'use strict';

const accessibilityService = require('../services/accessibility.service');
const AppError = require('../utils/AppError');

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

/**
 * Wraps an async service call. On AppError, returns the matching HTTP status.
 * On any other error, returns 500. Keeps every action handler to ~5 lines.
 */
const handle = (fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (err) {
        const status = err instanceof AppError ? err.statusCode : 500;
        const message = err instanceof AppError ? err.message : 'Internal server error';
        // Attach extra data (e.g. existingProfile) when the service provides it
        res.status(status).json({
            success: false,
            message,
            ...(err.data && { data: err.data }),
            error: err.message,
        });
    }
};

// ─────────────────────────────────────────────
// SEARCH OSM
// ─────────────────────────────────────────────

exports.searchOSMLocations = handle(async (req, res) => {
    const { q, country } = req.query;
    const result = await accessibilityService.searchOSMLocations(q, country);
    res.status(200).json({ success: true, message: 'Search successful', data: result });
});

// ─────────────────────────────────────────────
// PROFILE CRUD
// ─────────────────────────────────────────────

exports.createAccessibilityProfile = handle(async (req, res) => {
    const profile = await accessibilityService.createAccessibilityProfile(req.body, req.user._id);
    res.status(201).json({ success: true, message: 'Accessibility profile created successfully', data: profile });
});

exports.getAccessibilityProfile = handle(async (req, res) => {
    const profile = await accessibilityService.getAccessibilityProfile(req.params.id);
    res.status(200).json({ success: true, message: 'Profile retrieved successfully', data: profile });
});

exports.updateAccessibilityInfo = handle(async (req, res) => {
    const profile = await accessibilityService.updateAccessibilityInfo(req.params.id, req.body, req.user);
    res.status(200).json({ success: true, message: 'Accessibility information updated successfully', data: profile });
});

// ─────────────────────────────────────────────
// COMMUNITY VERIFICATION
// ─────────────────────────────────────────────

exports.verifyProfile = handle(async (req, res) => {
    const result = await accessibilityService.verifyProfile(req.params.id, req.user._id);
    res.status(200).json({ success: true, message: result.message, data: result });
});

exports.getVerificationStatus = handle(async (req, res) => {
    const data = await accessibilityService.getVerificationStatus(req.params.id);
    res.status(200).json({ success: true, data });
});

// ─────────────────────────────────────────────
// BUSINESS CLAIMS
// ─────────────────────────────────────────────

exports.claimBusiness = handle(async (req, res) => {
    const result = await accessibilityService.claimBusiness(req.params.id, req.body, req.user._id);
    res.status(201).json({ success: true, ...result });
});

exports.getMyClaims = handle(async (req, res) => {
    const claims = await accessibilityService.getMyClaims(req.user._id);
    res.status(200).json({ success: true, count: claims.length, data: claims });
});

exports.getBusinessDashboard = handle(async (req, res) => {
    const data = await accessibilityService.getBusinessDashboard(req.user._id);
    res.status(200).json({ success: true, data });
});

exports.getMyBusinesses = handle(async (req, res) => {
    const businesses = await accessibilityService.getMyBusinesses(req.user._id);
    res.status(200).json({ success: true, count: businesses.length, data: businesses });
});

// ─────────────────────────────────────────────
// ADMIN — CLAIMS
// ─────────────────────────────────────────────

exports.getPendingClaims = handle(async (req, res) => {
    const claims = await accessibilityService.getPendingClaims(req.user.role);
    res.status(200).json({ success: true, count: claims.length, data: claims });
});

exports.reviewClaim = handle(async (req, res) => {
    const claim = await accessibilityService.reviewClaim(req.params.claimId, req.body, req.user);
    res.status(200).json({ success: true, message: `Claim successfully ${req.body.status}`, data: claim });
});

// ─────────────────────────────────────────────
// ADMIN — PROFILES
// ─────────────────────────────────────────────

exports.getAllProfiles = handle(async (req, res) => {
    const result = await accessibilityService.getAllProfiles(req.query);
    res.status(200).json({ success: true, ...result });
});

exports.deleteProfile = handle(async (req, res) => {
    const result = await accessibilityService.deleteProfile(req.params.id);
    res.status(200).json({ success: true, ...result });
});
