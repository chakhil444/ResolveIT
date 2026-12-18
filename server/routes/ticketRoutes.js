const express = require("express");
const router = express.Router();
const {
  createTicket,
  getTickets,
  updateTicket,
  assignTicket
} = require("../controllers/ticketController");
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
router.post("/", protect, createTicket);
router.put("/:id", protect, authorize("agent", "admin"), updateTicket);
router.put(
  "/:id/assign",
  protect,
  authorize("admin"),
  assignTicket
);
router.get("/", protect, getTickets);

module.exports = router;