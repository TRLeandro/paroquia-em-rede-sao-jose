import { Injectable } from '@angular/core';
import { of } from 'rxjs';
import { pastorais } from '../../core/auth/mock-data';
@Injectable({ providedIn: 'root' })
export class MockPerfisApi {
  pastorais() {
    return of(structuredClone(pastorais));
  }
}
