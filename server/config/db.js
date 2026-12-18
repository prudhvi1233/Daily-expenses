const mongoose = require('mongoose');

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('Error: MONGODB_URI environment variable is not set.');
    return;
  }

  try {
    // MongoDB Atlas URI format handles retryWrites etc.
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    // Retry connection instead of crashing the process on Render cold starts
    setTimeout(connectDB, 5000);
  }
};

// Automatic reconnection handlers for robustness
mongoose.connection.on('disconnected', () => {
  console.log('MongoDB connection lost. Mongoose will try to reconnect automatically.');
});

mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected successfully.');
});

mongoose.connection.on('error', (err) => {
  console.error(`MongoDB connection error: ${err}`);
});

module.exports = connectDB;
