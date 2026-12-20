export function errorHandler(error, _request, response, _next) {
  if (response.headersSent) return;

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const message = status === 500 ? "An unexpected error occurred." : error.message;

  if (status === 500) {
    console.error("Request failed:", error);
  }

  response.status(status).json({ error: { message } });
}
