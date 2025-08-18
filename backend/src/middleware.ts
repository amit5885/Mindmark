import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { JWT_USER_SECRET } from "./config.ts";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

function userMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (!authHeader || Array.isArray(authHeader)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Check if JWT_USER_SECRET is defined
    if (!JWT_USER_SECRET) {
      console.error("JWT_USER_SECRET is not defined");
      return res.status(500).json({ message: "Server configuration error" });
    }

    const decoded = jwt.verify(token, JWT_USER_SECRET) as jwt.JwtPayload & {
      id: string;
    };
    req.userId = decoded.id;
    next();
  } catch (error) {
    console.error(error);
    return res.status(401).json({
      message: "Unauthorized",
    });
  }
}

export default userMiddleware;
