import { Component, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
// FIX: Import FormGroup to use as a type for the form properties.
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Teacher, TeacherConstraint } from '../../models/subject.model';
import { RouterLink } from '@angular/router';
import { Subject, Class, FixedPeriod } from '../../models/timetable.model';

interface Period {
  id: string;
  active: boolean;
}
type DaySchedule = Period[];

interface Grade {
  name: string; // e.g., 'Khối 10'
  gradeNumber: number;
  classes: Class[];
}

@Component({
  selector: 'app-constraints-setup',
  templateUrl: './subject-list.component.html',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConstraintsSetupComponent {
  
  // FIX: Inject FormBuilder inside the constructor to ensure proper initialization context.
  private fb: FormBuilder;

  currentStep = signal<number>(1);
  steps = [
    { step: 1, title: 'Cài đặt chung', description: 'Năm học & Lịch học chung' },
    { step: 2, title: 'Ràng buộc Giáo viên', description: 'Thiết lập giờ dạy & lịch bận' },
    { step: 3, title: 'Ràng buộc Nâng cao', description: 'Môn học, lớp học & tiết cố định' },
    { step: 4, title: 'Xếp lịch', description: 'Chạy thuật toán xếp lịch' },
    { step: 5, title: 'Xem và Ban hành', description: 'Kết quả và các bước tiếp theo' }
  ];

  // --- Step 1 Data: General Schedule ---
  daysOfWeek = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  periods = Array.from({ length: 10 }, (_, i) => i + 1);
  scheduleGrid = signal<DaySchedule[]>(
    this.daysOfWeek.map(() => 
      this.periods.map(period => ({
        id: `p${period}`,
        active: period <= 5 // Mặc định các tiết sáng (1-5) là active
      }))
    )
  );
  
  // --- Step 1 Accordion State ---
  isTimeframeCollapsed = signal<boolean>(true);
  isScheduleGridCollapsed = signal<boolean>(true);
  isDecompositionCollapsed = signal<boolean>(true);

  // --- Step 1 Data: Period Decomposition ---
  decompositionNumbers = [2, 3, 4, 5, 6];
  decompositionData = signal<{ [key: number]: string }>({
    2: '2',
    3: '2,1',
    4: '2,2',
    5: '2,2,1',
    6: '2,2,2'
  });

  // --- Step 2 Data: Teacher Constraints ---
  teachers = signal<Teacher[]>([
    { id: '1', name: 'TRẦN HOÀNG' },
    { id: '2', name: 'MAI ANH' },
    { id: '3', name: 'QUANG DUY' },
    { id: '4', name: 'NGUYỄN VĂN A' },
    { id: '5', name: 'LÊ THỊ B' },
    { id: '6', name: 'TRỊNH THỊ C' },
  ]);
  
  teacherConstraintMode = signal<'bulk' | 'individual'>('bulk');

  // --- Step 2 Accordion State ---
  isBulkConstraintsCollapsed = signal<boolean>(true);
  isBulkAvailabilityCollapsed = signal<boolean>(true);
  isIndividualConstraintsCollapsed = signal<boolean>(true);
  isIndividualAvailabilityCollapsed = signal<boolean>(true);

  // --- Step 2: Inline Editing State ---
  editingCell = signal<{period: number, day: number} | null>(null);

  // Default constraints applicable to all teachers
  bulkTeacherConstraint = signal<Omit<TeacherConstraint, 'teacherId'>>({
    maxPeriodsPerDay: 5,
    maxConsecutivePeriods: 3,
    restPeriodsBetween: 1,
    offDaysPerWeek: 1,
    availability: this.createEmptyAvailability() // false = available
  });
  
  bulkAvailabilityNotes = signal<string[][]>(
    Array(10).fill(null).map(() => Array(6).fill(''))
  );

  // Specific overrides for individual teachers. Stores only the differing values.
  teacherConstraints = signal<{[key: string]: Partial<Omit<TeacherConstraint, 'teacherId'>>}>({});

  selectedTeacher = signal<Teacher | null>(this.teachers()[0] || null);
  
  // The final, effective constraint for the selected teacher (merges bulk with individual overrides)
  effectiveTeacherConstraint = computed(() => {
    const teacher = this.selectedTeacher();
    if (!teacher) return null;

    const bulk = this.bulkTeacherConstraint();
    const individual = this.teacherConstraints()[teacher.id] || {};
    
    // Merge availability grids
    const mergedAvailability = this.createEmptyAvailability();
    for(let p = 0; p < 10; p++) {
        for (let d = 0; d < 6; d++) {
            // A slot is busy if it's busy in bulk OR for the individual
            const isBusyInBulk = bulk.availability[p][d];
            const isBusyIndividually = individual.availability?.[p]?.[d];
            mergedAvailability[p][d] = !!(isBusyInBulk || isBusyIndividually);
        }
    }

    return {
      teacherId: teacher.id,
      maxPeriodsPerDay: individual.maxPeriodsPerDay ?? bulk.maxPeriodsPerDay,
      maxConsecutivePeriods: individual.maxConsecutivePeriods ?? bulk.maxConsecutivePeriods,
      restPeriodsBetween: individual.restPeriodsBetween ?? bulk.restPeriodsBetween,
      offDaysPerWeek: individual.offDaysPerWeek ?? bulk.offDaysPerWeek,
      availability: mergedAvailability
    };
  });

  // --- Step 3 Data ---
  subjects = signal<Subject[]>([
    { id: 's1', name: 'Toán học', abbreviation: 'Toán' },
    { id: 's2', name: 'Vật lý', abbreviation: 'Lý' },
    { id: 's3', name: 'Hóa học', abbreviation: 'Hóa' },
    { id: 's4', name: 'Ngữ văn', abbreviation: 'Văn' },
    { id: 's5', name: 'Tiếng Anh', abbreviation: 'Anh' },
    { id: 's6', name: 'Chào cờ', abbreviation: 'CC' },
    { id: 's7', name: 'Sinh hoạt', abbreviation: 'SH' },
    { id: 's8', name: 'Mĩ thuật', abbreviation: 'MT' },
    { id: 's9', name: 'Giáo dục Công dân', abbreviation: 'GDCD' },
    { id: 's10', name: 'Lịch sử', abbreviation: 'Sử' },
    { id: 's11', name: 'Địa lí', abbreviation: 'Địa' },
  ]);
  classes = signal<Class[]>([
    { id: 'c1', name: 'Lớp 10A1', grade: 10 },
    { id: 'c2', name: 'Lớp 10A2', grade: 10 },
    { id: 'c3', name: 'Lớp 11B1', grade: 11 },
    { id: 'c4', name: 'Lớp 11B2', grade: 11 },
  ]);

  rooms = signal<{id: string, name: string}[]>([
      { id: 'r1', name: 'Phòng A101' },
      { id: 'r2', name: 'Phòng A102' },
      { id: 'r3', name: 'Phòng B201' },
      { id: 'r4', name: 'Phòng Tin học 1' },
      { id: 'r5', name: 'Phòng Thí nghiệm Hóa' },
    ]);
  
  // --- Step 3: Custom Subjects ---
  isCustomSubjectsCollapsed = signal<boolean>(true);
  customSubjects = signal<Subject[]>([]);
  isCustomSubjectModalOpen = signal<boolean>(false);
  editingCustomSubject = signal<Subject | null>(null);
  // FIX: Declare form group property here, initialize in constructor.
  customSubjectForm: FormGroup;
  
  allSubjects = computed(() => [...this.subjects(), ...this.customSubjects()].sort((a,b) => a.name.localeCompare(b.name)));


  grades = computed<Grade[]>(() => {
    const classList = this.classes();
    const grouped: { [key: number]: Class[] } = {};
    classList.forEach(c => {
        if (!grouped[c.grade]) {
            grouped[c.grade] = [];
        }
        grouped[c.grade].push(c);
    });
    return Object.entries(grouped)
        .map(([gradeNumber, classes]) => ({
            name: `Khối ${gradeNumber}`,
            gradeNumber: parseInt(gradeNumber, 10),
            classes: classes.sort((a, b) => a.name.localeCompare(b.name))
        }))
        .sort((a, b) => a.gradeNumber - b.gradeNumber);
  });

  fixedPeriods = signal<{ [classId: string]: FixedPeriod[] }>({
    'c1': [
      { classId: 'c1', subjectId: 's6', teacherId: '1', dayIndex: 0, periodIndex: 0 },
      { classId: 'c1', subjectId: 's7', teacherId: '2', dayIndex: 5, periodIndex: 4 },
    ]
  });

  // --- Step 3 Accordion State ---
  isFixedPeriodsCollapsed = signal<boolean>(true);
  isConsecutiveSubjectsCollapsed = signal<boolean>(true);
  isNonOverlappingCollapsed = signal<boolean>(true);


  // --- Step 3 Data for new sections ---
  consecutiveHeavySubjects = signal<string[]>(['s4', 's8']); 
  sameDayHeavySubjectGroups = signal<{ id: number; subjects: string[]; isOpen: boolean; searchTerm: string }[]>([
      { id: Date.now(), subjects: ['s4', 's1'], isOpen: false, searchTerm: '' }
  ]);
  nonOverlappingPeriods = signal<{id: number; subjectId: string; roomId: string; maxClasses: string}[]>([
      { id: Date.now(), subjectId: '', roomId: '', maxClasses: '' }
  ]);


  // --- Step 3 Modal and Selection State ---
  selectedScopeForFixed = signal<{ type: 'grade' | 'class'; id: string; name:string; classes?: Class[] } | null>(
    this.classes().length > 0 ? { type: 'class', id: this.classes()[0].id, name: this.classes()[0].name } : null
  );
  isFixedPeriodModalOpen = signal<boolean>(false);
  editingFixedPeriodCell = signal<{ dayIndex: number, periodIndex: number } | null>(null);
  
  // FIX: Declare form group property here, initialize in constructor.
  fixedPeriodForm: FormGroup;

  fixedPeriodForCell = computed(() => {
    const cell = this.editingFixedPeriodCell();
    if (!cell) return null;
    
    const scope = this.selectedScopeForFixed();
    if (!scope) return null;

    let classForCheck: Class | undefined;

    if (scope.type === 'class') {
      classForCheck = this.classes().find(c => c.id === scope.id);
    } else { // grade
      classForCheck = scope.classes?.[0];
    }
    
    if (!classForCheck) return null;

    const periods = this.fixedPeriods()[classForCheck.id] || [];
    return periods.find(p => p.dayIndex === cell.dayIndex && p.periodIndex === cell.periodIndex) || null;
  });

  // --- Step 4/5 State ---
  isScheduling = signal<boolean>(false);
  schedulingProgress = signal<number>(0);
  schedulingStatusText = signal<string>('Bắt đầu quá trình xếp lịch...');
  isSchedulingComplete = signal<boolean>(false);


  constructor() {
    // FIX: Initialize FormBuilder and forms in the constructor.
    this.fb = inject(FormBuilder);

    this.customSubjectForm = this.fb.group({
      id: [''],
      name: ['', Validators.required],
      abbreviation: ['', Validators.required]
    });
    
    this.fixedPeriodForm = this.fb.group({
      subjectId: ['', Validators.required],
      teacherId: ['', Validators.required]
    });
  }

  nextStep() {
    if (this.currentStep() < this.steps.length) {
      this.currentStep.update(s => s + 1);
    }
  }

  prevStep() {
    if (this.currentStep() > 1) {
      if (this.currentStep() === 5) {
        this.restartScheduling();
      } else {
        this.currentStep.update(s => s - 1);
      }
    }
  }
  
  goToStep(step: number) {
    if (step < this.currentStep() && this.currentStep() === 5) {
      this.resetScheduling();
    }
    this.currentStep.set(step);
  }

  // --- Step 1 Methods ---
  togglePeriod(dayIndex: number, periodIndex: number): void {
    this.scheduleGrid.update(grid => {
      const newGrid = grid.map(day => day.map(period => ({ ...period })));
      newGrid[dayIndex][periodIndex].active = !newGrid[dayIndex][periodIndex].active;
      return newGrid;
    });
  }
  
  updateDecomposition(totalPeriods: number, value: string) {
    this.decompositionData.update(data => ({
      ...data,
      [totalPeriods]: value
    }));
  }

  // --- Step 2 Methods ---
  createEmptyAvailability(): boolean[][] {
    return Array(10).fill(null).map(() => Array(6).fill(false)); // 10 periods, 6 days, default available (false = not busy)
  }

  selectTeacher(teacher: Teacher) {
    this.selectedTeacher.set(teacher);
  }

  updateBulkConstraint(field: keyof Omit<TeacherConstraint, 'teacherId' | 'availability'>, value: string) {
    this.bulkTeacherConstraint.update(c => ({ ...c, [field]: Number(value) }));
  }

  startEditing(periodIndex: number, dayIndex: number): void {
    this.editingCell.set({ period: periodIndex, day: dayIndex });
  }

  cancelEditing(): void {
    this.editingCell.set(null);
  }

  saveNote(periodIndex: number, dayIndex: number, note: string): void {
    const trimmedNote = note.trim();
    
    this.bulkTeacherConstraint.update(c => {
      const newAvailability = c.availability.map(r => [...r]);
      newAvailability[periodIndex][dayIndex] = !!trimmedNote; // Busy if there is a note, free if not.
      return { ...c, availability: newAvailability };
    });

    this.bulkAvailabilityNotes.update(notes => {
      const newNotes = notes.map(r => [...r]);
      newNotes[periodIndex][dayIndex] = trimmedNote;
      return newNotes;
    });

    this.editingCell.set(null);
  }
  
  updateIndividualConstraint(field: keyof Omit<TeacherConstraint, 'teacherId' | 'availability'>, value: string) {
    const teacherId = this.selectedTeacher()?.id;
    if (!teacherId) return;

    this.teacherConstraints.update(constraints => {
      const newConstraints = {...constraints};
      const individualConstraint = newConstraints[teacherId] ? {...newConstraints[teacherId]} : {};
      
      const numValue = Number(value);
      const bulkValue = this.bulkTeacherConstraint()[field];
      
      if (value === '' || numValue === bulkValue) {
        delete individualConstraint[field];
      } else {
        (individualConstraint as any)[field] = numValue;
      }

      if (Object.keys(individualConstraint).length === 0) {
        delete newConstraints[teacherId];
      } else {
        newConstraints[teacherId] = individualConstraint;
      }
      
      return newConstraints;
    });
  }

  toggleIndividualTeacherAvailability(periodIndex: number, dayIndex: number) {
    const teacherId = this.selectedTeacher()?.id;
    if (!teacherId) return;

    if (this.bulkTeacherConstraint().availability[periodIndex][dayIndex]) {
        return; 
    }

    this.teacherConstraints.update(constraints => {
        const newConstraints = {...constraints};
        // Fix: Correctly initialize individualConstraint as a valid Partial<Omit<TeacherConstraint, 'teacherId'>>.
        // The previous `{ teacherId }` was incorrect as the value of the constraints map should not contain the teacherId.
        const individualConstraint: Partial<Omit<TeacherConstraint, 'teacherId'>> = newConstraints[teacherId] ? {...newConstraints[teacherId]} : {};
        
        if (!individualConstraint.availability) {
            individualConstraint.availability = this.createEmptyAvailability();
        }
        
        const newAvailability = JSON.parse(JSON.stringify(individualConstraint.availability));
        newAvailability[periodIndex][dayIndex] = !newAvailability[periodIndex][dayIndex];
        individualConstraint.availability = newAvailability;
        
        const isAllFalse = individualConstraint.availability.every(row => row.every(cell => !cell));
        if (isAllFalse) {
            delete individualConstraint.availability;
        }

        if (Object.keys(individualConstraint).length === 0) {
            delete newConstraints[teacherId];
        } else {
            newConstraints[teacherId] = individualConstraint;
        }
        
        return newConstraints;
    });
  }

  // --- Step 3 Methods ---
  openCustomSubjectModal(subject: Subject | null = null) {
    if (subject) {
        this.editingCustomSubject.set(subject);
        this.customSubjectForm.setValue({
            id: subject.id,
            name: subject.name,
            abbreviation: subject.abbreviation
        });
    } else {
        this.editingCustomSubject.set(null);
        this.customSubjectForm.reset();
    }
    this.isCustomSubjectModalOpen.set(true);
  }

  closeCustomSubjectModal() {
      this.isCustomSubjectModalOpen.set(false);
  }

  saveCustomSubject() {
      if (this.customSubjectForm.invalid) return;

      const formValue = this.customSubjectForm.value;
      const editing = this.editingCustomSubject();

      if (editing) {
          // Update existing subject
          this.customSubjects.update(subjects => 
              subjects.map(s => s.id === editing.id ? { ...s, name: formValue.name!, abbreviation: formValue.abbreviation! } : s)
          );
      } else {
          // Add new subject
          const newSubject: Subject = {
              id: `cs_${Date.now()}`,
              name: formValue.name!,
              abbreviation: formValue.abbreviation!
          };
          this.customSubjects.update(subjects => [...subjects, newSubject]);
      }
      this.closeCustomSubjectModal();
  }

  deleteCustomSubject(subjectId: string) {
      this.customSubjects.update(subjects => subjects.filter(s => s.id !== subjectId));
  }

  selectScopeForFixed(scope: { type: 'grade' | 'class'; id: string; name: string; classes?: Class[] }) {
    this.selectedScopeForFixed.set(scope);
  }

  openFixedPeriodModal(dayIndex: number, periodIndex: number) {
    this.editingFixedPeriodCell.set({ dayIndex, periodIndex });
    
    const existing = this.fixedPeriodForCell();
    if (existing) {
        this.fixedPeriodForm.setValue({
            subjectId: existing.subjectId,
            teacherId: existing.teacherId
        });
    } else {
        this.fixedPeriodForm.reset();
    }
    
    this.isFixedPeriodModalOpen.set(true);
  }
  
  closeFixedPeriodModal() {
    this.isFixedPeriodModalOpen.set(false);
    this.editingFixedPeriodCell.set(null);
  }

  saveFixedPeriod() {
    if (this.fixedPeriodForm.invalid || !this.selectedScopeForFixed() || !this.editingFixedPeriodCell()) {
      return;
    }
    const scope = this.selectedScopeForFixed()!;
    const { dayIndex, periodIndex } = this.editingFixedPeriodCell()!;
    const { subjectId, teacherId } = this.fixedPeriodForm.value;

    const classesToUpdate = scope.type === 'class' ? [{id: scope.id}] : scope.classes!;
    
    this.fixedPeriods.update(fp => {
        const newFp = { ...fp };
        for (const cls of classesToUpdate) {
            let classPeriods = [...(newFp[cls.id] || [])];
            classPeriods = classPeriods.filter(p => !(p.dayIndex === dayIndex && p.periodIndex === periodIndex));
            classPeriods.push({ classId: cls.id, subjectId: subjectId!, teacherId: teacherId!, dayIndex, periodIndex });
            newFp[cls.id] = classPeriods;
        }
        return newFp;
    });

    this.closeFixedPeriodModal();
  }

  clearFixedPeriod() {
    if (!this.selectedScopeForFixed() || !this.editingFixedPeriodCell()) return;

    const scope = this.selectedScopeForFixed()!;
    const { dayIndex, periodIndex } = this.editingFixedPeriodCell()!;
    
    const classesToUpdate = scope.type === 'class' ? [{id: scope.id}] : scope.classes!;

    this.fixedPeriods.update(fp => {
        const newFp = { ...fp };
        for (const cls of classesToUpdate) {
            if (!newFp[cls.id]) continue;
            newFp[cls.id] = newFp[cls.id].filter(p => !(p.dayIndex === dayIndex && p.periodIndex === periodIndex));
            if (newFp[cls.id].length === 0) {
                delete newFp[cls.id];
            }
        }
        return newFp;
    });

    this.closeFixedPeriodModal();
  }

  getFixedPeriodDisplay(dayIndex: number, periodIndex: number): { subject: string, teacher: string } | null {
    const scope = this.selectedScopeForFixed();
    if (!scope) return null;

    if (scope.type === 'class') {
        const classId = scope.id;
        const periods = this.fixedPeriods()[classId] || [];
        const period = periods.find(p => p.dayIndex === dayIndex && p.periodIndex === periodIndex);
        if (!period) return null;

        const subject = this.allSubjects().find(s => s.id === period.subjectId);
        const teacher = this.teachers().find(t => t.id === period.teacherId);
        
        return {
          subject: subject?.abbreviation || 'N/A',
          teacher: teacher?.name || 'N/A'
        };
    } else { // scope.type === 'grade'
        const gradeClasses = scope.classes;
        if (!gradeClasses || gradeClasses.length === 0) return null;

        const firstClassId = gradeClasses[0].id;
        const refPeriods = this.fixedPeriods()[firstClassId] || [];
        const refPeriod = refPeriods.find(p => p.dayIndex === dayIndex && p.periodIndex === periodIndex);

        if (!refPeriod) return null;
        
        for (let i = 1; i < gradeClasses.length; i++) {
            const currentClassId = gradeClasses[i].id;
            const currentPeriods = this.fixedPeriods()[currentClassId] || [];
            const currentPeriod = currentPeriods.find(p => p.dayIndex === dayIndex && p.periodIndex === periodIndex);

            if (!currentPeriod || currentPeriod.subjectId !== refPeriod.subjectId || currentPeriod.teacherId !== refPeriod.teacherId) {
                return null;
            }
        }
        
        const subject = this.allSubjects().find(s => s.id === refPeriod.subjectId);
        const teacher = this.teachers().find(t => t.id === refPeriod.teacherId);

        return {
          subject: subject?.abbreviation || 'N/A',
          teacher: teacher?.name || 'N/A'
        };
    }
  }

  // --- Methods for new Step 3 sections ---

  // Methods for "Hạn chế môn học nặng liên tiếp"
  addSameDayHeavyGroup() {
      this.sameDayHeavySubjectGroups.update(groups => [
          ...groups,
          { id: Date.now(), subjects: [], isOpen: false, searchTerm: '' }
      ]);
  }

  removeSameDayHeavyGroup(id: number) {
      this.sameDayHeavySubjectGroups.update(groups => groups.filter(g => g.id !== id));
  }

  toggleSameDayHeavyGroupDropdown(id: number) {
      this.sameDayHeavySubjectGroups.update(groups => groups.map(g => 
          g.id === id ? { ...g, isOpen: !g.isOpen } : { ...g, isOpen: false }
      ));
  }

  updateSameDaySearchTerm(id: number, term: string) {
      this.sameDayHeavySubjectGroups.update(groups => groups.map(g =>
          g.id === id ? { ...g, searchTerm: term } : g
      ));
  }

  toggleSubjectInSameDayGroup(groupId: number, subjectId: string) {
      this.sameDayHeavySubjectGroups.update(groups => groups.map(g => {
          if (g.id === groupId) {
              const subjects = g.subjects.includes(subjectId)
                  ? g.subjects.filter(s => s !== subjectId)
                  : [...g.subjects, subjectId];
              return { ...g, subjects };
          }
          return g;
      }));
  }

  filteredSubjects(group: { searchTerm: string; }) {
      return this.allSubjects().filter(s => s.name.toLowerCase().includes(group.searchTerm.toLowerCase()));
  }

  getSubjectNames(subjectIds: string[]): string {
      if (subjectIds.length === 0) return 'Tìm kiếm';
      return subjectIds.map(id => this.allSubjects().find(s => s.id === id)?.name).filter(Boolean).join(', ');
  }

  // Methods for "Tiết giảng không chồng lấn"
  addNonOverlappingRow() {
      this.nonOverlappingPeriods.update(rows => [
          ...rows,
          { id: Date.now(), subjectId: '', roomId: '', maxClasses: '' }
      ]);
  }

  removeNonOverlappingRow(id: number) {
      this.nonOverlappingPeriods.update(rows => rows.filter(r => r.id !== id));
  }
  
  updateNonOverlappingRow(id: number, field: 'subjectId' | 'roomId' | 'maxClasses', value: string) {
    this.nonOverlappingPeriods.update(rows => rows.map(r => 
      r.id === id ? { ...r, [field]: value } : r
    ));
  }

  // --- Step 4/5 Methods ---
  async startScheduling() {
    this.isScheduling.set(true);
    this.isSchedulingComplete.set(false);
    this.schedulingProgress.set(0);
    this.schedulingStatusText.set('Đang khởi tạo thuật toán...');

    const steps = [
      { text: 'Phân tích ràng buộc giáo viên...', delay: 1500, progress: 25 },
      { text: 'Xử lý các tiết học cố định...', delay: 1000, progress: 50 },
      { text: 'Tiến hành xếp lịch cho các lớp...', delay: 2000, progress: 75 },
      { text: 'Tối ưu hóa và kiểm tra xung đột...', delay: 1500, progress: 100 },
    ];

    for (const step of steps) {
      await new Promise(resolve => setTimeout(resolve, step.delay));
      this.schedulingStatusText.set(step.text);
      this.schedulingProgress.set(step.progress);
    }
    
    await new Promise(resolve => setTimeout(resolve, 500));
    this.isScheduling.set(false);
    this.isSchedulingComplete.set(true);
    this.currentStep.set(5);
  }

  resetScheduling() {
    this.isScheduling.set(false);
    this.isSchedulingComplete.set(false);
    this.schedulingProgress.set(0);
    this.schedulingStatusText.set('Bắt đầu quá trình xếp lịch...');
  }

  restartScheduling() {
    this.resetScheduling();
    this.goToStep(4);
  }
}
