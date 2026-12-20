const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/patients${path}`, {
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

  let payload;
  try {
    payload = response.status === 204 ? null : await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(payload?.error?.message || "The request could not be completed.");
  }

  return payload;
}

export async function getPatientProfile() {
  const result = await request("/me", { method: "GET", headers: {} });
  return result.user;
}

export async function updatePatientProfile(updates) {
  const result = await request("/me", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
  return result.user;
}

export function getPatientAppointments() {
  return request("/me/appointments", { method: "GET", headers: {} });
}
