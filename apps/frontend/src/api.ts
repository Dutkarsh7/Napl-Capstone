import {
  AuthResponse,
  User,
  Medicine,
  MedicinesListResponse,
  Prescription,
  Order,
} from './types';

const API_BASE = 'http://localhost:8080/api';

class ApiClient {
  private token: string | null = null;
  private currentUser: User | null = null;

  constructor() {
    this.token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (this.token && isJwtExpired(this.token)) {
      this.logout();
      return;
    }
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch {
        this.currentUser = null;
      }
    }
  }

  public getToken(): string | null {
    return this.token;
  }

  public getCurrentUser(): User | null {
    return this.currentUser;
  }

  public setAuth(token: string, user: User) {
    this.token = token;
    this.currentUser = user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }

  public logout() {
    this.token = null;
    this.currentUser = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE}${endpoint}`;
    const headers = new Headers(options.headers || {});

    if (this.token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 && !endpoint.startsWith('/auth/')) {
        this.logout();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('auth-expired'));
        }
        throw new Error('Session expired. Please sign in again.');
      }
      const errMsg = data && data.error ? data.error : `HTTP ${response.status}: Request failed`;
      throw new Error(errMsg);
    }

    return data as T;
  }

  // Auth
  public async login(email: string, password: string): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setAuth(res.token, res.user);
    return res;
  }

  public async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    this.setAuth(res.token, res.user);
    return res;
  }

  public async getMe(): Promise<User> {
    const user = await this.request<User>('/me');
    this.currentUser = user;
    localStorage.setItem('user', JSON.stringify(user));
    return user;
  }

  // Medicines
  public async getMedicines(
    query: string = '',
    page: number = 1,
    limit: number = 20,
    rx?: boolean | null,
    ethicalOnly: boolean = false
  ): Promise<MedicinesListResponse> {
    const params = new URLSearchParams({
      q: query,
      page: page.toString(),
      limit: limit.toString(),
    });
    if (rx !== undefined && rx !== null) {
      params.append('rx', rx ? 'true' : 'false');
    }
    if (ethicalOnly) {
      params.append('ethical', 'true');
    }
    return this.request<MedicinesListResponse>(`/medicines?${params.toString()}`);
  }

  public async getMedicine(id: string): Promise<Medicine> {
    return this.request<Medicine>(`/medicines/${id}`);
  }

  public async createMedicine(med: Partial<Medicine>): Promise<Medicine> {
    return this.request<Medicine>('/medicines', {
      method: 'POST',
      body: JSON.stringify(med),
    });
  }

  // Prescriptions & Ethical Medicine Generation
  public async uploadPrescription(file: File): Promise<Prescription> {
    const formData = new FormData();
    formData.append('file', file);

    return this.request<Prescription>('/prescriptions', {
      method: 'POST',
      body: formData,
    });
  }

  public async getMyPrescriptions(): Promise<Prescription[]> {
    return this.request<Prescription[]>('/prescriptions/mine');
  }

  public async getPrescription(id: string): Promise<Prescription> {
    return this.request<Prescription>(`/prescriptions/${id}`);
  }

  public getPrescriptionFileUrl(id: string): string {
    return `${API_BASE}/prescriptions/${id}/file`;
  }

  public async fetchPrescriptionFileBlob(id: string): Promise<{ url: string; contentType: string }> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const resp = await fetch(`${API_BASE}/prescriptions/${id}/file`, { headers });
    if (!resp.ok) {
      throw new Error(`Failed to load prescription file (HTTP ${resp.status})`);
    }
    const blob = await resp.blob();
    return {
      url: URL.createObjectURL(blob),
      contentType: blob.type || 'application/octet-stream',
    };
  }

  // Orders (Student Cart Checkout -> Pharmacist Review Mode)
  public async createOrder(
    items: { medicine_id: string; quantity: number }[],
    prescriptionId?: string
  ): Promise<Order> {
    return this.request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        prescription_id: prescriptionId || null,
        items,
      }),
    });
  }

  public async getMyOrders(): Promise<Order[]> {
    return this.request<Order[]>('/orders/mine');
  }

  public async getAllOrders(statusFilter: string = ''): Promise<Order[]> {
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    return this.request<Order[]>(`/orders${qs}`);
  }

  public async reviewOrder(id: string, action: 'APPROVE' | 'REJECT', note: string): Promise<Order> {
    return this.request<Order>(`/orders/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
  }
}

export const api = new ApiClient();

function isJwtExpired(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 < Date.now();
    }
  } catch {
    return false;
  }
  return false;
}
