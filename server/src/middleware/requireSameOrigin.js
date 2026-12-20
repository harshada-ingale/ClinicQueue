export function requireSameOrigin(request, _response, next) {
  const origin = request.get("origin");
  const expectedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

  if (origin !== expectedOrigin) {
    return next({ status: 403, message: "Request origin is not allowed." });
  }

  return next();
}
