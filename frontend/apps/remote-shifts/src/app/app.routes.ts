import { Routes } from '@angular/router';
import { permissionGuard } from '@cardiocare/shared';
import { ShiftsLayout } from './components/shifts-nav';
import { HandoverForm } from './pages/handover-form';
import { HandoverList } from './pages/handover-list';
import { ShiftList } from './pages/shift-list';

const canShifts = permissionGuard({ permissions: ['shifts:read'] });
const canHandovers = permissionGuard({ permissions: ['handovers:read'] });
const canPrepareHandover = permissionGuard({ permissions: ['handovers:write'] });

/** Rutas del dominio de turnos; el shell las monta bajo /shifts. `handovers/new` va antes que cualquier comodín. */
export const routes: Routes = [
  {
    path: '',
    component: ShiftsLayout,
    children: [
      { path: '', component: ShiftList, canActivate: [canShifts] },
      { path: 'handovers', component: HandoverList, canActivate: [canHandovers] },
      { path: 'handovers/new', component: HandoverForm, canActivate: [canPrepareHandover] },
    ],
  },
];
