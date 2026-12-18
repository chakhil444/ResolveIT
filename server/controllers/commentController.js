
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Ticket = require("../models/Ticket");

const MAX_COMMENT_LENGTH = 1000;

// Validate ticket ID before querying MongoDB
const isValidTicketId = (ticketId) => {
  return mongoose.Types.ObjectId.isValid(ticketId);
};

// Check whether the logged-in user can access the ticket
const canAccessTicket = (ticket, user) => {
  if (user.role === "admin") {
    return true;
  }

  if (user.role === "customer") {
    return ticket.createdBy.toString() === user.id;
  }

  if (user.role === "agent") {
    return ticket.assignedTo?.toString() === user.id;
  }

  return false;
};

// Add a comment to a ticket
const addComment = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const message = req.body?.message;

    if (!isValidTicketId(ticketId)) {
      return res.status(400).json({
        message: "Invalid ticket ID"
      });
    }

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        message: "Comment message is required and must be a string"
      });
    }

    const trimmedMessage = message.trim();

    if (trimmedMessage.length > MAX_COMMENT_LENGTH) {
      return res.status(400).json({
        message: `Comment cannot exceed ${MAX_COMMENT_LENGTH} characters`
      });
    }

    const ticket = await Ticket.findById(ticketId);

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    if (!canAccessTicket(ticket, req.user)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const comment = await Comment.create({
      ticketId: ticket._id,
      userId: req.user.id,
      message: trimmedMessage
    });

    return res.status(201).json({
      message: "Comment added successfully",
      comment
    });
  } catch (error) {
    console.error("Add comment error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid comment data"
      });
    }

    return res.status(500).json({
      message: "Failed to add comment"
    });
  }
};

// Get comments for a ticket
const getComments = async (req, res) => {
  try {
    const { ticketId } = req.params;

    if (!isValidTicketId(ticketId)) {
      return res.status(400).json({
        message: "Invalid ticket ID"
      });
    }

    const ticket = await Ticket.findById(ticketId);

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    if (!canAccessTicket(ticket, req.user)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const comments = await Comment.find({ ticketId })
      .populate("userId", "name role")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      count: comments.length,
      comments
    });
  } catch (error) {
    console.error("Get comments error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid ticket ID"
      });
    }

    return res.status(500).json({
      message: "Failed to retrieve comments"
    });
  }
};

module.exports = { addComment, getComments };
