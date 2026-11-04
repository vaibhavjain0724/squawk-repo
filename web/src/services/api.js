const API_BASE_URL = import.meta.env.VITE_API_URL;

async function request(path, body, fallbackMessage) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || fallbackMessage);
  }

  return data;
}

export function loginUser(credentials) {
  return request("/api/auth/login", credentials, "Login failed");
}

export function signupUser(credentials) {
  return request("/api/auth/signup", credentials, "Could not create account");
}