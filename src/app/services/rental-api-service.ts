import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';

export interface RentalItem {
  _id: string;
  name: string;
  description?: string;
  category: string;
  image: string;
  dailyRent: number;
  buyPrice: number;
  quantity?: number;
  availableQuantity?: number;
  status?: string;
}

export interface RentalClient {
  _id: string;
  name: string;
  email: string;
}

export interface RentalRecord {
  _id: string;
  itemId: RentalItem;
  clientId: RentalClient;
  startDate: string | null;
  days: number;
  totalRent: number;
  status: 'pending' | 'approved' | 'active' | 'returned' | 'purchased' | 'rejected';
  buyDate: string | null;
  purchasePrice: number | null;
  createdAt: string;
}

export interface AdminStats {
  totalItems: number;
  clients: number;
  activeRentals: number;
  pendingRentals: number;
  rentalRevenue: number;
  salesRevenue: number;
  totalRevenue: number;
}

export interface ItemInput {
  name: string;
  description: string;
  image: string;
  category: string;
  dailyRent: number;
  buyPrice: number;
  quantity: number;
}

@Injectable({ providedIn: 'root' })
export class RentalApiService {
  private readonly baseUrl = 'http://localhost:3000/api';

  constructor(private readonly http: HttpClient) {}

  getItems(filters: {
    search?: string;
    category?: string;
    minPrice?: number | null;
    maxPrice?: number | null;
    available?: boolean;
  } = {}) {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.category) params = params.set('category', filters.category);
    if (filters.minPrice !== null && filters.minPrice !== undefined) params = params.set('minPrice', filters.minPrice);
    if (filters.maxPrice !== null && filters.maxPrice !== undefined) params = params.set('maxPrice', filters.maxPrice);
    if (filters.available) params = params.set('available', 'true');
    return this.http.get<{ items: RentalItem[] }>(`${this.baseUrl}/items`, { params });
  }

  createItem(item: ItemInput) {
    return this.http.post<{ item: RentalItem }>(`${this.baseUrl}/items`, item);
  }

  updateItem(id: string, item: ItemInput) {
    return this.http.put<{ item: RentalItem }>(`${this.baseUrl}/items/${id}`, item);
  }

  deleteItem(id: string) {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/items/${id}`);
  }

  requestRental(itemId: string, days: number) {
    return this.http.post<{ rental: RentalRecord }>(`${this.baseUrl}/rentals`, { itemId, days });
  }

  getMyRentals() {
    return this.http.get<{ rentals: RentalRecord[] }>(`${this.baseUrl}/rentals/mine`);
  }

  getAllRentals() {
    return this.http.get<{ rentals: RentalRecord[] }>(`${this.baseUrl}/rentals`);
  }

  approveRental(id: string) {
    return this.http.put<{ rental: RentalRecord }>(`${this.baseUrl}/rentals/${id}/approve`, {});
  }

  rejectRental(id: string) {
    return this.http.put<{ rental: RentalRecord }>(`${this.baseUrl}/rentals/${id}/reject`, {});
  }

  returnRental(id: string) {
    return this.http.put<{ rental: RentalRecord }>(`${this.baseUrl}/rentals/${id}/return`, {});
  }

  buyRental(id: string) {
    return this.http.put<{ rental: RentalRecord }>(`${this.baseUrl}/rentals/${id}/buy`, {});
  }

  getDashboard() {
    return this.http.get<{ stats: AdminStats }>(`${this.baseUrl}/admin/dashboard`);
  }

  getClients() {
    return this.http.get<{ clients: RentalClient[] }>(`${this.baseUrl}/admin/clients`);
  }

  registerAdmin(name: string, email: string, password: string) {
    return this.http.post<{ user: { id: string; name: string; email: string; role: 'admin' } }>(
      `${this.baseUrl}/auth/admin/register`,
      { name, email, password }
    );
  }
}
