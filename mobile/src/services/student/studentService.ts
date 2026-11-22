import { apiRequest } from '../api/apiClient';

export const studentService = {
  // Home & Content
  getHomeDashboard: () => apiRequest('/home/dashboard'),
  getPreviousPapers: (params = '') => apiRequest(`/home/previous-papers${params}`),
  getPreviousPapersFilters: () => apiRequest('/home/previous-papers/filters'),
  getFormulas: (params = '') => apiRequest(`/home/formulas${params}`),
  getStudyMaterials: (params = '') => apiRequest(`/home/study-materials${params}`),
  incrementMaterialDownload: (id: number | string) =>
    apiRequest(`/home/study-materials/${id}/download`, { method: 'POST' }),
  getGovtUpdates: () => apiRequest('/home/government-updates'),
  getSubjects: () => apiRequest('/home/subjects'),
  getChapters: (params = '') => apiRequest(`/home/chapters${params}`),
  toggleBookmark: (body: any) =>
    apiRequest('/home/bookmarks/toggle', { method: 'POST', body: JSON.stringify(body) }),
  getNotifications: () => apiRequest('/home/notifications'),
  markNotificationRead: (id: number | string) =>
    apiRequest(`/home/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () =>
    apiRequest('/home/notifications/read-all', { method: 'POST' }),

  // Q&A (Basic Concepts & Questions)
  getQACategories: () => apiRequest('/home/qa/categories'),
  getQAEntries: (params: { category?: string; subject_id?: string | number; search?: string; bookmarked_only?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.subject_id && params.subject_id !== 'ALL') qs.set('subject_id', String(params.subject_id));
    if (params.search) qs.set('search', params.search);
    if (params.bookmarked_only) qs.set('bookmarked_only', 'true');
    const queryStr = qs.toString();
    return apiRequest(`/home/qa${queryStr ? `?${queryStr}` : ''}`);
  },
  toggleQABookmark: (id: number | string) =>
    apiRequest(`/home/qa/${id}/bookmark`, { method: 'POST' }),

  // Examination Centre & Mock Tests
  getTests: (category = '', state = '') => {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.set('category', category);
    if (state && state !== 'ALL') params.set('state', state);
    const queryStr = params.toString();
    return apiRequest(`/tests${queryStr ? `?${queryStr}` : ''}`);
  },
  getTestDetails: (id: number | string) => apiRequest(`/tests/${id}`),
  startTest: (id: number | string) =>
    apiRequest(`/tests/${id}/start`, { method: 'POST' }),
  saveAnswer: (attemptId: number | string, body: any) =>
    apiRequest(`/tests/attempts/${attemptId}/answer`, { method: 'POST', body: JSON.stringify(body) }),
  submitTest: (attemptId: number | string, body: any) =>
    apiRequest(`/tests/attempts/${attemptId}/submit`, { method: 'POST', body: JSON.stringify(body) }),
  getResults: () => apiRequest('/tests/results/my'),
  getAttemptResult: (attemptId: number | string) =>
    apiRequest(`/tests/attempts/${attemptId}/result`),
  getTestResults: (attemptId: number | string) =>
    apiRequest(`/tests/attempts/${attemptId}/results`),

  // Chapter Practice (7-Step Interactive Flow) & PYQ CBT Mode
  startChapterPractice: (chapterId: number | string) =>
    apiRequest(`/tests/chapter-practice/${chapterId}/start`, { method: 'POST' }),
  startPreviousPaperCBT: (paperId: number | string) =>
    apiRequest(`/papers/${paperId}/start-test`, { method: 'POST' }),
  getChapterPracticeChapters: (params: { state?: string; subject_id?: string | number; inter_year?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params.subject_id && params.subject_id !== 'ALL') qs.set('subject_id', String(params.subject_id));
    if (params.inter_year && params.inter_year !== 'ALL') qs.set('inter_year', params.inter_year);
    const queryStr = qs.toString();
    return apiRequest(`/tests/chapter-practice/chapters${queryStr ? `?${queryStr}` : ''}`);
  },
  generateChapterPractice: (body: any) =>
    apiRequest('/tests/chapter-practice/generate', { method: 'POST', body: JSON.stringify(body) }),
  getPracticeHistory: () =>
    apiRequest('/tests/chapter-practice/history'),
  getPracticeBookmarks: (state?: string) =>
    apiRequest(state && state !== 'ALL' ? `/tests/chapter-practice/bookmarks?state=${state}` : '/tests/chapter-practice/bookmarks'),
  togglePracticeBookmark: (questionId: number | string) =>
    apiRequest('/tests/chapter-practice/bookmark', { method: 'POST', body: JSON.stringify({ question_id: questionId }) }),

  // Daily Streak
  getStreak: () => apiRequest('/home/streak'),
  checkInStreak: () => apiRequest('/home/streak/check-in', { method: 'POST' }),

  // Notification Preferences & Push Tokens
  getNotificationPreferences: () => apiRequest('/home/notifications/preferences'),
  updateNotificationPreferences: (body: any) =>
    apiRequest('/home/notifications/preferences', { method: 'PUT', body: JSON.stringify(body) }),
  registerPushToken: (token: string, platform?: string, deviceName?: string) =>
    apiRequest('/home/notifications/push-token', {
      method: 'POST',
      body: JSON.stringify({ expo_push_token: token, platform, device_name: deviceName })
    }),
  deactivatePushToken: (token: string) =>
    apiRequest('/home/notifications/push-token', {
      method: 'DELETE',
      body: JSON.stringify({ expo_push_token: token })
    }),

  // Profile & Analytics
  getStudentProfile: () => apiRequest('/profile/student'),
  getAnalytics: () => apiRequest('/profile/analytics'),
  getWrongQuestions: () => apiRequest('/profile/wrong-questions'),
  getUnattemptedQuestions: () => apiRequest('/profile/unattempted-questions'),
  getSavedQuestions: () => apiRequest('/profile/saved-questions'),

  // Payments & Subscriptions
  getPlans: (accountType?: string) =>
    apiRequest(accountType ? `/payments/plans?account_type=${accountType}` : '/payments/plans'),
  getSubscriptionPlans: (accountType = 'student') =>
    apiRequest(`/payments/plans?account_type=${accountType}`),
  validatePromoCode: (code: string, planId?: string, accountType = 'student') =>
    apiRequest('/payments/validate-promo', {
      method: 'POST',
      body: JSON.stringify({ code, plan_id: planId, account_type: accountType })
    }),
  createPaymentOrder: (planId: string, promoCode?: string) =>
    apiRequest('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ plan_id: planId, promo_code: promoCode })
    }),
  verifyPayment: (body: any) =>
    apiRequest('/payments/verify', { method: 'POST', body: JSON.stringify(body) }),
  getMySubscription: () => apiRequest('/payments/my-subscription'),
  checkFeatureAccess: (featureId: string) => apiRequest(`/payments/feature-access/${featureId}`),
  checkFreemiumAccess: (
    contentType: 'study_material' | 'formula' | 'previous_paper' | 'test' | 'tutor_profile',
    itemId: string | number,
    testCategory?: string
  ) =>
    apiRequest('/payments/check-freemium', {
      method: 'POST',
      body: JSON.stringify({ content_type: contentType, item_id: String(itemId), test_category: testCategory })
    }),
  getPaymentHistory: () => apiRequest('/payments/history'),
  getAppFaqs: () => apiRequest('/home/qa')
};
