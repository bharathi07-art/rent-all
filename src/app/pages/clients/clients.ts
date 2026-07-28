import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClientService } from '../../services/client-service';

@Component({
  selector: 'pw-clients',
  imports: [RouterLink],
  templateUrl: './clients.html',
  styleUrl: './clients.scss',
})
export class Clients {
  clients = inject(ClientService);
  editClient(id: number) {
    if (id) {
     this.clients.editClientUrl(id);
    }
  }
  deleteClient(id: number) {
    if (id) {
      
      alert('Are you sure you want to delete this client?');
      this.clients.deleteClient(id);
    }
  }
}
