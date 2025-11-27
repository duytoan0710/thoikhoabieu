export interface Subject {
  id: string;
  name: string;
  abbreviation: string;
}

export interface Class {
  id: string;
  name: string;
  grade: number;
}

export interface FixedPeriod {
  classId: string;
  subjectId: string;
  teacherId: string;
  dayIndex: number; // 0-5 for Mon-Sat
  periodIndex: number; // 0-9 for Period 1-10
}