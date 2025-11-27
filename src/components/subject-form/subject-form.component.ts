import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

interface Timetable {
  id: string;
  applyDate: string;
  createdAt: string;
  status: 'Đang áp dụng' | 'Bản nháp' | 'Đã lưu trữ';
  classCount: number;
  teacherCount: number;
}

@Component({
  selector: 'app-timetables-list',
  templateUrl: './subject-form.component.html',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimetablesListComponent {
  allTimetables = signal<Timetable[]>([
    { id: '1', applyDate: '05/09/2025', createdAt: '28/08/2025', status: 'Đang áp dụng', classCount: 32, teacherCount: 45 },
    { id: '2', applyDate: '17/10/2025', createdAt: '10/10/2025', status: 'Bản nháp', classCount: 32, teacherCount: 45 },
    { id: '3', applyDate: '15/01/2025', createdAt: '05/01/2025', status: 'Đã lưu trữ', classCount: 30, teacherCount: 42 },
  ]);

  filterStatus = signal<'all' | 'Đang áp dụng' | 'Bản nháp' | 'Đã lưu trữ'>('all');
  
  filteredTimetables = computed(() => {
    const status = this.filterStatus();
    if (status === 'all') {
      return this.allTimetables();
    }
    return this.allTimetables().filter(t => t.status === status);
  });

  setFilter(status: 'all' | 'Đang áp dụng' | 'Bản nháp' | 'Đã lưu trữ') {
    this.filterStatus.set(status);
  }
}