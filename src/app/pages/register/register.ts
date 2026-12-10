import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card">
      <p class="eyebrow">JOIN RENTAL SYSTEM</p>
      <h1>Create an account</h1>
      <p class="intro">Create a client account to browse items and request rentals.</p>
      @if (error()) { <p class="form-error" role="alert">{{ error() }}</p> }
      @if (success()) { <p class="form-success" role="status">{{ success() }}</p> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>Full name<input type="text" formControlName="name" autocomplete="name"></label>
        <label>Email<input type="email" formControlName="email" autocomplete="email"></label>
        <label>Password<input type="password" formControlName="password" autocomplete="new-password" minlength="8"></label>
        <button class="primary-button" type="submit" [disabled]="form.invalid || loading()">
          {{ loading() ? 'Creating account…' : 'Create account' }}
        </button>
      </form>
      <p class="auth-switch">Already registered? <a routerLink="/login">Sign in</a></p>
    </section>
  `,
  styleUrl: '../login/auth.scss'
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.error.set('');
    this.auth.register(this.form.getRawValue().name, this.form.getRawValue().email, this.form.getRawValue().password).subscribe({
      next: () => {
        this.success.set('Account created. Sign in to continue.');
        setTimeout(() => this.router.navigate(['/login']), 800);
      },
      error: (error) => this.error.set(error.error?.message || 'Unable to create your account.'),
      complete: () => this.loading.set(false)
    });
  }
}
