
import { useState, useEffect, useRef } from "react";
import "./App.css";

// Safely restore the logged-in user.
const getStoredUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    sessionStorage.removeItem("user");
    sessionStorage.removeItem("token");
    return null;
  }
};

function App() {
  const [isLogin, setIsLogin] = useState(true);
  const [user, setUser] = useState(getStoredUser);

  // Request controllers
  const ticketRequestController = useRef(null);
  const commentRequestController = useRef(null);
  const userRequestController = useRef(null);

  // Authentication
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Tickets
  const [tickets, setTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketError, setTicketError] = useState("");

  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("all");
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState("all");

  // Ticket pagination
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketLimit] = useState(10);
  const [ticketTotal, setTicketTotal] = useState(0);
  const [ticketTotalPages, setTicketTotalPages] = useState(1);

  // Ticket statistics
  const [ticketStats, setTicketStats] = useState({
    totalTickets: 0,
    openCount: 0,
    progressCount: 0,
    resolvedCount: 0,
    closedCount: 0
  });

  // Create ticket
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("technical");
  const [priority, setPriority] = useState("medium");
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Comments
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Ticket updates and assignments
  const [statusChanges, setStatusChanges] = useState({});
  const [priorityChanges, setPriorityChanges] = useState({});
  const [agentIds, setAgentIds] = useState({});
  const [updatingTicketId, setUpdatingTicketId] = useState(null);
  const [assigningTicketId, setAssigningTicketId] = useState(null);

  // Admin user management
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);

  // Always retrieve the latest token.
  const getToken = () => sessionStorage.getItem("token");

  // Login and registration
  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setLoading(true);

    try {
      const endpoint = isLogin ? "login" : "register";

      const response = await fetch(
        `http://localhost:5000/api/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(
            isLogin
              ? { email, password }
              : { name, email, password }
          )
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      if (isLogin) {
        sessionStorage.setItem("token", data.token);
        sessionStorage.setItem("user", JSON.stringify(data.user));

        setUser(data.user);
        setMessage("");
      } else {
        setMessage("Registration successful! Please log in.");
        setIsLogin(true);
        setName("");
        setPassword("");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Retrieve tickets using server-side pagination and filters.
  const fetchTickets = async () => {
    ticketRequestController.current?.abort();

    const controller = new AbortController();
    ticketRequestController.current = controller;

    const currentToken = getToken();

    if (!currentToken) {
      setTicketError("Session expired. Please log in again.");
      setTickets([]);
      setTicketsLoading(false);
      return;
    }

    setTicketsLoading(true);
    setTicketError("");

    try {
      const params = new URLSearchParams({
        page: String(ticketPage),
        limit: String(ticketLimit)
      });

      if (ticketSearch.trim()) {
        params.append("search", ticketSearch.trim());
      }

      if (ticketStatusFilter !== "all") {
        params.append("status", ticketStatusFilter);
      }

      if (ticketPriorityFilter !== "all") {
        params.append("priority", ticketPriorityFilter);
      }

      const response = await fetch(
        `http://localhost:5000/api/tickets?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${currentToken}`
          },
          cache: "no-store",
          signal: controller.signal
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch tickets"
        );
      }

      if (
        controller.signal.aborted ||
        ticketRequestController.current !== controller
      ) {
        return;
      }

      setTickets(
        Array.isArray(data.tickets) ? data.tickets : []
      );

      setTicketTotal(data.totalCount ?? data.count ?? 0);
      setTicketTotalPages(data.totalPages ?? 1);

      if (data.page && data.page !== ticketPage) {
        setTicketPage(data.page);
      }

      if (data.stats) {
        setTicketStats(data.stats);
      }
    } catch (error) {
      if (error.name === "AbortError") return;

      if (ticketRequestController.current === controller) {
        console.error("Ticket retrieval error:", error);
        setTicketError(error.message);
        setTickets([]);
      }
    } finally {
      if (ticketRequestController.current === controller) {
        setTicketsLoading(false);
        ticketRequestController.current = null;
      }
    }
  };

  // Reload tickets when page or filters change.
  useEffect(() => {
    if (!user) return;

    const timer = setTimeout(() => {
      fetchTickets();
    }, 300);

    return () => {
      clearTimeout(timer);

      ticketRequestController.current?.abort();
      ticketRequestController.current = null;
      setTicketsLoading(false);
    };
  }, [
    user,
    ticketPage,
    ticketSearch,
    ticketStatusFilter,
    ticketPriorityFilter
  ]);

  // Retrieve users using server-side pagination.
  const fetchUsers = async () => {
    if (user?.role !== "admin") return;

    userRequestController.current?.abort();

    const controller = new AbortController();
    userRequestController.current = controller;

    setUsersLoading(true);
    setUsersError("");

    try {
      const response = await fetch(
        `http://localhost:5000/api/users?page=${userPage}&limit=10`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${getToken()}`
          },
          cache: "no-store",
          signal: controller.signal
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to retrieve users"
        );
      }

      if (
        controller.signal.aborted ||
        userRequestController.current !== controller
      ) {
        return;
      }

      setUsers(Array.isArray(data.users) ? data.users : []);
      setUserTotalPages(data.totalPages || 1);
    } catch (error) {
      if (error.name === "AbortError") return;

      if (userRequestController.current === controller) {
        console.error("User retrieval error:", error);
        setUsersError(error.message);
        setUsers([]);
      }
    } finally {
      if (userRequestController.current === controller) {
        setUsersLoading(false);
        userRequestController.current = null;
      }
    }
  };

  // Load users when an administrator logs in or changes page.
  useEffect(() => {
    if (user?.role !== "admin") return;

    fetchUsers();

    return () => {
      userRequestController.current?.abort();
      userRequestController.current = null;
      setUsersLoading(false);
    };
  }, [user, userPage]);

  // Create a customer ticket.
  const handleCreateTicket = async (e) => {
    e.preventDefault();

    if (creatingTicket) return;

    setCreatingTicket(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/tickets",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`
          },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category,
            priority
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to create ticket"
        );
      }

      alert("Ticket created successfully!");

      setTitle("");
      setDescription("");
      setCategory("technical");
      setPriority("medium");
      setTicketPage(1);

      await fetchTickets();
    } catch (error) {
      alert(error.message);
    } finally {
      setCreatingTicket(false);
    }
  };

  // Retrieve comments for a selected ticket.
  const fetchComments = async (ticketId) => {
    commentRequestController.current?.abort();

    const controller = new AbortController();
    commentRequestController.current = controller;

    setSelectedTicket(ticketId);
    setComments([]);
    setComment("");
    setCommentsLoading(true);

    try {
      const response = await fetch(
        `http://localhost:5000/api/comments/${ticketId}`,
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          },
          signal: controller.signal
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch comments"
        );
      }

      if (
        controller.signal.aborted ||
        commentRequestController.current !== controller
      ) {
        return;
      }

      setComments(
        Array.isArray(data.comments) ? data.comments : []
      );
    } catch (error) {
      if (error.name === "AbortError") return;

      if (commentRequestController.current === controller) {
        alert(error.message);
      }
    } finally {
      if (commentRequestController.current === controller) {
        setCommentsLoading(false);
        commentRequestController.current = null;
      }
    }
  };

  // Add a comment.
  const handleAddComment = async (e) => {
    e.preventDefault();

    const trimmedComment = comment.trim();

    if (!trimmedComment) {
      alert("Comment cannot be empty.");
      return;
    }

    if (commentSubmitting || !selectedTicket) return;

    const ticketId = selectedTicket;

    setCommentSubmitting(true);

    try {
      const response = await fetch(
        `http://localhost:5000/api/comments/${ticketId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`
          },
          body: JSON.stringify({ message: trimmedComment })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to add comment"
        );
      }

      setComment("");

      // Refresh only if the same ticket is still selected.
      if (selectedTicket === ticketId) {
        await fetchComments(ticketId);
      }
    } catch (error) {
      alert(error.message);
    } finally {
      setCommentSubmitting(false);
    }
  };

  // Update ticket status and priority.
  const handleUpdateTicket = async (ticket) => {
    if (updatingTicketId) return;

    setUpdatingTicketId(ticket._id);

    try {
      const response = await fetch(
        `http://localhost:5000/api/tickets/${ticket._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`
          },
          body: JSON.stringify({
            status: statusChanges[ticket._id] || ticket.status,
            priority: priorityChanges[ticket._id] || ticket.priority
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update ticket"
        );
      }

      alert("Ticket updated successfully!");
      await fetchTickets();
    } catch (error) {
      alert(error.message);
    } finally {
      setUpdatingTicketId(null);
    }
  };

  // Assign a ticket to an agent.
  const handleAssignTicket = async (ticketId) => {
    const agentId = agentIds[ticketId]?.trim();

    if (!agentId) {
      alert("Please enter an Agent ID.");
      return;
    }

    if (assigningTicketId) return;

    setAssigningTicketId(ticketId);

    try {
      const response = await fetch(
        `http://localhost:5000/api/tickets/${ticketId}/assign`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`
          },
          body: JSON.stringify({ agentId })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to assign ticket"
        );
      }

      alert("Ticket assigned successfully!");

      setAgentIds((previous) => ({
        ...previous,
        [ticketId]: ""
      }));

      await fetchTickets();
    } catch (error) {
      alert(error.message);
    } finally {
      setAssigningTicketId(null);
    }
  };

  // Logout.
  const handleLogout = () => {
    ticketRequestController.current?.abort();
    commentRequestController.current?.abort();
    userRequestController.current?.abort();

    ticketRequestController.current = null;
    commentRequestController.current = null;
    userRequestController.current = null;

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    setUser(null);
    setIsLogin(true);
    setName("");
    setEmail("");
    setPassword("");
    setMessage("");
    setLoading(false);

    setTickets([]);
    setTicketsLoading(false);
    setTicketError("");

    setComments([]);
    setSelectedTicket(null);
    setComment("");
    setCommentsLoading(false);
    setCommentSubmitting(false);

    setUsers([]);
    setUsersLoading(false);
    setUsersError("");
    setUserFilter("all");
    setUserSearch("");
    setUserPage(1);
    setUserTotalPages(1);

    setTicketSearch("");
    setTicketStatusFilter("all");
    setTicketPriorityFilter("all");
    setTicketPage(1);
    setTicketTotal(0);
    setTicketTotalPages(1);

    setTicketStats({
      totalTickets: 0,
      openCount: 0,
      progressCount: 0,
      resolvedCount: 0,
      closedCount: 0
    });

    setCreatingTicket(false);
    setUpdatingTicketId(null);
    setAssigningTicketId(null);
  };

  // Dashboard
  if (user) {
    const isCustomer = user.role === "customer";
    const isAgent = user.role === "agent";
    const isAdmin = user.role === "admin";

    // Filter the users currently loaded on this page.
    const filteredUsers = users.filter((item) => {
      const matchesRole =
        userFilter === "all" || item.role === userFilter;

      const searchTerm = userSearch.trim().toLowerCase();

      const matchesSearch =
        (item.name || "").toLowerCase().includes(searchTerm) ||
        (item.email || "").toLowerCase().includes(searchTerm) ||
        (item._id || "").toLowerCase().includes(searchTerm);

      return matchesRole && matchesSearch;
    });

    return (
      <div className="app-container">
        <div className="auth-card">

          <div className="brand">
            <h1>ResolveIT<span>.</span></h1>
            <p>Support made simple.</p>
          </div>

          <h2>Welcome, {user.name}!</h2>

          <p className="subtitle">
            {isCustomer
              ? "Customer Dashboard"
              : isAgent
                ? "Support Agent Dashboard"
                : "Administrator Dashboard"}
          </p>

          <div className="dashboard-info">
            <p><strong>Name:</strong> {user.name}</p>
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>Role:</strong> {user.role}</p>
          </div>

          {isAdmin && (
            <>
              <h3>Support Statistics</h3>

              <div className="dashboard-info">
                <p><strong>Total Tickets:</strong> {ticketStats.totalTickets}</p>
                <p><strong>Open Tickets:</strong> {ticketStats.openCount}</p>
                <p><strong>In Progress:</strong> {ticketStats.progressCount}</p>
                <p><strong>Resolved:</strong> {ticketStats.resolvedCount}</p>
                <p><strong>Closed:</strong> {ticketStats.closedCount}</p>
              </div>

              {/* Admin User Management */}
              <h3>User Management</h3>

              <div className="dashboard-info">
                <p>
                  <strong>Total Users:</strong>{" "}
                  {usersLoading ? "Loading..." : users.length}
                </p>

                <div className="form-group">
                  <label>Filter Users by Role</label>
                  <select
                    value={userFilter}
                    onChange={(e) => setUserFilter(e.target.value)}
                  >
                    <option value="all">All Users</option>
                    <option value="customer">Customers</option>
                    <option value="agent">Agents</option>
                    <option value="admin">Administrators</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Search Users</label>
                  <input
                    type="text"
                    placeholder="Search by name, email or user ID..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  onClick={fetchUsers}
                  disabled={usersLoading}
                >
                  {usersLoading ? "Loading Users..." : "Refresh Users"}
                </button>
              </div>

              {usersLoading && <p>Loading users...</p>}

              {usersError && (
                <p className="message">
                  User error: {usersError}
                </p>
              )}

              {!usersLoading && !usersError && filteredUsers.length === 0 && (
                <p>No matching users found on this page.</p>
              )}

              {!usersLoading && !usersError && filteredUsers.map((item) => (
                <div className="dashboard-info" key={item._id}>
                  <h4>{item.name}</h4>
                  <p><strong>Email:</strong> {item.email}</p>
                  <p><strong>Role:</strong> {item.role}</p>
                  <p><strong>User ID:</strong> {item._id}</p>
                </div>
              ))}

              {!usersLoading && !usersError && (
                <div className="dashboard-info">
                  <p>
                    Page {userPage} of {userTotalPages}
                  </p>

                  <button
                    type="button"
                    disabled={userPage <= 1}
                    onClick={() => setUserPage((page) => page - 1)}
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={userPage >= userTotalPages}
                    onClick={() => setUserPage((page) => page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}

          {isCustomer && (
            <>
              <h3>Create a Support Ticket</h3>

              <form onSubmit={handleCreateTicket}>
                <div className="form-group">
                  <label>Ticket Title</label>
                  <input
                    type="text"
                    placeholder="Enter ticket title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={200}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    placeholder="Describe your issue"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={5000}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="technical">Technical</option>
                    <option value="billing">Billing</option>
                    <option value="account">Account</option>
                    <option value="general">General</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <button type="submit" disabled={creatingTicket}>
                  {creatingTicket ? "Creating Ticket..." : "Create Ticket"}
                </button>
              </form>
            </>
          )}

          <h3>
            {isCustomer
              ? "My Support Tickets"
              : isAgent
                ? "Assigned Support Tickets"
                : "All Support Tickets"}
          </h3>

          <div className="dashboard-info">
            <div className="form-group">
              <label>Search Tickets</label>
              <input
                type="text"
                placeholder="Search by title, description or category..."
                value={ticketSearch}
                onChange={(e) => {
                  setTicketSearch(e.target.value);
                  setTicketPage(1);
                }}
              />
            </div>

            <div className="form-group">
              <label>Filter by Status</label>
              <select
                value={ticketStatusFilter}
                onChange={(e) => {
                  setTicketStatusFilter(e.target.value);
                  setTicketPage(1);
                }}
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="in-progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div className="form-group">
              <label>Filter by Priority</label>
              <select
                value={ticketPriorityFilter}
                onChange={(e) => {
                  setTicketPriorityFilter(e.target.value);
                  setTicketPage(1);
                }}
              >
                <option value="all">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <button
              type="button"
              onClick={fetchTickets}
              disabled={ticketsLoading}
            >
              {ticketsLoading ? "Refreshing..." : "Refresh Tickets"}
            </button>
          </div>

          <p>
            <strong>Matching Tickets:</strong> {ticketTotal}
          </p>

          {ticketsLoading && <p>Loading tickets...</p>}

          {ticketError && (
            <p className="message">
              Ticket error: {ticketError}
            </p>
          )}

          {!ticketsLoading && !ticketError && tickets.length === 0 && (
            <p>No tickets found.</p>
          )}

          {!ticketsLoading && !ticketError && tickets.map((ticket) => (
            <div className="dashboard-info" key={ticket._id}>
              <h4>{ticket.title}</h4>

              <p>{ticket.description}</p>
              <p><strong>Status:</strong> {ticket.status}</p>
              <p><strong>Priority:</strong> {ticket.priority}</p>
              <p><strong>Category:</strong> {ticket.category}</p>

              {isAdmin && (
                <>
                  <p>
                    <strong>Customer:</strong>{" "}
                    {ticket.createdBy?.name || "Unknown"}
                  </p>

                  <p>
                    <strong>Assigned Agent:</strong>{" "}
                    {ticket.assignedTo?.name || "Not assigned"}
                  </p>

                  <div className="form-group">
                    <label>Agent ID</label>
                    <input
                      type="text"
                      placeholder="Enter agent MongoDB ID"
                      value={agentIds[ticket._id] || ""}
                      onChange={(e) =>
                        setAgentIds((previous) => ({
                          ...previous,
                          [ticket._id]: e.target.value
                        }))
                      }
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAssignTicket(ticket._id)}
                    disabled={assigningTicketId === ticket._id}
                  >
                    {assigningTicketId === ticket._id
                      ? "Assigning..."
                      : "Assign to Agent"}
                  </button>
                </>
              )}

              {!isCustomer && (
                <>
                  <div className="form-group">
                    <label>Update Status</label>
                    <select
                      value={statusChanges[ticket._id] || ticket.status}
                      onChange={(e) =>
                        setStatusChanges((previous) => ({
                          ...previous,
                          [ticket._id]: e.target.value
                        }))
                      }
                    >
                      <option value="open">Open</option>
                      <option value="in-progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Update Priority</label>
                    <select
                      value={priorityChanges[ticket._id] || ticket.priority}
                      onChange={(e) =>
                        setPriorityChanges((previous) => ({
                          ...previous,
                          [ticket._id]: e.target.value
                        }))
                      }
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpdateTicket(ticket)}
                    disabled={updatingTicketId === ticket._id}
                  >
                    {updatingTicketId === ticket._id
                      ? "Saving..."
                      : "Save Changes"}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => fetchComments(ticket._id)}
                disabled={commentsLoading && selectedTicket === ticket._id}
              >
                {commentsLoading && selectedTicket === ticket._id
                  ? "Loading Comments..."
                  : "View Comments"}
              </button>

              {selectedTicket === ticket._id && (
                <div>
                  <h4>Ticket Discussion</h4>

                  {commentsLoading && <p>Loading comments...</p>}

                  {!commentsLoading && comments.length === 0 && (
                    <p>No comments yet.</p>
                  )}

                  {!commentsLoading && comments.map((item) => (
                    <div key={item._id}>
                      <p>
                        <strong>{item.userId?.name || "User"}:</strong>{" "}
                        {item.message}
                      </p>
                    </div>
                  ))}

                  <form onSubmit={handleAddComment}>
                    <div className="form-group">
                      <label>Add a Comment</label>
                      <textarea
                        placeholder="Write your message..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        maxLength={1000}
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={commentSubmitting || !comment.trim()}
                    >
                      {commentSubmitting ? "Sending..." : "Send Comment"}
                    </button>
                  </form>
                </div>
              )}
            </div>
          ))}

          {/* Ticket pagination */}
          {!ticketsLoading && !ticketError && (
            <div className="dashboard-info">
              <p>Page {ticketPage} of {ticketTotalPages}</p>

              <p>
                Showing {tickets.length} of {ticketTotal} matching tickets
              </p>

              <button
                type="button"
                disabled={ticketPage <= 1}
                onClick={() => setTicketPage((page) => page - 1)}
              >
                Previous
              </button>

              <button
                type="button"
                disabled={ticketPage >= ticketTotalPages}
                onClick={() => setTicketPage((page) => page + 1)}
              >
                Next
              </button>
            </div>
          )}

          <button type="button" onClick={handleLogout}>
            Logout
          </button>

        </div>
      </div>
    );
  }

  // Login and registration page
  return (
    <div className="app-container">
      <div className="auth-card">

        <div className="brand">
          <h1>ResolveIT<span>.</span></h1>
          <p>Support made simple.</p>
        </div>

        <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>

        <p className="subtitle">
          {isLogin
            ? "Sign in to manage your support tickets."
            : "Join ResolveIT and get the support you need."}
        </p>

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading
              ? "Please wait..."
              : isLogin
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>

        {message && <p className="message">{message}</p>}

        <p className="toggle-text">
          {isLogin
            ? "Don't have an account?"
            : "Already have an account?"}

          <button
            type="button"
            className="toggle-button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage("");
            }}
          >
            {isLogin ? "Sign Up" : "Sign In"}
          </button>
        </p>

      </div>
    </div>
  );
}

export default App;
