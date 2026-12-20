export function authorizeRole(...allowedRoles) {
  return function checkRole(request, _response, next) {
    if (!request.user) {
      return next({ status: 401, message: "Authentication required." });
    }
    if (!allowedRoles.includes(request.user.role)) {
      return next({ status: 403, message: "You are not authorized to access this resource." });
    }
    return next();
  };
}
