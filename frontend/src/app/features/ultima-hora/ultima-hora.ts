import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { MvpDialogComponent } from '../../shared/components/mvp-dialog/mvp-dialog';

@Component({
  selector: 'app-ultima-hora',
  imports: [CommonModule, FormsModule, MvpDialogComponent],
  templateUrl: './ultima-hora.html',
  styleUrl: '../mvp/monthly-page.css',
})
export class UltimaHoraComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('ultima');
}
