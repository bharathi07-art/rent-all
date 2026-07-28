import { Component, inject } from '@angular/core';
import { ClientService } from '../../services/client-service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'pw-client-details',
  imports: [],
  templateUrl: './client-details.html',
  styleUrl: './client-details.scss',
})
export class ClientDetails {
  route = inject(ActivatedRoute);
  clients = inject(ClientService);
  clientId: any = null;
  singleClient: any = [];

  constructor() {
    this.clientId = this.route.snapshot.paramMap.get('id');
    if (this.clientId) {
   // this.singleClient = this.clients.clientInfo().find(client => client._id.toString() === this.clientId);
    this.singleClient = this.clients.getClientDetails(this.clientId);
   }

  }
}
