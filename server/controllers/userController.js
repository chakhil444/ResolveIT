
const User = require("../models/User");

// Parse positive integers safely.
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

// Get users with pagination and optional role filtering.
const getUsers = async (req, res) => {
  try {
    const pageInput = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10);

    if (pageInput === null || limit === null || limit > 50) {
      return res.status(400).json({
        message: "Page must be a positive integer and limit must be between 1 and 50"
      });
    }

    const { role } = req.query;

    if (role !== undefined && typeof role !== "string") {
      return res.status(400).json({
        message: "Role must be a single value"
      });
    }

    const validRoles = ["customer", "agent", "admin"];

    if (role !== undefined && !validRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid user role"
      });
    }

    const filter = {};

    if (role !== undefined) {
      filter.role = role;
    }

    const totalCount = await User.countDocuments(filter);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    const page = Math.min(pageInput, totalPages);
    const skip = (page - 1) * limit;

    const users = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return res.status(200).json({
      count: users.length,
      totalCount,
      page,
      limit,
      totalPages,
      users
    });
  } catch (error) {
    console.error("Get users error:", error);

    return res.status(500).json({
      message: "Failed to retrieve users"
    });
  }
};

module.exports = { getUsers };
