import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth-service';
import {
  AdminStats,
  ItemInput,
  RentalApiService,
  RentalClient,
  RentalItem,
  RentalRecord
} from '../../services/rental-api-service';

@Component({
  selector: 'pw-dashboard',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(RentalApiService);
  private readonly auth = inject(AuthService);

  readonly user = this.auth.currentUser;
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly items = signal<RentalItem[]>([]);
  readonly rentals = signal<RentalRecord[]>([]);
  readonly clients = signal<RentalClient[]>([]);
  readonly stats = signal<AdminStats | null>(null);
  readonly selectedItem = signal<RentalItem | null>(null);
  readonly selectedRentalItem = signal<RentalItem | null>(null);
  readonly error = signal('');
  readonly notice = signal('');

  readonly itemForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', Validators.maxLength(2000)],
    image: [''],
    category: ['', [Validators.required, Validators.maxLength(80)]],
    dailyRent: [0, [Validators.required, Validators.min(0)]],
    buyPrice: [0, [Validators.required, Validators.min(0)]],
    quantity: [1, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]]
  });
  readonly adminForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]]
  });
  readonly filterForm = this.fb.group({
    search: this.fb.nonNullable.control(''),
    category: this.fb.nonNullable.control(''),
    minPrice: this.fb.control<number | null>(null, Validators.min(0)),
    maxPrice: this.fb.control<number | null>(null, Validators.min(0))
  });
  readonly rentalForm = this.fb.nonNullable.group({
    days: [1, [Validators.required, Validators.min(1), Validators.max(365), Validators.pattern(/^\d+$/)]]
  });

  ngOnInit(): void {
    if (this.isAdmin()) this.loadAdminDashboard();
    else {
      this.loadItems();
      this.loadClientRentals();
    }
  }

  loadItems(filters = this.filterForm.getRawValue()): void {
    this.api.getItems({ ...filters, available: !this.isAdmin() }).subscribe({
      next: ({ items }) => this.items.set(items),
      error: (error) => this.showError(error)
    });
  }

  applyFilters(): void {
    if (this.filterForm.invalid) return;
    this.loadItems(this.filterForm.getRawValue());
  }

  resetFilters(): void {
    this.filterForm.reset({ search: '', category: '', minPrice: null, maxPrice: null });
    this.loadItems();
  }

  saveItem(): void {
    if (this.itemForm.invalid) return;
    this.clearMessages();
    const item = this.itemForm.getRawValue() as ItemInput;
    const selected = this.selectedItem();
    const request = selected ? this.api.updateItem(selected._id, item) : this.api.createItem(item);
    request.subscribe({
      next: () => {
        this.notice.set(selected ? 'Item updated.' : 'Item added.');
        this.cancelEdit();
        this.loadItems();
        this.loadAdminStats();
      },
      error: (error) => this.showError(error)
    });
  }

  createAdmin(): void {
    if (this.adminForm.invalid) return;
    this.clearMessages();
    const { name, email, password } = this.adminForm.getRawValue();
    this.api.registerAdmin(name, email, password).subscribe({
      next: () => {
        this.notice.set('Administrator account created. They can now sign in.');
        this.adminForm.reset({ name: '', email: '', password: '' });
      },
      error: (error) => this.showError(error)
    });
  }

  editItem(item: RentalItem): void {
    this.selectedItem.set(item);
    this.itemForm.patchValue({
      name: item.name,
      description: item.description ?? '',
      image: item.image,
      category: item.category,
      dailyRent: item.dailyRent,
      buyPrice: item.buyPrice,
      quantity: item.quantity ?? 0
    });
  }

  cancelEdit(): void {
    this.selectedItem.set(null);
    this.itemForm.reset({
      name: '',
      description: '',
      image: '',
      category: '',
      dailyRent: 0,
      buyPrice: 0,
      quantity: 1
    });
  }

  deleteItem(item: RentalItem): void {
    if (!globalThis.confirm(`Delete "${item.name}"?`)) return;
    this.clearMessages();
    this.api.deleteItem(item._id).subscribe({
      next: () => {
        this.notice.set('Item deleted.');
        this.loadItems();
        this.loadAdminStats();
      },
      error: (error) => this.showError(error)
    });
  }

  openRental(item: RentalItem): void {
    this.clearMessages();
    this.selectedRentalItem.set(item);
    this.rentalForm.reset({ days: 1 });
  }

  requestRental(): void {
    const item = this.selectedRentalItem();
    if (!item || this.rentalForm.invalid) return;
    this.clearMessages();
    this.api.requestRental(item._id, this.rentalForm.getRawValue().days).subscribe({
      next: () => {
        this.notice.set('Rental request sent. It will become active after admin approval.');
        this.selectedRentalItem.set(null);
        this.loadClientRentals();
      },
      error: (error) => this.showError(error)
    });
  }

  canBuy(rental: RentalRecord): boolean {
    if (!['active', 'approved'].includes(rental.status) || !rental.startDate) return false;
    const completedAt = new Date(rental.startDate).getTime() + rental.days * 24 * 60 * 60 * 1000;
    return Date.now() >= completedAt;
  }

  buyRental(rental: RentalRecord): void {
    this.clearMessages();
    this.api.buyRental(rental._id).subscribe({
      next: () => {
        this.notice.set('Purchase completed.');
        this.loadClientRentals();
        this.loadItems();
      },
      error: (error) => this.showError(error)
    });
  }

  approveRental(rental: RentalRecord): void {
    this.runRentalAction(rental._id, 'approve');
  }

  rejectRental(rental: RentalRecord): void {
    this.runRentalAction(rental._id, 'reject');
  }

  returnRental(rental: RentalRecord): void {
    this.runRentalAction(rental._id, 'return');
  }

  private runRentalAction(id: string, action: 'approve' | 'reject' | 'return'): void {
    this.clearMessages();
    const request = action === 'approve'
      ? this.api.approveRental(id)
      : action === 'reject'
        ? this.api.rejectRental(id)
        : this.api.returnRental(id);
    request.subscribe({
      next: () => {
        this.notice.set(`Rental ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'marked returned'}.`);
        this.loadAdminRentals();
        this.loadAdminStats();
        this.loadItems();
      },
      error: (error) => this.showError(error)
    });
  }

  private loadAdminDashboard(): void {
    this.loadAdminStats();
    this.loadItems();
    this.loadAdminRentals();
    this.api.getClients().subscribe({
      next: ({ clients }) => this.clients.set(clients),
      error: (error) => this.showError(error)
    });
  }

  private loadAdminStats(): void {
    this.api.getDashboard().subscribe({
      next: ({ stats }) => this.stats.set(stats),
      error: (error) => this.showError(error)
    });
  }

  private loadAdminRentals(): void {
    this.api.getAllRentals().subscribe({
      next: ({ rentals }) => this.rentals.set(rentals),
      error: (error) => this.showError(error)
    });
  }

  private loadClientRentals(): void {
    this.api.getMyRentals().subscribe({
      next: ({ rentals }) => this.rentals.set(rentals),
      error: (error) => this.showError(error)
    });
  }

  private showError(error: { error?: { message?: string } }): void {
    this.error.set(error.error?.message || 'The request could not be completed. Check the API connection and try again.');
  }

  private clearMessages(): void {
    this.error.set('');
    this.notice.set('');
  }
}
