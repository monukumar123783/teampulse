import mongoose from "mongoose";
import Task from "../models/Task.js";
import Employee from "../models/Employee.js";

const TZ = process.env.TIMEZONE || "Asia/Kolkata";
const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];
const STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
const EMPLOYEE_FIELDS = "firstName lastName department image";


const parseDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const dayKeyInTz = (date = new Date()) => date.toLocaleDateString("en-CA", { timeZone: TZ });
const dueKey = (task) => task.dueDate.toISOString().slice(0, 10);

const myEmployee = (req) => Employee.findOne({ userId: req.user._id, isDeleted: false });

// Change the status and keep completedAt and isOnTime in step with it
const applyStatus = (task, status) => {
  task.status = status;
  if (status === "DONE") {
    task.completedAt = new Date();
    task.isOnTime = dayKeyInTz(task.completedAt) <= dueKey(task);
  } else {
    task.completedAt = null;
    task.isOnTime = null;
  }
};

// create a task (admin)
// POST /api/tasks   body: { title, description, assignedTo, priority, dueDate }
export const createTask = async (req, res) => {
  try {
    const { assignedTo, dueDate } = req.body;
    const title = String(req.body.title || "").trim();
    const priority = req.body.priority || "MEDIUM";

    if (title.length < 3) {
      return res.status(400).json({ success: false, message: "Task title must be at least 3 characters" });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ success: false, message: "Invalid priority" });
    }
    const due = parseDay(dueDate);
    if (!due) {
      return res.status(400).json({ success: false, message: "Choose a due date" });
    }
    if (dueDate < dayKeyInTz()) {
      return res.status(400).json({ success: false, message: "Due date cannot be in the past" });
    }
    if (!mongoose.isValidObjectId(assignedTo)) {
      return res.status(400).json({ success: false, message: "Choose an employee" });
    }
    const employee = await Employee.findOne({ _id: assignedTo, isDeleted: false, employmentStatus: "ACTIVE" });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found or not active" });
    }

    const task = await Task.create({
      title,
      description: req.body.description,
      assignedTo: employee._id,
      assignedBy: req.user._id,
      priority,
      dueDate: due,
    });
    await task.populate("assignedTo", EMPLOYEE_FIELDS);

    res.status(201).json({ success: true, message: "Task assigned", task });
  } catch (error) {
    console.error("createTask:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to create task" });
  }
};

// all tasks (admin)
// GET /api/tasks     optional: ?status=TODO  ?employeeId=...
export const getTasks = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: "Invalid status" });
      }
      filter.status = req.query.status;
    }
    if (req.query.employeeId) filter.assignedTo = req.query.employeeId;

    const tasks = await Task.find(filter)
      .populate("assignedTo", EMPLOYEE_FIELDS)
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(300);

    res.json({ success: true, tasks });
  } catch (error) {
    console.error("getTasks:", error.message);
    res.status(500).json({ success: false, message: "Failed to load tasks" });
  }
};

// my tasks
// GET /api/tasks/me
export const getMyTasks = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) return res.json({ success: true, tasks: [] });

    const tasks = await Task.find({ assignedTo: employee._id }).sort({ dueDate: 1, createdAt: -1 });
    res.json({ success: true, tasks });
  } catch (error) {
    console.error("getMyTasks:", error.message);
    res.status(500).json({ success: false, message: "Failed to load tasks" });
  }
};

// edit a task (admin)
// PUT /api/tasks/:id
export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    const { title, description, priority, dueDate, assignedTo, status } = req.body;

    if (title !== undefined) {
      if (String(title).trim().length < 3) {
        return res.status(400).json({ success: false, message: "Task title must be at least 3 characters" });
      }
      task.title = String(title).trim();
    }
    if (description !== undefined) task.description = description;
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({ success: false, message: "Invalid priority" });
      }
      task.priority = priority;
    }
    if (dueDate !== undefined) {
      const due = parseDay(dueDate);
      if (!due) return res.status(400).json({ success: false, message: "Invalid due date" });
      task.dueDate = due;
      // A finished task keeps its completion time, so check it again against the new due day
      if (task.status === "DONE" && task.completedAt) {
        task.isOnTime = dayKeyInTz(task.completedAt) <= dueKey(task);
      }
    }
    if (assignedTo !== undefined) {
      if (!mongoose.isValidObjectId(assignedTo)) {
        return res.status(400).json({ success: false, message: "Choose an employee" });
      }
      const employee = await Employee.findOne({ _id: assignedTo, isDeleted: false, employmentStatus: "ACTIVE" });
      if (!employee) {
        return res.status(404).json({ success: false, message: "Employee not found or not active" });
      }
      task.assignedTo = employee._id;
    }
    if (status !== undefined && status !== task.status) {
      if (!STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: "Invalid status" });
      }
      applyStatus(task, status);
    }

    await task.save();
    await task.populate("assignedTo", EMPLOYEE_FIELDS);
    res.json({ success: true, message: "Task updated", task });
  } catch (error) {
    console.error("updateTask:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to update task" });
  }
};

// change the status. An admin can do it for any task, an employee only for their own.
// PATCH /api/tasks/:id/status   body: { status }
export const updateTaskStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    if (req.user.role !== "ADMIN") {
      const employee = await myEmployee(req);
      // 404, not 403, so nobody can find out which ids exist
      if (!employee || String(task.assignedTo) !== String(employee._id)) {
        return res.status(404).json({ success: false, message: "Task not found" });
      }
    }

    if (task.status !== status) applyStatus(task, status);
    await task.save();
    await task.populate("assignedTo", EMPLOYEE_FIELDS);

    res.json({ success: true, message: "Status updated", task });
  } catch (error) {
    console.error("updateTaskStatus:", error.message);
    res.status(500).json({ success: false, message: "Failed to update status" });
  }
};

// delete a task (admin)
// DELETE /api/tasks/:id
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findByIdAndDelete(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    res.json({ success: true, message: "Task deleted" });
  } catch (error) {
    console.error("deleteTask:", error.message);
    res.status(500).json({ success: false, message: "Failed to delete task" });
  }
};