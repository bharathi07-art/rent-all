import { Routes } from '@angular/router';

export const routes: Routes = [
    {

        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
    },
    {
        path: 'cars',
        loadComponent: () => import('./pages/cars/cars').then((m) => m.Cars),
    }, 
    {
        path: 'cars/:id',
        loadComponent: () => import('./pages/car-details/car-details').then((m) => m.CarDetails),
    },
    {
        path: 'car-edit/:id',
        loadComponent: () => import('./pages/car-edit/car-edit').then((m) => m.CarEdit),
    },
    {
        path: 'clients',
        loadComponent: () => import('./pages/clients/clients').then((m) => m.Clients),
    },
    {
        path: 'clients/:id',
        loadComponent: () => import('./pages/client-details/client-details').then((m) => m.ClientDetails),
    },
    {
        path: 'client-edit/:id',
        loadComponent: () => import('./pages/client-edit/client-edit').then((m) => m.ClientEdit),
    },
    {
        path: 'add-car',
        loadComponent: () => import('./pages/add-car/add-car').then((m) => m.AddCar),
    },
    {
        path: 'add-client',
        loadComponent: () => import('./pages/add-client/add-client').then((m) => m.AddClient),
    }

];
