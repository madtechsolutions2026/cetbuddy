import { apiRequest } from '../api/apiClient';

export const tutorService = {
  // Tutor Discovery & Demo Booking (Student Facing)
  getTutorFilterOptions: () =>
    apiRequest('/tutors/filter-options'),
  getTutors: (params = '') =>
    apiRequest(`/tutors${params}`),
  getTutorDetails: (id: number | string) =>
    apiRequest(`/tutors/${id}`),
  bookDemo: (tutorId: number | string, body: any) =>
    apiRequest(`/tutors/${tutorId}/demo-bookings`, { method: 'POST', body: JSON.stringify(body) }),
  getMyDemoBookings: () =>
    apiRequest('/tutors/my/demo-bookings'),
  cancelDemoBooking: (bookingId: number | string) =>
    apiRequest(`/tutors/demo-bookings/${bookingId}/cancel`, { method: 'POST' }),
  respondReschedule: (bookingId: number | string, accept: boolean) =>
    apiRequest(`/tutors/demo-bookings/${bookingId}/respond-reschedule`, { method: 'POST', body: JSON.stringify({ accept }) }),
  submitDemoFeedback: (
    bookingId: number | string,
    body: { feedback_result: 'SUCCESSFUL' | 'NOT_SUCCESSFUL'; rating?: number; remarks?: string }
  ) =>
    apiRequest(`/tutors/demo-bookings/${bookingId}/feedback`, { method: 'POST', body: JSON.stringify(body) }),
  requestTutor: (id: number | string, body: any) =>
    apiRequest(`/tutors/${id}/request`, { method: 'POST', body: JSON.stringify(body) }),
  getMyTutorRequests: () =>
    apiRequest('/tutors/my/requests'),

  // Tutor Portal (Tutor Role Facing)
  getTutorDashboard: () =>
    apiRequest('/tutor/dashboard/overview'),
  updateTutorProfile: (body: any) =>
    apiRequest('/tutor/profile', { method: 'PUT', body: JSON.stringify(body) }),
  getTutorSlots: () =>
    apiRequest('/tutor/slots'),
  createTutorSlot: (body: any) =>
    apiRequest('/tutor/slots', { method: 'POST', body: JSON.stringify(body) }),
  updateTutorSlot: (slotId: number | string, body: any) =>
    apiRequest(`/tutor/slots/${slotId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTutorSlot: (slotId: number | string) =>
    apiRequest(`/tutor/slots/${slotId}`, { method: 'DELETE' }),
  getTutorDemoBookings: () =>
    apiRequest('/tutor/demo-bookings'),
  decideDemoBooking: (bookingId: number | string, body: any) =>
    apiRequest(`/tutor/demo-bookings/${bookingId}/decide`, { method: 'POST', body: JSON.stringify(body) }),
  completeDemoBooking: (bookingId: number | string, body: any) =>
    apiRequest(`/tutor/demo-bookings/${bookingId}/complete`, { method: 'POST', body: JSON.stringify(body) }),
  respondTutorRequest: (id: number | string, body: any) =>
    apiRequest(`/tutor/requests/${id}/respond`, { method: 'POST', body: JSON.stringify(body) }),
  getConversations: () =>
    apiRequest('/tutor/conversations/list'),
  getMessages: (convId: number | string) =>
    apiRequest(`/tutor/conversations/${convId}/messages`),
  sendMessage: (convId: number | string, text: string) =>
    apiRequest(`/tutor/conversations/${convId}/messages`, { method: 'POST', body: JSON.stringify({ message_text: text }) }),

  // Availability Status Toggle (Active / Inactive)
  updateTutorAvailabilityStatus: (status: 'active' | 'inactive') =>
    apiRequest('/tutor/availability-status', {
      method: 'PUT',
      body: JSON.stringify({ availability_status: status })
    })
};
