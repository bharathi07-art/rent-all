import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
export interface ClientData {
    _id: number;
    name: string;
    email: string;
    phone: string;
}
@Injectable({
  providedIn: 'root'
})
export class ClientService {
     private router = inject(Router);
     private clientInfoSignal = signal<ClientData[]>([]);
     private serverUrl = 'http://localhost:3000/api/clients/'; // URL to the JSON file or API endpoint
    constructor( private http: HttpClient) {
         this.getClientData().subscribe(data => {
         this.clientInfoSignal.set(data);
      
        });
     }

    // method load car data from the JSON file
    getClientData(): Observable<ClientData[]> {
        return this.http.get<ClientData[]>(this.serverUrl);
    }
    loadClients() {
        this.getClientData().subscribe(clients => {
            this.clientInfoSignal.set(clients);
        });
    }
    clientInfo = this.clientInfoSignal.asReadonly();
    addClient(name: string, email: string, phone: string) {
        return this.http.post<ClientData[]>(this.serverUrl, { name, email, phone });
        // const newClient: ClientData = {
        //     id: this.clientInfoSignal().length + 1,
        //     name,
        //     email,
        //     phone
        // };
        // this.clientInfoSignal.update(clients => [...clients, newClient]);
    }
    deleteClient(id: number) {
        return this.http.delete(`${this.serverUrl}${id}`).subscribe({
            next: () => {
                // Remove the deleted client from the signal
                this.clientInfoSignal.update(clients => clients.filter(client => client._id !== id));
            },
            error: (err) => {
                console.error('Error deleting client:', err);
            }
        });
    }
    editClientUrl(id: number) {
        // Navigate to the edit client page with the given ID
        this.router.navigate(['/client-edit',  id]);
    }
    getClientDetails(id: number) {
        return this.clientInfoSignal().find(client => client._id === id);
       // return this.http.get<ClientData[]>(`${this.serverUrl}${id}`);
    }
    editClient(id: number, name: string, email: string, phone: string) {
        return this.http.put<ClientData[]>(`${this.serverUrl}${id}`, { name, email, phone }).subscribe({
            next: (client) => {
                this.loadClients(); // Refresh the client list after editing a client
            },
            error: (err) => {
                console.error(err);
            },
            complete: () => {
                this.router.navigate(['/clients']); // Navigate to the clients page after editing a client
            }
        });
    }
}
