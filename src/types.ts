export interface Student {
  id: string;
  name: string;
  avatar: string;
  attentionScore: number; // 0-100
  status: 'focused' | 'distracted' | 'idle';
  lastActive: string;
  attendancePercentage: number;
  isPresent: boolean;
  feedback?: string;
}

export interface ClassroomSession {
  id: string;
  startTime: string;
  averageAttention: number;
  studentCount: number;
  topic: string;
}

export interface AttentionDataPoint {
  time: string;
  score: number;
}

export interface AnalysisResult {
  overallScore: number;
  summary: string;
  recommendations: string[];
  studentStates: {
    studentId: string;
    state: 'focused' | 'distracted' | 'idle';
    confidence: number;
  }[];
}
