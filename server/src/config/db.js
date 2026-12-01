import mongoose from 'mongoose';

const ConnectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is not configured. Add it to the project root .env file.');
  }

  await mongoose.connect(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 50000,
    socketTimeoutMS: 45000,
  });
  console.log('MongoDB Connected!');
};

export default ConnectDB;
