const express = require("express");
const upload = require("../middleware/uploadMiddleware");

const {
  createTask,
  getTasks,
  updateTaskProgress,
  updateTaskStatus,
  submitTask,
  approveTask,
  rejectTask,
  uploadTaskFile,
  addComment,
  getTaskComments,
  updateTask,
} = require("../controllers/taskController");

const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  authorizeRoles("ADMIN", "SUPERVISOR"),
  createTask
);

router.get("/", protect, getTasks);

router.put("/:id/progress", protect, updateTaskProgress);

router.put(
  "/:id/status",
  protect,
  authorizeRoles("ADMIN", "SUPERVISOR"),
  updateTaskStatus
);

router.post("/:id/submit", protect, submitTask);

router.post(
  "/:id/approve",
  protect,
  authorizeRoles("ADMIN", "SUPERVISOR"),
  approveTask
);

router.post(
  "/:id/reject",
  protect,
  authorizeRoles("ADMIN", "SUPERVISOR"),
  rejectTask
);

router.post(
  "/:id/upload",
  protect,
  upload.single("file"),
  uploadTaskFile
);

router.post("/:id/comments", protect, addComment);

router.get("/:id/comments", protect, getTaskComments);

router.put(
  "/:id",
  protect,
  authorizeRoles("ADMIN", "SUPERVISOR"),
  updateTask
);
module.exports = router;