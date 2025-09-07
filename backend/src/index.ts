import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import dotenv from "dotenv";
import { userModel, contentModel, linkModel } from "./db.ts";
import { connectDB } from "./db.ts";
import { JWT_USER_SECRET } from "./config.ts";
import { userMiddleware } from "./middleware.ts";
import { Random } from "./utils.ts";
import cors from "cors";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

const signupSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters long"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

const signinSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters long"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

const contentSchema = z.object({
  title: z.string(),
  link: z.string(),
  type: z
    .enum(["article", "document", "twitter", "youtube"])
    .default("twitter"),
  tags: z.array(z.string()).optional(),
});

const deleteSchema = z.object({
  contentId: z.string(),
});

app.post("/api/v1/signup", async (req, res) => {
  try {
    const { username, password } = signupSchema.parse(req.body);

    const user = await userModel.findOne({ username });
    if (user) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await userModel.create({
      username,
      password: hashedPassword,
    });

    await newUser.save();

    res.status(200).json({ message: "User created successfully" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.post("/api/v1/signin", async (req, res) => {
  try {
    const { username, password } = signinSchema.parse(req.body);
    const user = await userModel.findOne({ username });

    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user._id }, JWT_USER_SECRET!);

    res.status(200).json({ message: "Login successful", token });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.get("/api/v1/content", userMiddleware, async (req, res) => {
  try {
    const contents = await contentModel
      .find({ userId: req.userId })
      .populate("userId", "username");

    res.status(200).json(contents);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.post("/api/v1/content", userMiddleware, async (req, res) => {
  try {
    const { title, link, type, tags } = contentSchema.parse(req.body);

    const newContent = await contentModel.create({
      title,
      link,
      type,
      tags,
      userId: req.userId,
    });

    await newContent.save();
    res.status(200).json({
      message: "Content created successfully",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.delete("/api/v1/content", userMiddleware, async (req, res) => {
  try {
    const { contentId } = deleteSchema.parse(req.body);

    console.log("Content ID:", contentId);

    await contentModel.deleteOne({
      _id: contentId,
      userId: req.userId,
    });

    res.status(200).json({ message: "Content deleted successfully" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.post("/api/v1/brain/share", userMiddleware, async (req, res) => {
  try {
    const share = z.boolean().parse(req.body.share);
    if (share) {
      const existingLink = await linkModel.findOne({
        userId: req.userId,
      });

      if (existingLink) {
        return res.status(200).json({
          message: existingLink.hash,
        });
      }

      const hash = Random(14);
      linkModel.create({
        userId: req.userId,
        hash: hash,
      });

      res.status(200).json({
        message: hash,
      });
    } else {
      linkModel.deleteOne({
        userId: req.userId,
      });
      res.status(200).json({
        message: "Link removed successfully",
      });
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed at brain/share",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

app.get("/api/v1/brain/:shareLink", async (req, res) => {
  try {
    const shareLink = req.params.shareLink;

    const link = await linkModel.findOne({ hash: shareLink });

    if (!link) {
      return res.status(400).json({ message: "Link not found" });
    }

    const content = await contentModel.findOne({ userId: link.userId });
    const user = await userModel.findOne({ _id: link.userId });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    res.status(200).json({
      username: user.username,
      content,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: "Validation failed",
        error: error.issues,
      });
    } else {
      console.log(error);
      res.status(500).json({
        message: "Internal server error",
      });
    }
  }
});

async function startServer() {
  await connectDB(); // Ensure DB connection before starting the server

  const server = app.listen(3000, () => {
    console.log("Server is running at http://localhost:3000");
  });

  // Graceful shutdown
  process.on("SIGINT", async () => {
    console.log("\nGracefully shutting down...");
    await mongoose.connection.close();
    server.close(() => {
      console.log("Server closed");
      process.exit(0);
    });
  });
}

startServer();
