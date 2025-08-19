import mongoose, { Schema } from "mongoose";
import { Types } from "mongoose";
const { ObjectId } = Types;

import "dotenv/config";

export const connectDB = async () => {
  if (!process.env.MONGO_URL) {
    console.error("MONGO_URL is not defined in the .env file.");
    process.exit(1); // Exit the process if MONGO_URL is missing
  }

  try {
    console.log("Connecting to the database...");

    await mongoose.connect(process.env.MONGO_URL);
    console.log("Database connected successfully!");
  } catch (error) {
    console.error("Error connecting to the database:", error);
    process.exit(1); // Exit the process if DB connection fails
  }
};

const userSchema = new Schema({
  username: { type: String, unique: true, required: true },
  password: { type: String, required: true },
});

const contentSchema = new Schema({
  title: String,
  link: String,
  type: {
    type: String,
    enum: ["article", "post", "document", "tweet", "link"],
    default: "post",
  },
  tags: [{ type: String }],
  userId: { type: ObjectId, ref: "user", required: true },
});

const linkSchema = new Schema({
  hash: String,
  userId: { type: ObjectId, ref: "user", required: true, unique: true },
});

export const userModel = mongoose.model("user", userSchema);
export const contentModel = mongoose.model("content", contentSchema);
export const linkModel = mongoose.model("link", linkSchema);
