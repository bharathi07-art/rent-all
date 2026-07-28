import { Component, inject } from '@angular/core';
import { ClientService } from '../../services/client-service';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'pw-add-client',
  imports: [ReactiveFormsModule],
  templateUrl: './add-client.html',
  styleUrl: './add-client.scss',
})
export class AddClient {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private clientService = inject(ClientService)
   clientForm = this.fb.group({
    name: [''],
    email: [''],
    phone: [''],
  });

  onSubmit() {
    console.log(this.clientForm.value);
    const { name, email, phone } = this.clientForm.value;
    if (name && email && phone) {
      this.clientService.addClient(name, email, phone).subscribe({
        next: (client) => {
          this.clientService.loadClients(); // Refresh the client list after adding a new client
        },
        error: (err) => {
          console.error(err);
        },
        complete: () => {
          // console.log('Client addition completed');
          this.router.navigate(['/clients']); // Navigate to the clients page after adding a client
        }
      });
    } else {
      console.error('All fields are required.');
    }
  }
}
