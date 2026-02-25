const multer = require("multer");
const path = require("path");

const ALLOWED_TYPES = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/gif': ['gif'],
  'application/pdf': ['pdf'],
  'text/plain': ['txt'],
  'audio/mpeg': ['mp3'],
  'video/mp4': ['mp4']
};

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  const mime = file.mimetype.toLowerCase();

  // Validate MIME type
  const allowedExtensions = ALLOWED_TYPES[mime];
  
  if (allowedExtensions && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Supporting: ${Object.values(ALLOWED_TYPES).flat().join(', ')}`), false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB file size limit
    files: 5 // Maximum number of files allowed in a single request
  },
  fileFilter,
});

module.exports = upload;