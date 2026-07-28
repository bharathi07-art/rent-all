import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ClientService } from '../../services/client-service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-client-edit',
  imports: [ReactiveFormsModule],
  templateUrl: './client-edit.html',
  styleUrl: './client-edit.scss',
})
export class ClientEdit {
  private fb = inject(FormBuilder);
  private clients = inject(ClientService);
  private router = inject(ActivatedRoute);
   private route = inject(Router);
  clientId: any = null;
  singleClient: any = [];
  clientForm = this.fb.group({
    name: [''],
    email: [''],
    phone: [''],
  });
  constructor() {
    this.clientId = this.router.snapshot.paramMap.get('id');
    if (this.clientId) {
       this.singleClient = this.clients.getClientDetails(this.clientId);
       //console.log('Editing client with ID:', this.clientId, 'Name:', this.singleClient.name, 'Email:', this.singleClient.email, 'Phone:', this.singleClient.phone);
       this.clientForm = this.fb.group({
        name: [this.singleClient.name],
        email: [this.singleClient.email],
        phone: [this.singleClient.phone],
      });
    }
  }
  
  onSubmit() {
    // Handle form submission logic here
    const { name, email, phone } = this.clientForm.value;
    if (name && email && phone) {
      this.clients.editClient(this.clientId, name, email, phone);
    } else {
      console.error('All fields are required.');
    }
  }
  onCancel() {
    // Handle cancel logic here, e.g., navigate back to the client list
    this.route.navigate(['/clients']);
  }
}
