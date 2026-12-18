import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Signature pad · Signature Demo',
    loadComponent: () => import('./pad-page/pad-page').then((m) => m.PadPage),
  },
  {
    path: 'sign',
    title: 'Your details · Sign a sample document · Signature Demo',
    loadComponent: () => import('./sign/sign-page').then((m) => m.SignPage),
  },
  { path: '**', redirectTo: '' },
];
