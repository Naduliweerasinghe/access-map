const mongoose = require('mongoose');

const accessibilityProfileSchema = new mongoose.Schema({
    // Basic Location Info
    locationName: {
        type: String,
        required: [true, 'Location name is required'],
        trim: true,
        index: true
    },

    // From OpenStreetMap
    osmId: {
        type: String,
        unique: true,
        sparse: true  // Allows null values
    },

    address: {
        street: String,
        city: String,
        district: String,
        province: String,
        postalCode: String,
        country: {
            type: String,
            default: 'Sri Lanka'
        }
    },

    coordinates: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },
        coordinates: {
            type: [Number],  // [longitude, latitude]
            required: true,
            index: '2dsphere'
        }
    },

    category: {
        type: String,
        required: true,
        enum: [
            'university',
            'school',
            'hospital',
            'restaurant',
            'cafe',
            'shopping_mall',
            'office',
            'hotel',
            'bank',
            'government_office',
            'library',
            'museum',
            'theater',
            'sports_facility',
            'park',
            'transit_station',
            'other'
        ]
    },

    contact: {
        phone: String,
        email: String,
        website: String
    },

    // ============= ACCESSIBILITY FEATURES =============

    // Entrance Accessibility
    entrances: [{
        name: {
            type: String,
            required: true
        },
        entranceType: {
            type: String,
            enum: ['main', 'side', 'back', 'emergency']
        },
        hasRamp: {
            type: Boolean,
            default: false
        },
        rampDetails: {
            angle: Number,  // degrees
            width: Number,  // cm
            hasHandrails: Boolean,
            material: String  // 'concrete', 'metal', 'wood'
        },
        hasStairs: Boolean,
        stairCount: Number,
        hasAutomaticDoors: Boolean,
        doorWidth: Number,  // cm
        doorType: {
            type: String,
            enum: ['sliding', 'push', 'pull', 'revolving', 'automatic']
        },
        hasThreshold: Boolean,
        thresholdHeight: Number,  // cm
        isLevelEntry: Boolean,
        photos: [String],
        verifiedBy: [{
            userId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            verifiedAt: Date
        }],
        verificationCount: {
            type: Number,
            default: 0
        },
        lastVerified: Date
    }],

    // Parking Accessibility
    parking: {
        hasAccessibleSpots: {
            type: Boolean,
            default: false
        },
        numberOfSpots: Number,
        spotDimensions: {
            width: Number,  // cm
            length: Number  // cm
        },
        hasDropOffZone: Boolean,
        location: String,  // "Near main entrance", "Underground Level 2"
        surfaceType: String,  // 'paved', 'gravel', 'dirt'
        photos: [String],
        verifiedBy: [{
            userId: mongoose.Schema.Types.ObjectId,
            verifiedAt: Date
        }],
        verificationCount: Number,
        lastVerified: Date
    },

    // Vertical Access (Elevators/Lifts)
    elevators: [{
        location: {
            type: String,
            required: true
        },
        floors: [Number],  // Which floors it serves
        dimensions: {
            width: Number,   // cm
            depth: Number    // cm
        },
        hasVoiceAnnouncement: Boolean,
        hasBrailleButtons: Boolean,
        hasVisualIndicators: Boolean,
        hasEmergencyPhone: Boolean,
        doorWidth: Number,  // cm
        capacity: Number,   // kg
        photos: [String],
        status: {
            type: String,
            enum: ['operational', 'maintenance', 'broken'],
            default: 'operational'
        },
        verifiedBy: [{
            userId: mongoose.Schema.Types.ObjectId,
            verifiedAt: Date
        }],
        verificationCount: Number,
        lastVerified: Date
    }],

    // Ramps (Internal/External)
    ramps: [{
        location: String,
        connects: String,  // "Ground floor to First floor"
        angle: Number,
        length: Number,  // meters
        width: Number,   // cm
        hasHandrails: Boolean,
        handrailHeight: Number,  // cm
        surfaceMaterial: String,
        hasNonSlipSurface: Boolean,
        photos: [String],
        verifiedBy: [{
            userId: mongoose.Schema.Types.ObjectId,
            verifiedAt: Date
        }],
        verificationCount: Number
    }],

    // Restroom Accessibility
    restrooms: [{
        floor: Number,
        location: String,
        isAccessible: {
            type: Boolean,
            default: false
        },
        features: [{
            type: String,
            enum: [
                'grab_bars',
                'wheelchair_accessible',
                'wide_door',
                'accessible_sink',
                'emergency_button',
                'changing_table',
                'adequate_space'
            ]
        }],
        dimensions: {
            width: Number,
            depth: Number
        },
        doorWidth: Number,
        hasGrabBars: Boolean,
        grabBarLocations: [String],  // ['toilet_left', 'toilet_right', 'sink']
        sinkHeight: Number,  // cm from floor
        hasAccessibleStalls: Boolean,
        photos: [String],
        verifiedBy: [{
            userId: mongoose.Schema.Types.ObjectId,
            verifiedAt: Date
        }],
        verificationCount: Number,
        lastVerified: Date
    }],

    // Interior Accessibility
    interior: {
        hasWideCorridors: Boolean,
        corridorWidth: Number,  // cm (min 120cm for wheelchair)
        flooring: {
            type: String,
            enum: ['tile', 'carpet', 'hardwood', 'concrete', 'mixed']
        },
        isLevelFloor: Boolean,
        hasThresholds: Boolean,
        lighting: {
            type: String,
            enum: ['excellent', 'good', 'adequate', 'poor']
        },
        hasSeating: Boolean,
        seatingType: [String],  // ['benches', 'chairs', 'accessible_seating']
        photos: [String]
    },

    // Specific Room/Area Accessibility
    rooms: [{
        roomIdentifier: String,  // "LH-501", "Conference Room A"
        roomName: String,
        floor: Number,
        hasWheelchairSeating: Boolean,
        numberOfWheelchairSpaces: Number,
        seatLocation: String,  // "front row", "back", "sides"
        hasAccessibleTable: Boolean,
        tableHeight: Number,  // cm
        hasAudioAssistance: Boolean,
        hasVisualAssistance: Boolean,
        doorWidth: Number,
        navigationInstructions: String,
        photos: [String]
    }],

    // Assistive Services
    services: {
        hasStaffAssistance: Boolean,
        assistanceDescription: String,
        hasWheelchairAvailable: Boolean,
        hasSignLanguageInterpreter: Boolean,
        hasAudioGuide: Boolean,
        hasBrailleInformation: Boolean,
        hasTactilePathways: Boolean,
        emergencyProcedures: String,
        photos: [String]
    },

    // Sensory Accessibility
    sensoryFeatures: {
        noiseLevel: {
            type: String,
            enum: ['quiet', 'moderate', 'loud']
        },
        hasQuietSpaces: Boolean,
        lighting: {
            type: String,
            enum: ['bright', 'moderate', 'dim', 'adjustable']
        },
        hasStrongOdors: Boolean,
        isSensoryFriendly: Boolean,
        description: String
    },

    // Overall Scores
    scores: {
        overallAccessibility: {
            type: Number,
            min: 0,
            max: 10,
            default: 0
        },
        wheelchairAccess: {
            type: Number,
            min: 0,
            max: 10
        },
        visualImpairment: {
            type: Number,
            min: 0,
            max: 10
        },
        hearingImpairment: {
            type: Number,
            min: 0,
            max: 10
        },
        cognitiveAccess: {
            type: Number,
            min: 0,
            max: 10
        }
    },

    // Denormalized cache for the Live Community Review Stars
    communityRatings: {
        overall: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        wheelchair: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        visual: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        hearing: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
        cognitive: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } }
    },

    // Verification Status
    verification: {
        level: {
            type: String,
            enum: ['unverified', 'community_verified', 'official_verified'],
            default: 'unverified'
        },
        officialVerifiedBy: {
            userId: mongoose.Schema.Types.ObjectId,
            organizationName: String,
            verifiedAt: Date
        },
        communityVerificationCount: {
            type: Number,
            default: 0
        },
        lastCommunityVerification: Date,
        verificationNotes: String,

        // Track who verified to prevent duplicate votes
        verifiedBy: [{
            userId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
                required: true
            },
            verifiedAt: {
                type: Date,
                default: Date.now
            }
        }]
    },

    // Metadata
    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    claimedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'  // Business owner/manager who claimed this
    },

    isClaimed: {
        type: Boolean,
        default: false
    },

    totalReviews: {
        type: Number,
        default: 0
    },

    lastUpdated: Date,

    isActive: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
accessibilityProfileSchema.index({ locationName: 'text' });
accessibilityProfileSchema.index({ category: 1 });
accessibilityProfileSchema.index({ 'verification.level': 1 });
accessibilityProfileSchema.index({ 'scores.overallAccessibility': -1 });

// Virtual for getting lat/lng easily
accessibilityProfileSchema.virtual('latitude').get(function () {
    const coords = this.coordinates?.coordinates;
    return Array.isArray(coords) && coords.length > 1 ? coords[1] : null;
});

accessibilityProfileSchema.virtual('longitude').get(function () {
    const coords = this.coordinates?.coordinates;
    return Array.isArray(coords) && coords.length > 0 ? coords[0] : null;
});

// Method to calculate overall accessibility score
accessibilityProfileSchema.methods.calculateAccessibilityScore = function () {
    let score = 0;
    let factors = 0;

    // Check entrances (30% weight)
    if (this.entrances && this.entrances.length > 0) {
        const accessibleEntrances = this.entrances.filter(e =>
            e.hasRamp || e.isLevelEntry
        );
        if (accessibleEntrances.length > 0) {
            score += 3;
        }
        factors += 3;
    }

    // Check parking (10% weight)
    if (this.parking && this.parking.hasAccessibleSpots) {
        score += 1;
    }
    factors += 1;

    // Check elevators (20% weight)
    if (this.elevators && this.elevators.length > 0) {
        score += 2;
        factors += 2;
    } else {
        factors += 2;
    }

    // Check restrooms (20% weight)
    if (this.restrooms && this.restrooms.length > 0) {
        const accessibleRestrooms = this.restrooms.filter(r => r.isAccessible);
        if (accessibleRestrooms.length > 0) {
            score += 2;
        }
        factors += 2;
    }

    // Check interior (10% weight)
    if (this.interior && this.interior.hasWideCorridors) {
        score += 1;
    }
    factors += 1;

    // Check services (10% weight)
    if (this.services && this.services.hasStaffAssistance) {
        score += 1;
    }
    factors += 1;

    // Calculate final score (0-10)
    this.scores.overallAccessibility = factors > 0 ? (score / factors) * 10 : 0;
    return this.scores.overallAccessibility;
};

// Method to increment verification count
accessibilityProfileSchema.methods.addCommunityVerification = function (userId) {
    // Push into verifiedBy array
    this.verification.verifiedBy.push({ userId });
    this.verification.communityVerificationCount = this.verification.verifiedBy.length;
    this.verification.lastCommunityVerification = new Date();

    // Upgrade to community verified after 5 verifications
    if (this.verification.communityVerificationCount >= 5
        && this.verification.level === 'unverified') {
        this.verification.level = 'community_verified';
    }

    return this.save();
};

// Configure Mongoose Virtual for reverse-population resolving the reviews Container
accessibilityProfileSchema.virtual('reviewData', {
    ref: 'LocationReview',       // The model to use
    localField: '_id',           // Find model where `localField` 
    foreignField: 'detailedProfileId', // is equal to `foreignField`
    justOne: true                // Resolves to an object instead of array since there's exactly 1 container
});

module.exports = mongoose.model('AccessibilityProfile', accessibilityProfileSchema);
