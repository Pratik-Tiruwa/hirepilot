import express from "express";
import dotenv from "dotenv";
import { connectDb } from "./configs/db.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 7008;

app.get("/", (req, res) => {
  res.send("Hello from Auth-Service");
});

app.listen(PORT, () => {
  console.log(`Auth Service started on ${PORT}`);
  connectDb();
});

