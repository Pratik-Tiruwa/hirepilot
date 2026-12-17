import dns from "node:dns";
import mongoose from "mongoose";

// Node 24 on Windows can fall back to 127.0.0.1 when virtual/IPv6 adapters confuse c-ares,
// which breaks mongodb+srv SRV lookups with ECONNREFUSED.
if (dns.getServers().every((server) => server === "127.0.0.1" || server === "::1")) {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

export const connectDb = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URL);
    console.log("Connected DB");
  } catch (error) {
    console.log("MongoDb error", error);
  }
};
