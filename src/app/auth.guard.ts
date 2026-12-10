import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './services/auth-service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.currentUser()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();
  if (user && route.data['role'] === user.role) return true;
  return router.createUrlTree([user?.role === 'admin' ? '/admin' : user ? '/client' : '/login']);
};

export const homeGuard: CanActivateFn = () => {
  const user = inject(AuthService).currentUser();
  return inject(Router).parseUrl(user?.role === 'admin' ? '/admin' : user ? '/client' : '/login');
};

export const guestGuard: CanActivateFn = () => {
  const user = inject(AuthService).currentUser();
  if (!user) return true;
  return inject(Router).parseUrl(user.role === 'admin' ? '/admin' : '/client');
};
