import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CarService } from '../../services/car-service';

@Component({
  selector: 'pw-car-details',
  imports: [],
  templateUrl: './car-details.html',
  styleUrl: './car-details.scss',
})
export class CarDetails {
  route = inject(ActivatedRoute);
  cars = inject(CarService);
  carId: string | null = null;
  singleCar: any = [];

  constructor() {
    this.carId = this.route.snapshot.paramMap.get('id');
    if (this.carId) {
    this.singleCar = this.cars.getCarDetails(this.carId);
   }

  }
  
  editCar() {
    if (this.carId) {
     this.cars.editCarUrl(this.carId);
    }
  }
}
