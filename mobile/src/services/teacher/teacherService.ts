import { apiRequest } from '../api/apiClient';

export const teacherService = {
  // Proctored Institute Examination Management
  lookupExamCode: (code: string) =>
    apiRequest(`/institute/exams/code/${encodeURIComponent(code)}`),
  joinExam: (code: string) =>
    apiRequest('/institute/exams/join', { method: 'POST', body: JSON.stringify({ exam_code: code }) }),
  reportViolation: (body: any) =>
    apiRequest('/institute/exams/violations', { method: 'POST', body: JSON.stringify(body) }),
  saveExamAnswer: (body: any) =>
    apiRequest('/institute/exams/save-answer', { method: 'POST', body: JSON.stringify(body) }),
  submitExam: (body: any) =>
    apiRequest('/institute/exams/submit', { method: 'POST', body: JSON.stringify(body) }),
  createExam: (body: any) =>
    apiRequest('/institute/exams/create', { method: 'POST', body: JSON.stringify(body) }),
  updateExam: (examId: number | string, body: any) =>
    apiRequest(`/institute/exams/${examId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteExam: (examId: number | string) =>
    apiRequest(`/institute/exams/${examId}`, { method: 'DELETE' }),
  getMyTeacherExams: () =>
    apiRequest('/institute/exams/my-exams'),
  getExamResults: (examId: number | string) =>
    apiRequest(`/institute/exams/${examId}/results`),
  getExamQuestions: (examId: number | string) =>
    apiRequest(`/institute/exams/${examId}/questions`),
  addExamQuestion: (examId: number | string, body: any) =>
    apiRequest(`/institute/exams/${examId}/questions`, { method: 'POST', body: JSON.stringify(body) }),
  deleteExamQuestion: (examId: number | string, questionId: number | string) =>
    apiRequest(`/institute/exams/${examId}/questions/${questionId}`, { method: 'DELETE' }),
  bulkImportExamQuestions: (examId: number | string, questions: any[]) =>
    apiRequest(`/institute/exams/${examId}/bulk-import`, { method: 'POST', body: JSON.stringify({ questions }) }),
  getParticipantViolations: (examId: number | string, participantId: number | string) =>
    apiRequest(`/institute/exams/${examId}/violations/${participantId}`),
  getParticipantExamResult: (participantId: number | string) =>
    apiRequest(`/institute/exams/participants/${participantId}/results`),
  getExamJsonTemplate: () =>
    apiRequest('/institute/exams/json-template')
};
