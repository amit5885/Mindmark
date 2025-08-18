import express from "express";
import jwt from "jsonwebtoken";

const app = express();

app.post("/api/v1/signin", (req, res) => {
  const token = jwt.sign({ id: 1 }, "secret");
  res.send(token);
});

app.post("/api/v1/signup", (req, res) => {
  const token = jwt.sign({ id: 1 }, "secret");
  res.send(token);
});

app.get("/api/v1/content", (req, res) => {});

app.delete("/api/v1/content", (req, res) => {});

app.post("/api/v1/brain/share", (req, res) => {});

app.get("/api/v1/brain/:shareLink", (req, res) => {});

app.listen(3000, () => {
  console.log("Server is running on port 3000");
});
