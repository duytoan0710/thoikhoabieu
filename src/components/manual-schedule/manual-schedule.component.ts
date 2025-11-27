import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Class, Subject } from '../../models/timetable.model';

// Represents a subject to be scheduled for a class
interface SubjectForClassView extends Subject {
  assignmentId: string;
  totalPeriods: number;
  remainingPeriods: number;
  teacher: { id: string; name: string; };
}

// Represents a specific class-subject assignment for a teacher
interface AssignmentForTeacherView {
  assignmentId: string;
  subject: Subject;
  class: Class;
  remainingPeriods: number;
}

// Represents a cell in the timetable grid
type TimetableCell = {
  subject: Subject | null;
  teacher: { id: string; name: string; } | null;
  // Used only in the teacher's grid view to show which class is taught
  class?: { id: string; name: string; }; 
} | null;

interface TeacherInfo {
  id: string;
  name: string;
  maxPeriodsPerWeek: number;
  assignedPeriods: number;
  department: string;
}

interface TeacherDepartment {
  name: string;
  teachers: TeacherInfo[];
}

interface Assignment {
  id: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  totalPeriods: number;
}

@Component({
  selector: 'app-manual-schedule',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './manual-schedule.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManualScheduleComponent {
  viewMode = signal<'class' | 'teacher'>('class');
  activeDepartment = signal<string | null>(null);
  selectedTeacherForSchedule = signal<TeacherInfo | null>(null);

  daysOfWeek = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  periods = Array.from({ length: 10 }, (_, i) => i + 1);

  classes = signal<Class[]>([
    { id: 'c1', name: 'Lớp 10A1', grade: 10 },
    { id: 'c2', name: 'Lớp 10A2', grade: 10 },
    { id: 'c3', name: 'Lớp 11B1', grade: 11 },
  ]);

  allSubjects = signal<Subject[]>([
    { id: 's1', name: 'Toán học', abbreviation: 'Toán' },
    { id: 's2', name: 'Vật lý', abbreviation: 'Lý' },
    { id: 's4', name: 'Ngữ văn', abbreviation: 'Văn' },
    { id: 's5', name: 'Tiếng Anh', abbreviation: 'Anh' },
  ]);

  teachersInfo = signal<TeacherInfo[]>([
    { id: 't1', name: 'TRẦN HOÀNG', maxPeriodsPerWeek: 20, assignedPeriods: 0, department: 'Tổ Toán - Tin' },
    { id: 't2', name: 'MAI ANH', maxPeriodsPerWeek: 18, assignedPeriods: 0, department: 'Tổ Lý - Hóa - Sinh' },
    { id: 't3', name: 'QUANG DUY', maxPeriodsPerWeek: 20, assignedPeriods: 0, department: 'Tổ Văn - Sử - Địa' },
    { id: 't4', name: 'NGUYỄN VĂN A', maxPeriodsPerWeek: 20, assignedPeriods: 0, department: 'Tổ Toán - Tin' },
    { id: 't5', name: 'LÊ THỊ B', maxPeriodsPerWeek: 19, assignedPeriods: 0, department: 'Tổ Ngoại ngữ' },
    { id: 't6', name: 'TRỊNH THỊ C', maxPeriodsPerWeek: 18, assignedPeriods: 0, department: 'Tổ Văn - Sử - Địa' },
  ]);

  allAssignments = signal<Assignment[]>([
    { id: 'a1', teacherId: 't1', classId: 'c1', subjectId: 's1', totalPeriods: 4 },
    { id: 'a2', teacherId: 't1', classId: 'c2', subjectId: 's1', totalPeriods: 4 },
    { id: 'a3', teacherId: 't2', classId: 'c1', subjectId: 's2', totalPeriods: 2 },
    { id: 'a4', teacherId: 't2', classId: 'c2', subjectId: 's2', totalPeriods: 2 },
    { id: 'a5', teacherId: 't3', classId: 'c1', subjectId: 's4', totalPeriods: 4 },
    { id: 'a6', teacherId: 't3', classId: 'c2', subjectId: 's4', totalPeriods: 4 },
    { id: 'a7', teacherId: 't5', classId: 'c1', subjectId: 's5', totalPeriods: 3 },
    { id: 'a8', teacherId: 't5', classId: 'c2', subjectId: 's5', totalPeriods: 3 },
    { id: 'a9', teacherId: 't6', classId: 'c3', subjectId: 's4', totalPeriods: 4 },
  ]);

  fullSchedule = signal<{ [classId: string]: TimetableCell[][] }>({});

  constructor() {
    const initialSchedule: { [classId: string]: TimetableCell[][] } = {};
    this.classes().forEach(c => {
        initialSchedule[c.id] = this.createEmptyGrid();
    });
    this.fullSchedule.set(initialSchedule);
    this.updateTeacherAssignedPeriods();
  }

  // --- DERIVED STATE (COMPUTED SIGNALS) ---

  teacherDepartments = computed<TeacherDepartment[]>(() => {
    const teachers = this.teachersInfo();
    const groupedByDept: { [key: string]: TeacherInfo[] } = {};
    for (const teacher of teachers) {
      if (!groupedByDept[teacher.department]) {
        groupedByDept[teacher.department] = [];
      }
      groupedByDept[teacher.department].push(teacher);
    }
    return Object.entries(groupedByDept)
      .map(([name, teachers]) => ({ name, teachers: teachers.sort((a, b) => a.name.localeCompare(b.name)), }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  
  // For Class View: Computes subjects to be scheduled for the selected class.
  subjectsForSelectedClass = computed<SubjectForClassView[]>(() => {
    const classId = this.selectedClass()?.id;
    if (!classId) return [];
    
    const scheduledCounts = this.getScheduledCountsForClass(classId);

    return this.allAssignments()
      .filter(a => a.classId === classId)
      .map(assignment => {
        const subjectInfo = this.allSubjects().find(s => s.id === assignment.subjectId)!;
        const teacherInfo = this.teachersInfo().find(t => t.id === assignment.teacherId)!;
        const scheduledCount = scheduledCounts[assignment.subjectId] || 0;
        const remainingTeacherPeriods = teacherInfo.maxPeriodsPerWeek - teacherInfo.assignedPeriods;

        return {
            ...subjectInfo,
            assignmentId: assignment.id,
            totalPeriods: assignment.totalPeriods,
            remainingPeriods: assignment.totalPeriods - scheduledCount,
            teacher: { 
              id: teacherInfo.id, 
              name: teacherInfo.name,
              maxPeriodsPerWeek: teacherInfo.maxPeriodsPerWeek,
              assignedPeriods: teacherInfo.assignedPeriods,
              remainingPeriods: remainingTeacherPeriods
            }
        };
      });
  });

  allSubjectsScheduled = computed(() => this.subjectsForSelectedClass().every(s => s.remainingPeriods === 0));

  selectedClass = signal<Class | null>(this.classes()[0] ?? null);
  
  timetableGrid = computed(() => {
    const selected = this.selectedClass();
    if (!selected) return this.createEmptyGrid();
    return this.fullSchedule()[selected.id] ?? this.createEmptyGrid();
  });
  
  teacherConflicts = computed(() => {
    const conflicts: { [dayPeriodKey: string]: { teacherName: string; className: string; subjectAbbreviation: string; } } = {};
    const currentClassId = this.selectedClass()?.id;
    if (!currentClassId) return conflicts;
    const allSchedules = this.fullSchedule();
    const allClasses = this.classes();
    for (const classId in allSchedules) {
      if (classId === currentClassId) continue;
      const grid = allSchedules[classId];
      const className = allClasses.find(c => c.id === classId)?.name || 'Unknown';
      for (let pIndex = 0; pIndex < 10; pIndex++) {
        for (let dIndex = 0; dIndex < 6; dIndex++) {
          const cell = grid[pIndex]?.[dIndex];
          if (cell?.teacher && cell.subject) {
            conflicts[`d${dIndex}-p${pIndex}`] = { 
              teacherName: cell.teacher.name, 
              className: className,
              subjectAbbreviation: cell.subject.abbreviation
            };
          }
        }
      }
    }
    return conflicts;
  });
  
  // For Teacher View: Computes unscheduled assignments for the selected teacher.
  unscheduledAssignmentsForTeacher = computed<AssignmentForTeacherView[]>(() => {
    const teacher = this.selectedTeacherForSchedule();
    if (!teacher) return [];
    
    const scheduledCounts = this.getScheduledCountsForTeacher(teacher.id);

    return this.allAssignments()
      .filter(a => a.teacherId === teacher.id)
      .map(assignment => {
        const scheduledCount = scheduledCounts[assignment.id] || 0;
        const remaining = assignment.totalPeriods - scheduledCount;
        if (remaining <= 0) return null;
        
        return {
          assignmentId: assignment.id,
          subject: this.allSubjects().find(s => s.id === assignment.subjectId)!,
          class: this.classes().find(c => c.id === assignment.classId)!,
          remainingPeriods: remaining
        };
      })
      .filter((a): a is AssignmentForTeacherView => a !== null);
  });
  
  // For Teacher View: Creates the timetable grid for the selected teacher.
  teacherScheduleGrid = computed(() => {
    const teacher = this.selectedTeacherForSchedule();
    const grid = this.createEmptyGrid();
    if (!teacher) return grid;
    
    const allSchedules = this.fullSchedule();
    const allClasses = this.classes();
    for (const classId in allSchedules) {
      const classSchedule = allSchedules[classId];
      const classInfo = allClasses.find(c => c.id === classId);
      for (let pIndex = 0; pIndex < 10; pIndex++) {
        for (let dIndex = 0; dIndex < 6; dIndex++) {
          const cell = classSchedule[pIndex][dIndex];
          if (cell?.teacher?.id === teacher.id) {
            grid[pIndex][dIndex] = { ...cell, class: classInfo };
          }
        }
      }
    }
    return grid;
  });


  // --- UI ACTIONS & EVENT HANDLERS ---
  
  onClassChange(event: Event) {
    const classId = (event.target as HTMLSelectElement).value;
    this.selectedClass.set(this.classes().find(c => c.id === classId) ?? null);
  }

  toggleViewMode(): void {
    this.viewMode.update(current => (current === 'class' ? 'teacher' : 'class'));
    this.selectedTeacherForSchedule.set(null); // Reset teacher view on mode switch
    if (this.viewMode() === 'teacher' && this.teacherDepartments().length > 0) {
      this.activeDepartment.set(this.teacherDepartments()[0].name);
    } else {
      this.activeDepartment.set(null);
    }
  }

  toggleDepartment(departmentName: string) {
    this.activeDepartment.update(current => current === departmentName ? null : departmentName);
  }

  selectTeacherForSchedule(teacher: TeacherInfo): void {
    this.selectedTeacherForSchedule.set(teacher);
  }

  backToTeacherList(): void {
    this.selectedTeacherForSchedule.set(null);
  }

  // --- DRAG & DROP LOGIC ---

  onDragStart(event: DragEvent, data: any, from: { view: 'class' | 'teacher', type: 'list' | 'grid', day?: number, period?: number }): void {
    if (event.dataTransfer) {
      const payload = JSON.stringify({ data, from });
      event.dataTransfer.setData('application/json', payload);
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault(); 
  }

  onDrop(event: DragEvent, dayIndex: number, periodIndex: number): void {
    event.preventDefault();
    if (!event.dataTransfer) return;
    const payload = JSON.parse(event.dataTransfer.getData('application/json'));
    const { data, from } = payload;

    if (from.view === 'class') this.handleClassViewDrop(data, from, dayIndex, periodIndex);
    if (from.view === 'teacher') this.handleTeacherViewDrop(data, from, dayIndex, periodIndex);
    
    this.updateTeacherAssignedPeriods();
  }
  
  onDropToList(event: DragEvent): void {
    event.preventDefault();
    if (!event.dataTransfer) return;
    const payload = JSON.parse(event.dataTransfer.getData('application/json'));
    const { data, from } = payload;
    
    if (from.type !== 'grid') return;
    
    const { subject, teacher } = data;
    const classId = (from.view === 'class') ? this.selectedClass()!.id : data.class.id;
    
    this.fullSchedule.update(schedule => {
      schedule[classId][from.period!][from.day!] = null;
      return { ...schedule };
    });

    this.updateTeacherAssignedPeriods();
  }

  // --- HELPER METHODS ---

  private handleClassViewDrop(draggedItem: any, from: any, day: number, period: number): void {
    const classId = this.selectedClass()!.id;
    const grid = this.fullSchedule()[classId];

    if (from.type === 'list') { // Drag from list to grid
      if (grid[period][day] || this.isTeacherBusy(draggedItem.teacher.id, day, period)) return;
      
      const assignment = this.allAssignments().find(a => a.id === draggedItem.assignmentId)!;
      const subject = this.allSubjects().find(s => s.id === assignment.subjectId)!;

      this.fullSchedule.update(s => {
        s[classId][period][day] = { subject, teacher: draggedItem.teacher };
        return { ...s };
      });

    } else { // Drag from grid to grid (move/swap)
      const sourceCell = grid[from.period!][from.day!];
      const targetCell = grid[period][day];

      if (targetCell?.teacher && this.isTeacherBusy(targetCell.teacher.id, from.day!, from.period!)) return;

      this.fullSchedule.update(s => {
        s[classId][period][day] = sourceCell;
        s[classId][from.period!][from.day!] = targetCell;
        return { ...s };
      });
    }
  }
  
  private handleTeacherViewDrop(draggedItem: any, from: any, day: number, period: number): void {
      const teacherId = this.selectedTeacherForSchedule()!.id;
      
      if (from.type === 'list') { // From teacher's assignment list to grid
          const classId = draggedItem.class.id;
          if (this.fullSchedule()[classId][period][day]) { // Target class is busy
              alert(`Không thể xếp: Lớp ${draggedItem.class.name} đã có tiết học vào thời gian này.`);
              return;
          }

          this.fullSchedule.update(s => {
              s[classId][period][day] = { 
                  subject: draggedItem.subject, 
                  teacher: { id: teacherId, name: this.selectedTeacherForSchedule()!.name }
              };
              return { ...s };
          });
      } else { // Move/swap on teacher's grid
          const sourceCell = this.teacherScheduleGrid()[from.period!][from.day!]!;
          const targetCell = this.teacherScheduleGrid()[period][day];
          
          const sourceClassId = sourceCell.class!.id;
          const targetClassId = targetCell?.class?.id;

          // Check for swap conflicts
          if (targetCell && this.fullSchedule()[sourceClassId][period][day]) {
              alert(`Không thể hoán đổi: Lớp ${sourceCell.class!.name} đã có tiết vào vị trí đích.`);
              return;
          }
          if (sourceCell && targetClassId && this.fullSchedule()[targetClassId][from.period!][from.day!]) {
              alert(`Không thể hoán đổi: Lớp ${targetCell.class!.name} đã có tiết vào vị trí nguồn.`);
              return;
          }

          this.fullSchedule.update(s => {
              const originalSourceInFS = s[sourceClassId][from.period!][from.day!];
              const originalTargetInFS = targetClassId ? s[targetClassId][period][day] : null;

              s[sourceClassId][from.period!][from.day!] = originalTargetInFS;
              if(targetClassId) s[targetClassId][period][day] = null; // Clear target first

              s[sourceClassId][period][day] = originalSourceInFS;
              if (targetClassId) s[targetClassId][from.period!][from.day!] = originalTargetInFS;
              
              return { ...s };
          });
      }
  }

  createEmptyGrid = (): TimetableCell[][] => Array(10).fill(null).map(() => Array(6).fill(null));

  isTeacherBusy = (teacherId: string, day: number, period: number, classToExclude: string | null = null): boolean => {
    const schedule = this.fullSchedule();
    const checkClassId = classToExclude || this.selectedClass()?.id;
    for (const classId in schedule) {
      if (classId !== checkClassId && schedule[classId][period][day]?.teacher?.id === teacherId) return true;
    }
    return false;
  };
  
  getScheduledCountsForClass = (classId: string): { [subjectId: string]: number } => {
    const grid = this.fullSchedule()[classId] || [];
    return grid.flat().reduce((acc, cell) => {
      if (cell?.subject) acc[cell.subject.id] = (acc[cell.subject.id] || 0) + 1;
      return acc;
    }, {} as { [subjectId: string]: number });
  };

  getScheduledCountsForTeacher = (teacherId: string): { [assignmentId: string]: number } => {
    return this.allAssignments()
      .filter(a => a.teacherId === teacherId)
      .reduce((acc, assignment) => {
        const grid = this.fullSchedule()[assignment.classId] || [];
        acc[assignment.id] = grid.flat().filter(cell => cell?.subject?.id === assignment.subjectId).length;
        return acc;
      }, {} as { [assignmentId: string]: number });
  };
  
  updateTeacherAssignedPeriods = (): void => {
    const counts = Object.values(this.fullSchedule())
      .flat(2)
      .reduce((acc, cell) => {
        if (cell?.teacher) acc[cell.teacher.id] = (acc[cell.teacher.id] || 0) + 1;
        return acc;
      }, {} as { [teacherId: string]: number });

    this.teachersInfo.update(teachers => 
      teachers.map(t => ({ ...t, assignedPeriods: counts[t.id] || 0 }))
    );
  };
}