import { unauthorized } from "../lib/errors.js";
import { verifySession } from "../lib/session.js";
import { findUserById } from "../services/users.js";

export async function userFromJwt(jwt) {
  const id = jwt && (await verifySession(jwt));
  return id ? findUserById(id) : null;
}

export async function requireAuth(req, _res, next) {
  const [scheme, jwt] = (req.headers.authorization ?? "").split(" ");
  const user = scheme === "Bearer" ? await userFromJwt(jwt) : null;
  if (!user) throw unauthorized();
  req.user = user;
  next();
}
