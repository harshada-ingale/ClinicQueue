const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/auth${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "content-type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Unable to reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return null;

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(payload?.error?.message || "The request could not be completed.");
  }

  return payload;
}

export function registerPatient({ name, email, password }) {
  return request("/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export function login({ email, password }) {
  return request("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logout() {
  return request("/logout", { method: "POST", body: "{}" });
}

export function getCurrentUser() {
  return request("/me", { method: "GET", headers: {} });
}
