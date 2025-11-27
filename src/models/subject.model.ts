
export interface Teacher {
  id: string;
  name: string;
}

export interface TeacherConstraint {
  teacherId: string;
  maxPeriodsPerDay: number;
  maxConsecutivePeriods: number;
  restPeriodsBetween: number;
  offDaysPerWeek: number;
  availability: boolean[][]; // Lưới 10 (tiết) x 6 (ngày)
}
