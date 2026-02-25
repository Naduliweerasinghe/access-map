const mongoose = require("mongoose");
const { GridFSBucket } = require("mongodb");
const AppError = require("../utils/AppError");

let bucket = null;

// Initialize GridFS bucket
const initGridFS = () => {
  try {
    if (!bucket) {
      bucket = new GridFSBucket(mongoose.connection.db, {
        bucketName: "uploads",
      });
      console.log("GridFS bucket initialized");
    }
    return bucket;
  } catch (error) {
    throw new AppError("Failed to initialize GridFS", 500, { original: error });
  }
};

// Get GridFS bucket instance
const getBucket = () => {
  if (!bucket) {
    return initGridFS();
  }
  return bucket;
};

// Upload file to GridFS using direct MongoDB insert
const uploadFile = async (filename, bufferOrStream, metadata = {}) => {
  // Check MongoDB connection state
  const connectionState = mongoose.connection.readyState;
  
  if (connectionState !== 1) {
    throw new AppError("MongoDB not connected", 500, { details: `State: ${connectionState}` });
  }

  // For buffers, use direct MongoDB insert to bypass stream issues
  if (Buffer.isBuffer(bufferOrStream)) {
    const fileId = new mongoose.Types.ObjectId();
    const chunkSize = 261120; // 255KB default GridFS chunk size
    const db = mongoose.connection.db;
    
    // Prepare file document
    const fileDoc = {
      _id: fileId,
      length: bufferOrStream.length,
      chunkSize: chunkSize,
      uploadDate: new Date(),
      filename: filename,
      metadata: metadata || {}
    };
    
    // Split buffer into chunks
    const chunks = [];
    for (let i = 0; i < bufferOrStream.length; i += chunkSize) {
      const chunkData = bufferOrStream.slice(i, i + chunkSize);
      chunks.push({
        files_id: fileId,
        n: Math.floor(i / chunkSize),
        data: chunkData
      });
    }
    
    // Insert chunks first
    if (chunks.length > 0) {
      await db.collection("uploads.chunks").insertMany(chunks);
      console.log("Chunks inserted successfully");
    }
    
    // Insert file document
    await db.collection("uploads.files").insertOne(fileDoc);
    console.log("File document inserted successfully");
    
    return {
      fileId: fileId,
      filename: filename,
      size: bufferOrStream.length,
    };
  }
  
  // For streams, use GridFS stream approach
  return new Promise((resolve, reject) => {
    const bucket = getBucket();
    const uploadStream = bucket.openUploadStream(filename, { metadata });
    
    uploadStream.on("error", reject);
    uploadStream.on("finish", () => {
      resolve({
        fileId: uploadStream.id,
        filename: uploadStream.filename,
        size: uploadStream.length,
      });
    });
    
    bufferOrStream.pipe(uploadStream);
  });
};

// Download file from GridFS
const downloadFile = async (fileId) => {
  try {
    const db = mongoose.connection.db;
    const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
    
    // Get file metadata first
    const file = await db.collection("uploads.files").findOne({ _id: objectId });
    
    if (!file) {
      return null;
    }
    
    // Get the download stream
    const bucket = getBucket();
    const stream = bucket.openDownloadStream(objectId);
    
    return {
      stream,
      filename: file.filename,
      size: file.length,
      mimeType: file.metadata?.mimeType || 'application/octet-stream',
      metadata: file.metadata,
    };
  } catch (error) {
    throw new AppError("GridFS download error", 500, { original: error });
  }
};

// Delete file from GridFS
const deleteFile = async (fileId) => {
  try {
    const bucket = getBucket();
    await bucket.delete(fileId);
    console.log(`File deleted from GridFS: ${fileId}`);
  } catch (error) {
    // If file is already missing in GridFS, treat as non-fatal (already deleted)
    if (error && error.message && error.message.includes('File not found')) {
      console.log(`GridFS delete: file not found for id ${fileId} - treating as already deleted`);
      return;
    }
    throw new AppError("GridFS delete error", 500, { original: error });
  }
};

// Check if file exists in GridFS
const fileExists = async (fileId) => {
  try {
    const db = mongoose.connection.db;
    const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
    const file = await db
      .collection("uploads.files")
      .findOne({ _id: objectId });
    return !!file;
  } catch (error) {
    throw new AppError("GridFS file existence check error", 500, { original: error });
  }
};

// Get file metadata from GridFS
const getFileMetadata = async (fileId) => {
  try {
    const db = mongoose.connection.db;
    const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
    const file = await db
      .collection("uploads.files")
      .findOne({ _id: objectId });
    return file;
  } catch (error) {
    throw new AppError("GridFS metadata retrieval error", 500, { original: error });
  }
};

module.exports = {
  initGridFS,
  getBucket,
  uploadFile,
  downloadFile,
  deleteFile,
  fileExists,
  getFileMetadata,
};
