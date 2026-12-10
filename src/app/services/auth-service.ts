import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'client';
}

interface LoginResponse {
  token: string;
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly baseUrl = 'http://localhost:3000/api/auth';
  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());

  constructor(private readonly http: HttpClient) {}

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/login`, { email, password }).pipe(
      tap((response) => this.saveSession(response.token, response.user))
    );
  }

  register(name: string, email: string, password: string) {
    return this.http.post<{ user: AuthUser }>(`${this.baseUrl}/register`, { name, email, password });
  }

  logout(): void {
    localStorage.removeItem('rental_token');
    localStorage.removeItem('rental_user');
    this.currentUser.set(null);
  }

  token(): string | null {
    return localStorage.getItem('rental_token');
  }

  private saveSession(token: string, user: AuthUser): void {
    localStorage.setItem('rental_token', token);
    localStorage.setItem('rental_user', JSON.stringify(user));
    this.currentUser.set(user);
  }

  private readStoredUser(): AuthUser | null {
    try {
      const user = localStorage.getItem('rental_user');
      if (!user) return null;
      const parsed: unknown = JSON.parse(user);
      if (typeof parsed !== 'object' || parsed === null) throw new Error('Stored user is invalid.');
      const candidate = parsed as Partial<AuthUser>;
      if (
        typeof candidate.id !== 'string' ||
        typeof candidate.name !== 'string' ||
        typeof candidate.email !== 'string' ||
        (candidate.role !== 'admin' && candidate.role !== 'client')
      ) {
        throw new Error('Stored user is invalid.');
      }
      return candidate as AuthUser;
    } catch {
      localStorage.removeItem('rental_user');
      localStorage.removeItem('rental_token');
      return null;
    }
  }
}
