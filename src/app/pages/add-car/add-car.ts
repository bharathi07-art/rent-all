import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CarService } from '../../services/car-service';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'pw-add-car',
  imports: [ReactiveFormsModule],
  templateUrl: './add-car.html',
  styleUrl: './add-car.scss',
})
export class AddCar {
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private carService = inject(CarService);
  carForm = this.fb.group({
    brand: [''],
    model: [''],
    gear: [''],
    kilometers: [0],
  });
 onSubmit() {
  
    const { brand, model, gear, kilometers } = this.carForm.value;
    if (brand && model && gear && kilometers) {
      this.carService.addCar(brand, model, gear, kilometers).subscribe({

        next: (car) => {

          this.carService.loadCars(); // Refresh the car list after adding a new car

        },

        error: (err) => {

          console.error(err);

        },
        complete: () => {

         // console.log('Car addition completed');

          this.router.navigate(['/cars']); // Navigate to the cars page after adding a car
        }

      });
    } else {
      console.error('All fields are required.');
    }
  }
  onCancel() {
    this.router.navigate(['/cars']); // Navigate to the cars page when canceling
  }
  
}
