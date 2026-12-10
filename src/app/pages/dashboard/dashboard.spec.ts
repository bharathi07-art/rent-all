import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { Dashboard } from './dashboard';
import { AuthService, AuthUser } from '../../services/auth-service';
import { RentalApiService, RentalItem } from '../../services/rental-api-service';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;
  let api: {
    getItems: ReturnType<typeof vi.fn>;
    getMyRentals: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const item: RentalItem = {
      _id: 'toyota-corolla',
      name: 'Toyota Corolla',
      description: 'Comfortable sedan',
      category: 'Sedan',
      image: '',
      dailyRent: 45,
      buyPrice: 24000,
      quantity: 2,
      availableQuantity: 2,
      status: 'available'
    };
    api = {
      getItems: vi.fn().mockReturnValue(of({ items: [item] })),
      getMyRentals: vi.fn().mockReturnValue(of({ rentals: [] }))
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        { provide: RentalApiService, useValue: api },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<AuthUser | null>({
              id: 'client-id',
              name: 'Client',
              email: 'client@example.com',
              role: 'client'
            })
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads and displays available database items in the client catalog', () => {
    expect(api.getItems).toHaveBeenCalledWith(expect.objectContaining({ available: true }));
    expect(fixture.nativeElement.textContent).toContain('Toyota Corolla');
  });
});
