const { body, param, validationResult } = require('express-validator');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }
  next();
};

/**
 * Validators for community endpoints
 */
exports.validateCommunity = {
  create: [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Title is required')
      .isLength({ min: 3, max: 255 })
      .withMessage('Title must be between 3 and 255 characters'),
    body('description')
      .optional()
      .trim()
      .custom((value, { req }) => {
        const postType = req.body.postType;
        if (postType !== 'Images & Videos') {
          if (!value) {
            throw new Error('Description is required');
          }
          if (value.trim().length < 3) {
            throw new Error('Description must be at least 3 characters');
          }
        }
        return true;
      }),
    body('postType')
      .optional()
      .trim()
      .isIn(['Text', 'Images & Videos', 'Link', 'Poll'])
      .withMessage('Invalid post type'),
    body('pollQuestion')
      .if(body('postType').equals('Poll'))
      .trim()
      .notEmpty()
      .withMessage('Poll question is required')
      .isLength({ min: 3 })
      .withMessage('Poll question must be at least 3 characters'),
    body('pollOptions')
      .if(body('postType').equals('Poll'))
      .custom((value, { req }) => {
        let options = value;
        if (typeof options === 'string') {
          try {
            options = JSON.parse(options);
          } catch {
            throw new Error('Poll options must be a JSON array');
          }
        }
        if (!Array.isArray(options) || options.filter(Boolean).length < 2) {
          throw new Error('Poll requires at least 2 valid options');
        }
        return true;
      }),
    body('place')
      .optional()
      .isMongoId()
      .withMessage('Place must be a valid ID'),
    body('images')
      .optional()
      .isArray()
      .withMessage('Images must be an array of URLs'),
    handleValidation
  ],

  votePoll: [
    param('id').isMongoId().withMessage('Invalid post ID'),
    body('optionIndex')
      .notEmpty()
      .withMessage('Poll option is required')
      .isInt({ min: 0 })
      .withMessage('Option index must be a zero-based integer'),
    handleValidation
  ],

  update: [
    param('id').isMongoId().withMessage('Invalid post ID'),
    body('title')
      .optional()
      .trim()
      .isLength({ min: 3, max: 255 })
      .withMessage('Title must be between 3 and 255 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ min: 3 })
      .withMessage('Description must be at least 3 characters'),
    body('pollQuestion')
      .optional()
      .trim()
      .isLength({ min: 3 })
      .withMessage('Poll question must be at least 3 characters'),
    body('pollOptions')
      .optional()
      .custom((value) => {
        let options = value;
        if (typeof options === 'string') {
          try {
            options = JSON.parse(options);
          } catch {
            throw new Error('Poll options must be a JSON array');
          }
        }

        if (!Array.isArray(options) || options.filter(Boolean).length < 2) {
          throw new Error('Poll requires at least 2 valid options');
        }
        return true;
      }),
    body('place')
      .optional()
      .isMongoId()
      .withMessage('Place must be a valid ID'),
    body('images')
      .optional()
      .isArray()
      .withMessage('Images must be an array of URLs'),
    handleValidation
  ],

  comment: [
    param('id').isMongoId().withMessage('Invalid post ID'),
    body('content')
      .trim()
      .notEmpty()
      .withMessage('Comment content is required')
      .isLength({ min: 1 })
      .withMessage('Comment cannot be empty'),
    handleValidation
  ],

  reply: [
    param('id').isMongoId().withMessage('Invalid post ID'),
    param('commentId').isMongoId().withMessage('Invalid comment ID'),
    body('content')
      .trim()
      .notEmpty()
      .withMessage('Reply content is required')
      .isLength({ min: 1 })
      .withMessage('Reply cannot be empty'),
    handleValidation
  ],

  like: [
    param('id').isMongoId().withMessage('Invalid post ID'),
    handleValidation
  ]
};
