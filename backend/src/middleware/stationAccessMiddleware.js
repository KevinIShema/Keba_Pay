const { getStationAccessByBranchCode } = require("../utils/stationAccess");

const stationAccessMiddleware = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { branchCode } = req.params;

    const { branchExists, access } = await getStationAccessByBranchCode({
      userId,
      branchCode,
    });

    if (!branchExists) {
      return res.status(404).json({
        message: "Station branch not found",
      });
    }

    const allowed =
      access.isAdmin ||
      access.isOwner ||
      access.isManager ||
      access.isAttendant;

    if (!allowed) {
      return res.status(403).json({
        message: "You do not have access to this station",
      });
    }

    req.stationAccess = access;

    next();
  } catch (error) {
    console.error("Station access middleware error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = stationAccessMiddleware;