const stationManagerMiddleware = (req, res, next) => {
  const access = req.stationAccess;

  if (!access) {
    return res.status(500).json({
      message: "Station access was not checked",
    });
  }

  const allowed = access.isAdmin || access.isOwner || access.isManager;

  if (!allowed) {
    return res.status(403).json({
      message: "Manager or owner access required",
    });
  }

  next();
};

module.exports = stationManagerMiddleware;