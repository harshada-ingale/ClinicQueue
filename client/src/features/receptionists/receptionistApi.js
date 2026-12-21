const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/receptionists${path}`, {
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

export async function searchPatients(search = "") {
  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  const suffix = query.size ? `?${query.toString()}` : "";
  const result = await request(`/patients${suffix}`, { method: "GET", headers: {} });
  return result.patients;
}

export async function registerPatient(details) {
  const result = await request("/patients", {
    method: "POST",
    body: JSON.stringify(details),
  });
  return result.patient;
}
