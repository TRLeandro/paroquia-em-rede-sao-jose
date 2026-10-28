import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { MvpDialogComponent } from '../../shared/components/mvp-dialog/mvp-dialog';

@Component({
  selector: 'app-escalas',
  imports: [CommonModule, FormsModule, MvpDialogComponent],
  templateUrl: './escalas.html',
  styleUrl: '../mvp/monthly-page.css',
})
export class EscalasComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('escalas');
}
