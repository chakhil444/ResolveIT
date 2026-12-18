
const Ticket = require("../models/Ticket");
const User = require("../models/User");
const mongoose = require("mongoose");

const parsePositiveInteger = (value, defaultValue) => {
  if (value === undefined) return defaultValue;

  if (
    typeof value !== "string" ||
    !/^[0-9]+$/.test(value)
  ) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return parsed;
};

const createTicket = async (req, res) => {
  try {
    const { title, description, category, priority } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      !category
    ) {
      return res.status(400).json({
        message: "Please provide a valid title, description and category"
      });
    }

    const validCategories = ["technical", "billing", "account", "general"];
    const validPriorities = ["low", "medium", "high", "urgent"];

    if (!validCategories.includes(category)) {
      return res.status(400).json({
        message: "Invalid ticket category"
      });
    }

    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        message: "Invalid ticket priority"
      });
    }

    const ticket = await Ticket.create({
      title: title.trim(),
      description: description.trim(),
      category,
      priority: priority || "medium",
      createdBy: req.user.id
    });

    return res.status(201).json({
      message: "Ticket created successfully",
      ticket
    });
  } catch (error) {
    console.error("Create ticket error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message
      });
    }

    return res.status(500).json({
      message: "Failed to create ticket"
    });
  }
};

const getTickets = async (req, res) => {
  try {
    const pageInput = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10);

    if (pageInput === null || limit === null || limit > 50) {
      return res.status(400).json({
        message: "Page must be a positive safe integer and limit must be between 1 and 50"
      });
    }

    const validStatuses = ["open", "in-progress", "resolved", "closed"];
    const validPriorities = ["low", "medium", "high", "urgent"];

    const { search, status, priority } = req.query;

    if (
      (search !== undefined && typeof search !== "string") ||
      (status !== undefined && typeof status !== "string") ||
      (priority !== undefined && typeof priority !== "string")
    ) {
      return res.status(400).json({
        message: "Search, status and priority must each be single values"
      });
    }

    if (typeof search === "string" && search.length > 100) {
      return res.status(400).json({
        message: "Search cannot exceed 100 characters"
      });
    }

    if (status !== undefined && !validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid ticket status filter"
      });
    }

    if (priority !== undefined && !validPriorities.includes(priority)) {
      return res.status(400).json({
        message: "Invalid ticket priority filter"
      });
    }

    const baseFilter = {};

    if (req.user.role === "customer") {
      baseFilter.createdBy = req.user.id;
    } else if (req.user.role === "agent") {
      baseFilter.assignedTo = req.user.id;
    }

    const filter = { ...baseFilter };

    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const searchRegex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { category: searchRegex }
      ];
    }

    if (status !== undefined) filter.status = status;
    if (priority !== undefined) filter.priority = priority;

    const [
      totalCount,
      totalTickets,
      openCount,
      progressCount,
      resolvedCount,
      closedCount
    ] = await Promise.all([
      Ticket.countDocuments(filter),
      Ticket.countDocuments(baseFilter),
      Ticket.countDocuments({ ...baseFilter, status: "open" }),
      Ticket.countDocuments({ ...baseFilter, status: "in-progress" }),
      Ticket.countDocuments({ ...baseFilter, status: "resolved" }),
      Ticket.countDocuments({ ...baseFilter, status: "closed" })
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    const page = Math.min(pageInput, totalPages);
    const skip = (page - 1) * limit;

    const tickets = await Ticket.find(filter)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return res.status(200).json({
      count: totalCount,
      totalCount,
      page,
      limit,
      totalPages,
      stats: {
        totalTickets,
        openCount,
        progressCount,
        resolvedCount,
        closedCount
      },
      tickets
    });
  } catch (error) {
    console.error("Get tickets error:", error);

    return res.status(500).json({
      message: "Failed to retrieve tickets"
    });
  }
};

// Allowed ticket status transitions.
// Closed tickets are terminal and cannot be reopened.
const allowedStatusTransitions = {
  open: ["in-progress", "resolved", "closed"],
  "in-progress": ["open", "resolved", "closed"],
  resolved: ["open", "in-progress", "closed"],
  closed: []
};

const updateTicket = async (req, res) => {
  try {
    const { status, priority } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid ticket ID"
      });
    }

    const validStatuses = ["open", "in-progress", "resolved", "closed"];
    const validPriorities = ["low", "medium", "high", "urgent"];

    if (status !== undefined &&
        (typeof status !== "string" || !validStatuses.includes(status))) {
      return res.status(400).json({
        message: "Invalid ticket status"
      });
    }

    if (priority !== undefined &&
        (typeof priority !== "string" || !validPriorities.includes(priority))) {
      return res.status(400).json({
        message: "Invalid ticket priority"
      });
    }

    if (status === undefined && priority === undefined) {
      return res.status(400).json({
        message: "Please provide a status or priority to update"
      });
    }

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    if (
      req.user.role === "agent" &&
      ticket.assignedTo?.toString() !== req.user.id
    ) {
      return res.status(403).json({
        message: "You can only update tickets assigned to you."
      });
    }

    if (
      status !== undefined &&
      status !== ticket.status &&
      !allowedStatusTransitions[ticket.status]?.includes(status)
    ) {
      return res.status(400).json({
        message: `Cannot change ticket status from ${ticket.status} to ${status}`
      });
    }

    const priorityChanged =
      priority !== undefined && priority !== ticket.priority;

    const statusChanged =
      status !== undefined && status !== ticket.status;

    if (!priorityChanged && !statusChanged) {
      return res.status(400).json({
        message: "No changes detected. Please provide a different status or priority."
      });
    }

    if (statusChanged) ticket.status = status;
    if (priorityChanged) ticket.priority = priority;

    await ticket.save();

    return res.status(200).json({
      message: "Ticket updated successfully",
      ticket
    });
  } catch (error) {
    console.error("Update ticket error:", error);

    return res.status(500).json({
      message: "Failed to update ticket"
    });
  }
};

const assignTicket = async (req, res) => {
  try {
    const { agentId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid ticket ID"
      });
    }

    if (!agentId || !mongoose.Types.ObjectId.isValid(agentId)) {
      return res.status(400).json({
        message: "A valid agent ID is required"
      });
    }

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    const agent = await User.findById(agentId);

    if (!agent || agent.role !== "agent") {
      return res.status(400).json({
        message: "Invalid agent ID"
      });
    }

    ticket.assignedTo = agent._id;
    await ticket.save();

    return res.status(200).json({
      message: "Ticket assigned successfully",
      ticket
    });
  } catch (error) {
    console.error("Assign ticket error:", error);

    return res.status(500).json({
      message: "Failed to assign ticket"
    });
  }
};

module.exports = {
  createTicket,
  getTickets,
  updateTicket,
  assignTicket
};
