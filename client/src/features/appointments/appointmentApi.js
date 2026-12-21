const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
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

export async function listDoctors() {
  return (await request("/api/appointments/doctors")).doctors;
}

export async function listReceptionistDoctors() {
  return (await request("/api/receptionists/doctors")).doctors;
}

export async function listAvailableDates(doctorId) {
  const query = new URLSearchParams({ doctorId });
  return (await request(`/api/appointments/availability/dates?${query}`)).dates;
}

export async function listAvailableSlots(doctorId, date) {
  const query = new URLSearchParams({ doctorId, date });
  return (await request(`/api/appointments/availability?${query}`)).slots;
}

export async function bookAppointment(slotId) {
  return (await request("/api/appointments", {
    method: "POST",
    body: JSON.stringify({ slotId }),
  })).appointment;
}

export async function getPatientAppointments() {
  return (await request("/api/patients/me/appointments")).appointments;
}

export async function getDoctorAppointments(date) {
  const query = new URLSearchParams({ date });
  return (await request(`/api/doctors/appointments?${query}`)).appointments;
}

export async function updateDoctorAppointment(appointmentId, status) {
  return (await request(`/api/doctors/appointments/${appointmentId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })).appointment;
}

export async function createAvailability(doctorId, startsAt) {
  return (await request("/api/receptionists/availability", {
    method: "POST",
    body: JSON.stringify({ doctorId, startsAt }),
  })).slot;
}

export async function listReceptionistAvailableSlots(doctorId, date) {
  const query = new URLSearchParams({ doctorId, date });
  return (await request(`/api/receptionists/availability?${query}`)).slots;
}

export async function deleteAvailability(slotId) {
  return request(`/api/receptionists/availability/${slotId}`, { method: "DELETE" });
}

export async function getReceptionistAppointments(date) {
  const query = new URLSearchParams({ date });
  return (await request(`/api/receptionists/appointments?${query}`)).appointments;
}

export async function createReceptionistAppointment(patientId, slotId) {
  return (await request("/api/receptionists/appointments", {
    method: "POST",
    body: JSON.stringify({ patientId, slotId }),
  })).appointment;
}

export async function updateReceptionistAppointment(appointmentId, status) {
  return (await request(`/api/receptionists/appointments/${appointmentId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })).appointment;
}
