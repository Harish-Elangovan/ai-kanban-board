import { forbidden, notFound } from "../lib/errors.js";
import { uuid } from "../lib/validation.js";
import { membershipOf } from "../services/boards.js";

// router.param handler: ensures the caller belongs to :boardId and records their role.
export async function loadBoardAccess(req, _res, next, boardId) {
  if (!uuid.safeParse(boardId).success) throw notFound("Board not found");
  req.boardRole = (await membershipOf(boardId, req.user.id)).role;
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.boardRole)) throw forbidden();
    next();
  };

export const requireManager = requireRole("owner", "admin");
