import { apiRequest } from '../api/apiClient';

export const authService = {
  // Student Role Authentication
  studentLogin: (body: any) =>
    apiRequest('/student/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  studentSignup: (body: any) =>
    apiRequest('/student/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  // Tutor Role Authentication
  tutorLogin: (body: any) =>
    apiRequest('/tutor/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  tutorSignup: (body: any) =>
    apiRequest('/tutor/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  // Teacher Role Authentication
  teacherLogin: (body: any) =>
    apiRequest('/teacher/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  teacherRegister: (body: any) =>
    apiRequest('/teacher/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  // Shared Account Security & Profile
  forgotPassword: (body: any) =>
    apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (body: any) =>
    apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  updateProfile: (body: any) =>
    apiRequest('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
  getMe: () =>
    apiRequest('/auth/me'),
  logout: () =>
    apiRequest('/auth/logout', { method: 'POST' })
};
