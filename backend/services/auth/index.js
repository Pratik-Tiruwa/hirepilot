import dotenv from "dotenv/config";
import express from "express";
import { connectDb } from "./configs/db.js";

const app = express();

const PORT = process.env.PORT || 7008;

app.get("/", (req, res) => {
  res.send("Hello from Auth-Service");
});

app.listen(PORT, () => {
  console.log(`Auth Service started on ${PORT}`);
  connectDb();
});
