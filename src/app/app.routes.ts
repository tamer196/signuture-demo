import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Signature pad · Signature Demo',
    loadComponent: () => import('./pad-page/pad-page').then((m) => m.PadPage),
  },
  { path: '**', redirectTo: '' },
];
