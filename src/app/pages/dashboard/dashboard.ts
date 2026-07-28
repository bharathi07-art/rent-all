import { Component, inject } from '@angular/core';
import { CarService } from '../../services/car-service';
import { ClientService } from '../../services/client-service';

@Component({
  selector: 'pw-dashboard',
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  totalCars = inject(CarService).carInfo().length;
  totalClients = inject(ClientService).clientInfo().length; // Assuming you want to get total clients from ClientService, adjust if needed
}
