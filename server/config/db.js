import mongoose from "mongoose";
import dns from "node:dns";

// Node's resolver can fail SRV lookups (querySrv ECONNREFUSED) with some local/router DNS.
// Use public DNS for the mongodb+srv:// lookup.
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// Connect to MongoDB Atlas using MONGO_URI from .env
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

export default connectDB;
