// Small helper for calling the TeamPulse server. It adds the login token to every request.
const API_URL = import.meta.env.VITE_BACKEND_URL || "";

export const api = async (path, { method = "GET", body } = {}) => {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });


  const data = await response.json().catch(() => ({}));

  // Token missing, expired or the account was deactivated: send the person back to login
  if (response.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("mustChangePassword");
    window.location.href = "/login";
    throw new Error(data.message || "Session expired. Please log in again.");
  }

  // Temporary password not changed yet: the server blocks everything except the password change
  if (response.status === 403 && data.code === "PASSWORD_CHANGE_REQUIRED") {
    localStorage.setItem("mustChangePassword", "1");
    window.location.href = "/change-password";
    throw new Error(data.message);
  }

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
};