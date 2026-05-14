const express = require("express");
const cors = require("cors");
const notificationRoutes = require("./routes/notificationRoutes");

const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// Serve uploaded files
app.use("/uploads", express.static("uploads"));
app.use("/api/notifications", notificationRoutes);

app.get("/", (req, res) => {
  res.send("Task Management API is running...");
});

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/users", userRoutes);

module.exports = app;