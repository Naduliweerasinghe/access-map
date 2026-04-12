'use strict';

const sharp = require('sharp');

const KEYWORD_TAGS = [
    { keys: ['ramp', 'slope'], tag: 'ramp' },
    { keys: ['elevator', 'lift'], tag: 'elevator' },
    { keys: ['restroom', 'toilet'], tag: 'accessible_restroom' },
    { keys: ['parking'], tag: 'accessible_parking' },
    { keys: ['door', 'entrance'], tag: 'wide_entrance' },
    { keys: ['braille'], tag: 'braille_signage' },
    { keys: ['tactile'], tag: 'tactile_paving' }
];

const toUnique = (list) => [...new Set(list.filter(Boolean))];

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const analyzePhotoBuffer = async (buffer, meta = {}) => {
    if (!buffer || !Buffer.isBuffer(buffer)) {
        throw new Error('A valid image buffer is required for analysis');
    }

    let metadata = null;
    let stats = null;

    try {
        const image = sharp(buffer, { failOn: 'none' });
        [metadata, stats] = await Promise.all([image.metadata(), image.stats()]);
    } catch (_) {
        const fallbackTags = [];
        const lowercaseName = String(meta.filename || '').toLowerCase();
        KEYWORD_TAGS.forEach(({ keys, tag }) => {
            if (keys.some((word) => lowercaseName.includes(word))) {
                fallbackTags.push(tag);
            }
        });

        return {
            tags: toUnique(fallbackTags),
            summary: 'Photo saved, but rich image analysis was limited for this file type.',
            confidence: 0.5,
            diagnostics: {
                format: 'unknown',
                width: 0,
                height: 0,
                brightness: 0
            },
            analyzedAt: new Date()
        };
    }

    const width = metadata?.width || 0;
    const height = metadata?.height || 0;
    const format = metadata?.format || 'unknown';
    const channelMeans = Array.isArray(stats?.channels)
        ? stats.channels.map((ch) => ch.mean || 0)
        : [];
    const brightness = channelMeans.length
        ? channelMeans.reduce((acc, value) => acc + value, 0) / channelMeans.length
        : 0;

    const tags = [];

    if (width >= 1280 || height >= 1280) tags.push('high_resolution');
    if (width > height) tags.push('landscape_orientation');
    if (height > width) tags.push('portrait_orientation');
    if (brightness >= 180) tags.push('well_lit');
    if (brightness <= 70) tags.push('low_light');

    const lowercaseName = String(meta.filename || '').toLowerCase();
    KEYWORD_TAGS.forEach(({ keys, tag }) => {
        if (keys.some((word) => lowercaseName.includes(word))) {
            tags.push(tag);
        }
    });

    const uniqueTags = toUnique(tags);
    const confidence = clamp(
        0.45 + (uniqueTags.length * 0.08) + (width && height ? 0.07 : 0),
        0.5,
        0.97
    );

    return {
        tags: uniqueTags,
        summary: uniqueTags.length
            ? `Detected features: ${uniqueTags.join(', ')}`
            : 'No strong accessibility indicators detected from image heuristics.',
        confidence: Number(confidence.toFixed(2)),
        diagnostics: {
            format,
            width,
            height,
            brightness: Number(brightness.toFixed(1))
        },
        analyzedAt: new Date()
    };
};

module.exports = {
    analyzePhotoBuffer
};
