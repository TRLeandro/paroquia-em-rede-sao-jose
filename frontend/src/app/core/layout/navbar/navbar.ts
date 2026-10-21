import { Component, inject } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { AuthSimulatorService } from '../../services/auth-simulator.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatMenuModule, MatDividerModule, RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  readonly authService = inject(AuthSimulatorService);
  readonly papelAtual = this.authService.papelAtual;

  alternarParaParoco(): void {
    this.authService.alternarParaParoco();
  }

  alternarParaCoordenador(): void {
    this.authService.alternarParaCoordenador();
  }
}
