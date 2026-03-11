  // backend/middleware/role.js
  module.exports = function requireRole(roles) {
    // allow requireRole("admin") or requireRole(["admin","doctor"])
    const allowed = Array.isArray(roles) ? roles : [roles];
    return (req, res, next) => {
      if (!req.user || !req.user.role) {
        return res.status(401).json({ ok: false, message: "Unauthorized" });
      }
      if (!allowed.includes(req.user.role)) {
        return res.status(403).json({ ok: false, message: "Forbidden" });
      }
      next();
    };
  };