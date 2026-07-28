import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarService } from '../../services/car-service';

@Component({
  selector: 'pw-cars',
  imports: [RouterLink],
  templateUrl: './cars.html',
  styleUrl: './cars.scss',
})
export class Cars {
  cars = inject(CarService);
  
  editCar(id: number) {
    if (id) {
     this.cars.editCarUrl(id);
    }
  }
  deleteCar(id: number) {
    if (id) {
      
      alert('Are you sure you want to delete this car?');
      this.cars.deleteCar(id);
    }
  }
}
