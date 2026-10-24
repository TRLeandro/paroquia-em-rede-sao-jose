import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { A11yModule } from '@angular/cdk/a11y';
import { MembroAcoes } from './membro-acoes';
@Component({
  selector: 'app-membro-dialogos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, A11yModule],
  templateUrl: './membro-dialogos.html',
  styleUrl: './membro-dialogos.css',
})
export class MembroDialogosComponent {
  readonly acoes = input.required<MembroAcoes>();
}
