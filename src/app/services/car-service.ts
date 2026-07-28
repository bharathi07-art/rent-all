import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CarData {
    _id: any;
    brand: string;
    model: string;
    gear: string;
    kilometers: number;
}

@Injectable({
  providedIn: 'root'
})
export class CarService {
    private router = inject(Router);
    private carInfoSignal = signal<CarData[]>([]);
    private serverUrl = 'http://localhost:3000/api/cars/'; // URL to the JSON file or API endpoint
    constructor( private http: HttpClient) {
         this.getCarData().subscribe(data => {
         this.carInfoSignal.set(data);
      
        });
     }

    // method load car data from the JSON file
    getCarData(): Observable<CarData[]> {
        return this.http.get<CarData[]>(this.serverUrl);
    }
  loadCars() {
    this.getCarData().subscribe(cars => {
        this.carInfoSignal.set(cars);
    });
    }
 
    carInfo = this.carInfoSignal.asReadonly(); 

    // Method to add a new car
     addCar( brand: string, model: string, gear: string, kilometers: number) {
        return this.http.post<CarData[]>(this.serverUrl, { brand, model, gear, kilometers });
        // const newCar: CarData = {
        //     id: this.carInfoSignal().length + 1,
        //     brand,
        //     model,
        //     gear,
        //     kilometers
        // };

        // this.carInfoSignal.update(cars => [...cars, newCar]);
    }
    // Method to get car details by ID
    getCarDetails(id: any): CarData | undefined {
        return this.carInfoSignal().find(car => car._id === id);
    }
    // Method to navigate to the car edit page
    editCarUrl( id: any) {
       this.router.navigate(['/car-edit',  id]);
    }
    // Method to edit an existing car
    editCar(id: any,brand: string, model: string, gear: string, kilometers: number) {
        const carId = id.toString();
         return this.http.put<CarData[]>(this.serverUrl + carId, { brand, model, gear, kilometers }).subscribe({
            next: (car) => {
                this.loadCars(); // Refresh the car list after editing a car
            },
            error: (err) => {
                console.error(err);
            },
            complete: () => {
                this.router.navigate(['/cars']); // Navigate to the cars page after editing a car
            }
        });
        // if (carId) {
        //     const id = parseInt(carId, 10);
        //     this.carInfoSignal.update(cars => {
        //         const index = cars.findIndex(car => car._id === id);
        //         if (index !== -1) {
        //             const updatedCar: CarData = { _id: id, brand, model, gear, kilometers };
        //             const updatedCars = [...cars];
        //             updatedCars[index] = updatedCar;
        //             return updatedCars;
        //         }
        //         return cars;
        //     });
        // }
    }
    deleteCar(id: any) {
        const carId = id.toString();
        return this.http.delete<CarData[]>(this.serverUrl + carId).subscribe({
            next: (car) => {
                this.loadCars(); // Refresh the car list after deleting a car
            },
            error: (err) => {
                console.error(err);
            },
            complete: () => {
                this.router.navigate(['/cars']); // Navigate to the cars page after deleting a car
            }
        });
    }
}
   