import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-card">
      <p class="eyebrow">WELCOME BACK</p>
      <h1>Sign in</h1>
      <p class="intro">Log in to manage your rentals or explore the catalog.</p>
      @if (error()) { <p class="form-error" role="alert">{{ error() }}</p> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>Email<input type="email" formControlName="email" autocomplete="email"></label>
        <label>Password<input type="password" formControlName="password" autocomplete="current-password"></label>
        <button class="primary-button" type="submit" [disabled]="form.invalid || loading()">
          {{ loading() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
      <p class="auth-switch">New here? <a routerLink="/register">Create a client account</a></p>
    </section>
  `,
  styleUrl: './auth.scss'
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue().email, this.form.getRawValue().password).subscribe({
      next: ({ user }) => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const home = user.role === 'admin' ? '/admin' : '/client';
        this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : home);
      },
      error: (error) => this.error.set(error.error?.message || 'Unable to sign in. Check that the API is running.'),
      complete: () => this.loading.set(false)
    });
  }
}
