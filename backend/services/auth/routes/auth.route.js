import express from "express"; 
import { GoogleAuth, logout } from "../controllers/auth.controller.js";

const authRouter = express.Router() 

authRouter.post("/login", GoogleAuth) 

authRouter.post("/logout", logout) 

export default authRouter;
