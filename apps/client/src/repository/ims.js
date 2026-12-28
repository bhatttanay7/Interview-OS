import { http, httpBlob, jsonBody } from '../network/http';
export const api = {
    login: (email, password) => http('/auth/login', { method: 'POST', body: jsonBody({ email, password }) }),
    register: (name, mobileNumber, email, password) => http('/auth/register', { method: 'POST', body: jsonBody({ name, mobileNumber, email, password }) }),
    me: () => http('/auth/me'),
    changePassword: (currentPassword, newPassword) => http('/auth/password', {
        method: 'PATCH',
        body: jsonBody({ currentPassword, newPassword }),
    }),
    deleteAccount: (currentPassword) => http('/auth/account', {
        method: 'DELETE',
        body: jsonBody({ currentPassword }),
    }),
    dashboard: () => http('/dashboard'),
    requests: () => http('/requests'),
    createRequest: (request) => {
        const body = new FormData();
        Object.entries(request).forEach(([key, value]) => {
            if (key !== 'certificate')
                body.append(key, value);
        });
        body.append('certificate', request.certificate);
        return http('/requests', { method: 'POST', body });
    },
    deleteRequest: (requestId) => http(`/requests/${requestId}`, { method: 'DELETE' }),
    decideRequest: (requestId, decision) => http(`/company/requests/${requestId}/decision`, {
        method: 'PATCH',
        body: jsonBody({ decision }),
    }),
    proposeInterviewType: (requestId) => http(`/company/requests/${requestId}/type-change`, {
        method: 'PATCH',
        body: jsonBody({}),
    }),
    respondToInterviewType: (requestId, response) => http(`/requests/${requestId}/type-change-response`, {
        method: 'PATCH',
        body: jsonBody({ response }),
    }),
    schedule: (id, phase) => http(`/requests/${id}/schedule`, { method: 'PATCH', body: jsonBody({ phase }) }),
    attendPhase: (phaseId) => http(`/phases/${phaseId}/attend`, { method: 'POST', body: jsonBody({}) }),
    recordPhaseResult: (phaseId, score, totalPoints) => http(`/company/phases/${phaseId}/result`, { method: 'PATCH', body: jsonBody({ score, totalPoints }) }),
    completePhase: (phaseId, passed) => http(`/company/phases/${phaseId}/complete`, { method: 'PATCH', body: jsonBody({ passed }) }),
    submitTechnicalWork: (phaseId, sourceCode, archive) => {
        const body = new FormData();
        body.append('sourceCode', sourceCode);
        if (archive)
            body.append('archive', archive);
        return http(`/phases/${phaseId}/technical-submission`, { method: 'POST', body });
    },
    candidateTechnicalSubmission: (phaseId) => http(`/phases/${phaseId}/technical-submission`),
    technicalSubmission: (phaseId) => http(`/company/phases/${phaseId}/technical-submission`),
    technicalArchive: (phaseId) => httpBlob(`/company/phases/${phaseId}/technical-submission/archive`),
    requestCertificate: (requestId) => httpBlob(`/company/requests/${requestId}/certificate`),
    createOffer: (requestId, offer) => {
        const body = new FormData();
        Object.entries(offer).forEach(([key, value]) => {
            if (key !== 'document' && value !== undefined)
                body.append(key, value);
        });
        if (offer.document)
            body.append('document', offer.document);
        return http(`/company/requests/${requestId}/offer`, { method: 'POST', body });
    },
    offerDocument: (requestId) => httpBlob(`/requests/${requestId}/offer-document`),
    respondToOffer: (requestId, response) => http(`/requests/${requestId}/offer-response`, {
        method: 'PATCH',
        body: jsonBody({ response }),
    }),
    companies: () => http('/companies'),
    myCompany: () => http('/companies/mine'),
    createCompany: (company) => http('/companies', { method: 'POST', body: jsonBody(company) }),
    updateCompany: (company) => http('/companies/mine', { method: 'PATCH', body: jsonBody(company) }),
    uploadCompanyMedia: (files) => {
        const body = new FormData();
        for (const file of files)
            body.append('media', file);
        return http('/companies/mine/media', { method: 'POST', body });
    },
    deleteCompanyMedia: (mediaId) => http(`/companies/mine/media/${mediaId}`, { method: 'DELETE' }),
    clearCompanyMedia: () => http('/companies/mine/media', { method: 'DELETE' }),
    companyRequests: () => http('/company/requests'),
    notifications: () => http('/notifications'),
    markNotificationRead: (notificationId) => http(`/notifications/${notificationId}/read`, { method: 'PATCH', body: jsonBody({}) }),
    markAllNotificationsRead: () => http('/notifications/read-all', { method: 'PATCH', body: jsonBody({}) }),
    clearNotifications: () => http('/notifications', { method: 'DELETE' }),
    libraries: () => http('/libraries'),
    createLibrary: (name, description, parentId) => http('/libraries', { method: 'POST', body: jsonBody({ name, description, parentId }) }),
    questions: (libraryId) => http(`/libraries/${libraryId}/questions`),
    questionBank: () => http('/question-bank'),
    createQuestion: (libraryId, question) => http(`/libraries/${libraryId}/questions`, { method: 'POST', body: jsonBody(question) }),
    technicalTasks: () => http('/technical-tasks'),
    createTechnicalTask: (task) => http('/technical-tasks', { method: 'POST', body: jsonBody(task) }),
    deleteTechnicalTask: (taskId) => http(`/technical-tasks/${taskId}`, { method: 'DELETE' }),
    startAssessment: (phaseId) => http(`/phases/${phaseId}/assessment/start`, { method: 'POST', body: jsonBody({}) }),
    submitAssessment: (phaseId, answers) => http(`/phases/${phaseId}/assessment/submit`, { method: 'POST', body: jsonBody({ answers }) }),
    assessmentResults: (phaseId) => http(`/phases/${phaseId}/assessment/results`),
    reviewAssessment: (phaseId, answers) => http(`/phases/${phaseId}/assessment/review`, { method: 'PATCH', body: jsonBody({ answers }) }),
};
