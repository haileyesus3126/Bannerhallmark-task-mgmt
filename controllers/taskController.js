const Task = require("../models/Task");
const Comment = require("../models/Comment");
const Notification = require("../models/Notification");

// Create Task
const createTask = async (req, res) => {
  try {
    const { title, description, priority, assignedTo, dueDate } = req.body;

    const task = await Task.create({
      title,
      description,
      priority,
      assignedTo,
      dueDate,
      assignedBy: req.user._id,
    });

    if (assignedTo && assignedTo.length > 0) {
      const notifications = assignedTo.map((userId) => ({
        recipient: userId,
        sender: req.user._id,
        task: task._id,
        title: "New Task Assigned",
        message: `You have been assigned a new task: ${task.title}`,
        type: "TASK_ASSIGNED",
      }));

      await Notification.insertMany(notifications);
    }

    res.status(201).json({
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get Tasks with pagination, search, and filtering
const getTasks = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const { search, status, priority } = req.query;

    let filter = {};

    if (req.user.role === "SUPERVISOR") {
      filter.assignedBy = req.user._id;
    }

    if (req.user.role === "USER") {
      filter.assignedTo = req.user._id;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    if (status) {
      filter.status = status;
    }

    if (priority) {
      filter.priority = priority;
    }

    const totalTasks = await Task.countDocuments(filter);

    const tasks = await Task.find(filter)
      .populate("assignedTo", "name email")
      .populate("assignedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      tasks,
      pagination: {
        totalTasks,
        currentPage: page,
        totalPages: Math.ceil(totalTasks / limit),
        limit,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Progress
const updateTaskProgress = async (req, res) => {
  try {
    const { progress } = req.body;

    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    task.progress = progress;

    if (progress > 0 && progress < 100) task.status = "IN_PROGRESS";
    if (progress === 100) task.status = "COMPLETED";

    await task.save();

    res.json({ message: "Progress updated", task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Status
const updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    task.status = status;
    await task.save();

    res.json({ message: "Status updated", task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Submit Task
const submitTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (!task.assignedTo.includes(req.user._id)) {
      return res.status(403).json({ message: "Not allowed" });
    }

    task.status = "SUBMITTED";
    await task.save();

    await Notification.create({
      recipient: task.assignedBy,
      sender: req.user._id,
      task: task._id,
      title: "Task Submitted",
      message: `${req.user.name} submitted task: ${task.title}`,
      type: "TASK_SUBMITTED",
    });

    res.json({ message: "Task submitted", task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Approve
const approveTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    task.status = "APPROVED";
    await task.save();

    const notifications = task.assignedTo.map((userId) => ({
      recipient: userId,
      sender: req.user._id,
      task: task._id,
      title: "Task Approved",
      message: `Your task was approved: ${task.title}`,
      type: "TASK_APPROVED",
    }));

    await Notification.insertMany(notifications);

    res.json({ message: "Task approved", task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Reject
const rejectTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    task.status = "REJECTED";
    await task.save();

    const notifications = task.assignedTo.map((userId) => ({
      recipient: userId,
      sender: req.user._id,
      task: task._id,
      title: "Task Rejected",
      message: `Your task was rejected: ${task.title}`,
      type: "TASK_REJECTED",
    }));

    await Notification.insertMany(notifications);

    res.json({ message: "Task rejected", task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Upload File
const uploadTaskFile = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    task.attachments.push({
      fileName: req.file.originalname,
      filePath: req.file.path,
      fileType: req.file.mimetype,
      uploadedBy: req.user._id,
    });

    await task.save();

    res.json({ message: "File uploaded", attachments: task.attachments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add Comment
const addComment = async (req, res) => {
  try {
    const { message } = req.body;

    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    const comment = await Comment.create({
      task: task._id,
      user: req.user._id,
      message,
    });

    task.comments.push(comment._id);
    await task.save();

    const recipients = [
      task.assignedBy.toString(),
      ...task.assignedTo.map((id) => id.toString()),
    ].filter((id) => id !== req.user._id.toString());

    const uniqueRecipients = [...new Set(recipients)];

    if (uniqueRecipients.length > 0) {
      const notifications = uniqueRecipients.map((userId) => ({
        recipient: userId,
        sender: req.user._id,
        task: task._id,
        title: "New Comment",
        message: `${req.user.name} commented on task: ${task.title}`,
        type: "COMMENT_ADDED",
      }));

      await Notification.insertMany(notifications);
    }

    const populated = await Comment.findById(comment._id).populate(
      "user",
      "name email role"
    );

    res.status(201).json({ message: "Comment added", comment: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get Comments
const getTaskComments = async (req, res) => {
  try {
    const comments = await Comment.find({ task: req.params.id })
      .populate("user", "name email role")
      .sort({ createdAt: 1 });

    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
const updateTask = async (req, res) => {
  try {
    const { title, description, priority, status, dueDate } = req.body;

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    task.title = title || task.title;
    task.description = description || task.description;
    task.priority = priority || task.priority;
    task.status = status || task.status;
    task.dueDate = dueDate || task.dueDate;

    await task.save();

    res.json({
      message: "Task updated successfully",
      task,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
module.exports = {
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
};