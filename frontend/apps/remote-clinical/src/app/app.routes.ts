import { Routes } from '@angular/router';
import { permissionGuard } from '@cardiocare/shared';
import { PatientDetail } from './pages/patient-detail';
import { PatientForm } from './pages/patient-form';
import { PatientList } from './pages/patient-list';

const canRead = permissionGuard({ permissions: ['patients:read'] });
const canWrite = permissionGuard({ permissions: ['patients:write'] });

/** Rutas del dominio clínico; el shell las monta bajo /clinical. `new` va antes que `:id`. */
export const routes: Routes = [
  { path: '', component: PatientList, canActivate: [canRead] },
  { path: 'new', component: PatientForm, canActivate: [canWrite] },
  { path: ':id', component: PatientDetail, canActivate: [canRead] },
];
