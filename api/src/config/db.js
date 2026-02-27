const mongoose = require('mongoose');

exports.connectDB = async () => {
  try {
    mongoose.connection.on('error', (err) => {
      console.error(`Mongoose runtime error: ${err}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('Mongoose connection lost. Attempting to reconnect...');
    });

    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error(`Initial MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};