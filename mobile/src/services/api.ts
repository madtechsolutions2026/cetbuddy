import {
  getApiBase,
  getServerOrigin,
  setToken,
  getToken,
  setUnauthorizedHandler,
  ApiError,
  apiRequest
} from './api/apiClient';
import { authService } from './auth/authService';
import { studentService } from './student/studentService';
import { teacherService } from './teacher/teacherService';
import { tutorService } from './tutor/tutorService';

export {
  getApiBase,
  getServerOrigin,
  setToken,
  getToken,
  setUnauthorizedHandler,
  ApiError,
  apiRequest
};

// Unified CetBuddy Mobile API Service Hub
export const API = {
  ...authService,
  ...studentService,
  ...teacherService,
  ...tutorService
};

export default API;
