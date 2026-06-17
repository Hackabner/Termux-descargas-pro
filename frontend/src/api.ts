import { storage } from "@/src/utils/storage";

const BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
const TOKEN_KEY = "starpay_token";

export async function getToken(): Promise<string> {
  return (await storage.secureGet(TOKEN_KEY, "")) || "";
}
export async function setToken(t: string) {
  await storage.secureSet(TOKEN_KEY, t);
}
export async function clearToken() {
  await storage.secureRemove(TOKEN_KEY);
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  let body: any = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const detail =
      (body && body.detail) || (typeof body === "string" ? body : "Error de red");
    throw new ApiError(detail, res.status);
  }
  return body as T;
}

export type Client = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  plan_name: string;
  monthly_amount: number;
  currency: string;
  due_date: string | null;
  notes: string;
  balance: number;
  status: "paid" | "pending" | "overdue";
  created_at: string;
};

export type Txn = {
  id: string;
  client_id: string;
  client_name: string;
  type: "charge" | "payment";
  amount: number;
  note: string;
  method: string;
  date: string;
};

export const api = {
  // auth
  register: (name: string, email: string, password: string) =>
    request<{ session_token: string; user: any }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ session_token: string; user: any }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  googleSession: (session_id: string) =>
    request<{ session_token: string; user: any }>("/auth/session", {
      method: "POST",
      body: JSON.stringify({ session_id }),
    }),
  me: () => request<any>("/auth/me"),
  logout: () => request<any>("/auth/logout", { method: "POST" }),

  // clients
  dashboard: () => request<any>("/dashboard"),
  clients: (search = "") =>
    request<Client[]>(`/clients${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  client: (id: string) => request<Client & { transactions: Txn[] }>(`/clients/${id}`),
  createClient: (data: Partial<Client> & { initial_debt?: number }) =>
    request<Client>("/clients", { method: "POST", body: JSON.stringify(data) }),
  updateClient: (id: string, data: Partial<Client>) =>
    request<Client>(`/clients/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteClient: (id: string) =>
    request<any>(`/clients/${id}`, { method: "DELETE" }),
  addPayment: (id: string, amount: number, note = "", method = "") =>
    request<{ client: Client; transaction: Txn }>(`/clients/${id}/payments`, {
      method: "POST",
      body: JSON.stringify({ amount, note, method }),
    }),
  addCharge: (id: string, amount: number, note = "") =>
    request<{ client: Client; transaction: Txn }>(`/clients/${id}/charges`, {
      method: "POST",
      body: JSON.stringify({ amount, note }),
    }),
};

export { ApiError };
