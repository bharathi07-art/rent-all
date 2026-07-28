import { Component, inject } from '@angular/core';
import { CarService } from '../../services/car-service';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-car-edit',
  imports: [ReactiveFormsModule],
  templateUrl: './car-edit.html',
  styleUrl: './car-edit.scss',
})
export class CarEdit {
  
   private router = inject(ActivatedRoute);
   private route = inject(Router);
  private fb = inject(FormBuilder);
  private cars = inject(CarService);
  carId: string | null | number = null;
  singleCar: any = [];
  carForm = this.fb.group({
    brand: [''],
    model: [''],
    gear: [''],
    kilometers: [0],
  });
 constructor() {
    this.carId = this.router.snapshot.paramMap.get('id');
    if (this.carId) {
    this.singleCar = this.cars.getCarDetails(this.carId);
    this.carForm = this.fb.group({
     brand: [this.singleCar.brand],
     model: [this.singleCar.model],
     gear: [this.singleCar.gear],
     kilometers: [this.singleCar.kilometers],
    });
   }

  }
  onSubmit() {
  
    const { brand, model, gear, kilometers } = this.carForm.value;
    const id = this.carId ? this.carId.toString() : 0;
    console.log('Editing car with ID:', id, 'Brand:', brand, 'Model:', model, 'Gear:', gear, 'Kilometers:', kilometers);
    if (brand && model && gear && kilometers) {
      this.cars.editCar( id, brand, model, gear, kilometers)
    
    } else {
      console.error('All fields are required.');
    }
  }
  onCancel() {
    this.route.navigate(['/cars']); // Navigate to the cars page when canceling
  }
  onDelete() {
    if (this.carId) {
      this.cars.deleteCar(this.carId);
    }
  }

}
