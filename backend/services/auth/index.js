import dotenv from "dotenv/config";
import express from "express";
import { connectDb } from "./configs/db.js";
import authRouter from "./routes/auth.route.js";
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json());
app.use(cookieParser());

const PORT = process.env.PORT || 7008;

app.get("/", (req, res) => {
  res.send("Hello from Auth-Service");
});

app.use("/", authRouter);

app.listen(PORT, () => {
  console.log(`Auth Service started on ${PORT}`);
  connectDb();
});
