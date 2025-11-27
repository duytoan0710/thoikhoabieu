import { Routes } from '@angular/router';
import { ConstraintsSetupComponent } from './components/subject-list/subject-list.component';
import { ScheduleSetupComponent } from './components/timetable-grid/timetable-grid.component';
import { TimetablesListComponent } from './components/subject-form/subject-form.component';
import { ManualScheduleComponent } from './components/manual-schedule/manual-schedule.component';

export const APP_ROUTES: Routes = [
  { path: '', component: ScheduleSetupComponent, title: 'Hệ thống TKB - Trang chủ' },
  { path: 'wizard', component: ConstraintsSetupComponent, title: 'Tạo Thời Khóa Biểu Tự Động' },
  { path: 'manual-schedule', component: ManualScheduleComponent, title: 'Lập TKB Thủ công' },
  { path: 'timetables', component: TimetablesListComponent, title: 'Danh sách Thời Khóa Biểu' },
  { path: '**', redirectTo: '', pathMatch: 'full' } 
];