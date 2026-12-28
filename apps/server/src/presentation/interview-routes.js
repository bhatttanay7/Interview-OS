import { z } from 'zod';
import { authenticate, ownedCompanyId, requireCompanyOwner } from './auth-routes.js';
import { pool } from '../repository/db.js';

const requestInput = z.object({
    companyId: z.string().uuid(),
    position: z.string().trim().min(2).max(120),
    message: z.string().trim().max(2000).default(''),
    qualification: z.string().trim().min(2).max(2000),
    preferredMode: z.enum(['live', 'local']),
});
const scheduleInput = z.object({
    phase: z.object({
        phaseType: z.enum(['online', 'oral', 'technical']),
        mode: z.enum(['online', 'in_person']),
        startsAt: z.string().datetime(),
        durationMinutes: z.number().int().min(5).max(480),
        location: z.string().max(300).default(''),
        notes: z.string().max(2000).default(''),
        questionIds: z.array(z.string().uuid()).max(100).default([]),
        taskId: z.string().uuid().nullable().default(null),
    }).superRefine((phase, context) => {
        if (new Date(phase.startsAt).getTime() <= Date.now())
            context.addIssue({ code: 'custom', path: ['startsAt'], message: 'Interview dates must be in the future.' });
        if (new Set(phase.questionIds).size !== phase.questionIds.length)
            context.addIssue({ code: 'custom', path: ['questionIds'], message: 'A question can only be added once per phase.' });
        if (phase.phaseType === 'online' && !phase.questionIds.length)
            context.addIssue({ code: 'custom', path: ['questionIds'], message: 'Add at least one question to the online phase.' });
        if (phase.phaseType !== 'online' && phase.questionIds.length)
            context.addIssue({ code: 'custom', path: ['questionIds'], message: 'Only the written phase can use assessment questions.' });
        if (phase.phaseType === 'online' && phase.mode !== 'online')
            context.addIssue({ code: 'custom', path: ['mode'], message: 'Written interviews are always Live.' });
        if (phase.phaseType === 'technical' && !phase.taskId)
            context.addIssue({ code: 'custom', path: ['taskId'], message: 'Choose a Tech Interview task from the Interview Library.' });
        if (phase.phaseType !== 'technical' && phase.taskId)
            context.addIssue({ code: 'custom', path: ['taskId'], message: 'Only Tech Interviews can use a saved task.' });
        if (phase.phaseType !== 'online' && phase.mode === 'online') {
            let isMeetLink = false;
            try {
                const url = new URL(phase.location);
                isMeetLink = url.protocol === 'https:' && url.hostname === 'meet.google.com';
            }
            catch {
                isMeetLink = false;
            }
            if (!isMeetLink)
                context.addIssue({ code: 'custom', path: ['location'], message: 'Enter a valid Google Meet link for Live interviews.' });
        }
        if (phase.phaseType !== 'online' && phase.mode === 'in_person' && !phase.location.trim())
            context.addIssue({ code: 'custom', path: ['location'], message: 'Enter the Local interview location.' });
    }),
});

const phaseTitles = { online: 'Written interview', oral: 'Oral interview', technical: 'Tech interview' };
const phaseJson = `COALESCE(json_agg(json_build_object(
  'id', p.id, 'phaseType', p.phase_type, 'title', p.title, 'mode', p.mode,
  'startsAt', p.starts_at, 'durationMinutes', p.duration_minutes,
  'location', p.location, 'notes', p.notes,
  'status', CASE WHEN p.status = 'scheduled'
    AND now() >= p.starts_at + interval '5 minutes' THEN 'dismissed' ELSE p.status END,
  'score', COALESCE(p.score, a.score), 'totalPoints', COALESCE(p.total_points, a.total_points),
  'passed', p.passed,
  'attemptStatus', a.status,
  'technicalSubmissionStatus', CASE WHEN ts.phase_id IS NULL THEN NULL ELSE 'submitted' END,
  'technicalSubmittedAt', ts.submitted_at
) ORDER BY CASE p.phase_type WHEN 'online' THEN 1 WHEN 'oral' THEN 2 ELSE 3 END)
  FILTER (WHERE p.id IS NOT NULL), '[]') AS phases`;

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const zipTypes = new Set(['application/zip', 'application/x-zip-compressed']);
const offerDocumentTypes = new Set([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const maximumCertificateBytes = 5 * 1024 * 1024;
const maximumSubmissionBytes = 10 * 1024 * 1024;
function isValidImage(type, bytes) {
    if (type === 'image/jpeg')
        return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (type === 'image/png')
        return bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return type === 'image/webp' && bytes.length > 12 &&
        bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}
function isZipArchive(bytes) {
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
        ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
            (bytes[2] === 0x05 && bytes[3] === 0x06) ||
            (bytes[2] === 0x07 && bytes[3] === 0x08));
}
function isValidOfferDocument(type, bytes) {
    if (type === 'application/pdf')
        return bytes.length > 4 && bytes.toString('ascii', 0, 5) === '%PDF-';
    return type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' &&
        isZipArchive(bytes);
}
function safeDownloadFilename(filename) {
    return filename.replace(/[\r\n"\\/]/g, '_').slice(0, 200) || 'download';
}

export async function registerInterviewRoutes(app) {
    app.get('/dashboard', { preHandler: authenticate }, async (request) => {
        const companyId = await ownedCompanyId(request.user.sub);
        const { rows } = companyId
            ? await pool.query(`SELECT
                (SELECT count(*)::int FROM interview_requests WHERE company_id = $1 AND status = 'requested') AS pending_requests,
                (SELECT count(*)::int FROM interview_requests WHERE company_id = $1 AND status IN ('approved', 'scheduled')) AS scheduled_interviews,
                (SELECT count(DISTINCT candidate_id)::int FROM interview_requests WHERE company_id = $1) AS candidates,
                (SELECT count(*)::int FROM question_libraries WHERE company_id = $1) AS libraries`, [companyId])
            : await pool.query(`SELECT
                (SELECT count(*)::int FROM interview_requests WHERE candidate_id = $1 AND status IN ('requested', 'approved')) AS pending_requests,
                (SELECT count(*)::int FROM interview_requests WHERE candidate_id = $1 AND status = 'scheduled') AS scheduled_interviews,
                (SELECT count(*)::int FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id WHERE r.candidate_id = $1 AND p.status = 'scheduled' AND p.starts_at >= now()) AS upcoming_phases`, [request.user.sub]);
        return { stats: rows[0] };
    });

    app.get('/requests', { preHandler: authenticate }, async (request) => {
        const { rows } = await pool.query(`SELECT r.id, r.company_id, r.company, r.position, r.message, r.status,
          r.preferred_mode, r.proposed_mode, r.mode_change_status, r.created_at,
          CASE WHEN o.id IS NULL THEN NULL ELSE json_build_object(
            'salary', o.salary, 'joiningDate', o.joining_date, 'joiningMode', o.joining_mode,
            'address', o.address, 'documentFilename', o.document_filename,
            'response', o.response, 'createdAt', o.created_at
          ) END AS offer,
          ${phaseJson}
          FROM interview_requests r
          LEFT JOIN interview_phases p ON p.request_id = r.id
          LEFT JOIN assessment_attempts a ON a.phase_id = p.id
          LEFT JOIN technical_submissions ts ON ts.phase_id = p.id
          LEFT JOIN hiring_offers o ON o.request_id = r.id
          WHERE r.candidate_id = $1
          GROUP BY r.id, o.id ORDER BY r.created_at DESC`, [request.user.sub]);
        return { requests: rows };
    });

    app.get('/company/requests', { preHandler: requireCompanyOwner }, async (request) => {
        const companyId = await ownedCompanyId(request.user.sub);
        const { rows } = await pool.query(`SELECT r.id, r.company_id, r.company, r.position, r.message, r.status,
          r.preferred_mode, r.proposed_mode, r.mode_change_status, r.created_at,
          CASE WHEN o.id IS NULL THEN NULL ELSE json_build_object(
            'salary', o.salary, 'joiningDate', o.joining_date, 'joiningMode', o.joining_mode,
            'address', o.address, 'documentFilename', o.document_filename,
            'response', o.response, 'createdAt', o.created_at
          ) END AS offer,
          u.id AS candidate_id, u.name AS candidate_name, u.email AS candidate_email,
          u.mobile_number AS candidate_mobile, r.qualification,
          r.certificate_filename, r.certificate_content_type,
          ${phaseJson}
          FROM interview_requests r JOIN users u ON u.id = r.candidate_id
          LEFT JOIN interview_phases p ON p.request_id = r.id
          LEFT JOIN assessment_attempts a ON a.phase_id = p.id
          LEFT JOIN technical_submissions ts ON ts.phase_id = p.id
          LEFT JOIN hiring_offers o ON o.request_id = r.id
          WHERE r.company_id = $1
          GROUP BY r.id, u.id, o.id ORDER BY r.created_at DESC`, [companyId]);
        return { requests: rows };
    });

    app.post('/requests', { preHandler: authenticate }, async (request, reply) => {
        if (await ownedCompanyId(request.user.sub))
            return reply.code(403).send({ message: 'Company administrators cannot request interviews at other companies.' });
        const fields = {};
        let certificate;
        try {
            for await (const part of request.parts({ limits: { files: 1, fileSize: maximumCertificateBytes } })) {
                if (part.type === 'file') {
                    if (part.fieldname !== 'certificate' || certificate)
                        return reply.code(400).send({ message: 'Upload one qualification certificate image.' });
                    if (!imageTypes.has(part.mimetype))
                        return reply.code(400).send({ message: 'Upload a JPEG, PNG, or WebP certificate image.' });
                    const bytes = await part.toBuffer();
                    if (!isValidImage(part.mimetype, bytes))
                        return reply.code(400).send({ message: 'The certificate file is not a valid image.' });
                    certificate = {
                        filename: part.filename.replace(/[\\/]/g, '_').slice(0, 200) || 'certificate',
                        contentType: part.mimetype,
                        bytes,
                    };
                }
                else {
                    fields[part.fieldname] = part.value;
                }
            }
        }
        catch (error) {
            if (error?.code === 'FST_REQ_FILE_TOO_LARGE')
                return reply.code(413).send({ message: 'The certificate image must be 5 MB or smaller.' });
            if (error?.code === 'FST_FILES_LIMIT')
                return reply.code(413).send({ message: 'Upload one certificate image per request.' });
            throw error;
        }
        const parsed = requestInput.safeParse(fields);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Enter the role and qualification details.' });
        if (!certificate)
            return reply.code(400).send({ message: 'Upload an image of your qualification certificate.' });
        const { rows: companyRows } = await pool.query('SELECT id, name, owner_user_id FROM companies WHERE id = $1', [parsed.data.companyId]);
        if (!companyRows[0])
            return reply.code(404).send({ message: 'Company not found.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const candidate = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [request.user.sub]);
            if (!candidate.rowCount) {
                await client.query('ROLLBACK');
                return reply.code(401).send({ message: 'Your account is no longer available.' });
            }
            const restriction = await client.query(`SELECT 1 FROM company_user_restrictions
              WHERE company_id = $1 AND user_id = $2`,
            [companyRows[0].id, request.user.sub]);
            if (restriction.rowCount) {
                await client.query('ROLLBACK');
                return reply.code(403).send({ message: 'This company has restricted your interview requests.' });
            }
            const activeRequest = await client.query(`SELECT id FROM interview_requests
              WHERE candidate_id = $1 AND company_id = $2
                AND status IN ('requested', 'approved', 'scheduled')
                AND NOT (status = 'scheduled' AND EXISTS (
                  SELECT 1 FROM interview_phases p
                  WHERE p.request_id = interview_requests.id AND p.status = 'scheduled'
                    AND p.starts_at + interval '5 minutes' <= now()
                ))
              LIMIT 1`,
            [request.user.sub, companyRows[0].id]);
            if (activeRequest.rowCount) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'You already have an active interview request with this company. You can request an interview from another company.' });
            }
            const { rows } = await client.query(`INSERT INTO interview_requests
              (candidate_id, company_id, company, position, message, qualification,
               preferred_mode, certificate_filename, certificate_content_type, certificate_size_bytes, certificate_file_data)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
              RETURNING id, company_id, company, position, message, qualification, preferred_mode, status, created_at`,
            [request.user.sub, companyRows[0].id, companyRows[0].name, parsed.data.position, parsed.data.message,
                parsed.data.qualification, parsed.data.preferredMode, certificate.filename, certificate.contentType, certificate.bytes.length, certificate.bytes]);
            const interviewRequest = rows[0];
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_request', 'New interview request',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [companyRows[0].owner_user_id, `${interviewRequest.company} received a request for ${interviewRequest.position}.`,
                `interview-request:${interviewRequest.id}`]);
            await client.query('COMMIT');
            return reply.code(201).send({ request: interviewRequest });
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.get('/company/requests/:id/certificate', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview request ID.' });
        const companyId = await ownedCompanyId(request.user.sub);
        const { rows } = await pool.query(`SELECT r.certificate_content_type, r.certificate_file_data
          FROM interview_requests r WHERE r.id = $1 AND r.company_id = $2`,
        [params.data.id, companyId]);
        if (!rows[0]?.certificate_file_data)
            return reply.code(404).send({ message: 'Qualification certificate not found.' });
        return reply.type(rows[0].certificate_content_type)
            .header('X-Content-Type-Options', 'nosniff')
            .send(rows[0].certificate_file_data);
    });

    app.patch('/company/requests/:id/type-change', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview request ID.' });
        const companyId = await ownedCompanyId(request.user.sub);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT id, candidate_id, company, position, status, preferred_mode, mode_change_status
              FROM interview_requests WHERE id = $1 AND company_id = $2 FOR UPDATE`,
            [params.data.id, companyId]);
            const interviewRequest = rows[0];
            if (!interviewRequest) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview request not found.' });
            }
            if (interviewRequest.status !== 'requested' || interviewRequest.mode_change_status !== 'none') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'An interview type change can only be requested once while the interview request is awaiting review.' });
            }
            const proposedMode = interviewRequest.preferred_mode === 'live' ? 'local' : 'live';
            await client.query(`UPDATE interview_requests
              SET proposed_mode = $2, mode_change_status = 'pending'
              WHERE id = $1`, [interviewRequest.id, proposedMode]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_mode_change', 'Interview type change requested',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [interviewRequest.candidate_id,
                `${interviewRequest.company ?? ''} would like to change your interview type to ${proposedMode === 'live' ? 'Live' : 'Local'} for ${interviewRequest.position}. Approve or decline this change in My interviews.`,
                `interview-mode-proposal:${interviewRequest.id}`]);
            await client.query('COMMIT');
            return { proposedMode, message: `Asked the candidate to switch to ${proposedMode === 'live' ? 'Live' : 'Local'}.` };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.patch('/requests/:id/type-change-response', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        const parsed = z.object({ response: z.enum(['approve', 'decline']) }).safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Provide a valid interview request and type-change response.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT r.id, r.candidate_id, r.position, r.company,
                r.status, r.preferred_mode, r.proposed_mode, r.mode_change_status, c.owner_user_id
              FROM interview_requests r JOIN companies c ON c.id = r.company_id
              WHERE r.id = $1 AND r.candidate_id = $2
                AND NOT EXISTS (SELECT 1 FROM companies owned WHERE owned.owner_user_id = $2)
              FOR UPDATE OF r`,
            [params.data.id, request.user.sub]);
            const interviewRequest = rows[0];
            if (!interviewRequest) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview request not found.' });
            }
            if (interviewRequest.status !== 'requested' || interviewRequest.mode_change_status !== 'pending') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'There is no pending interview type change to respond to.' });
            }
            const approved = parsed.data.response === 'approve';
            if (approved) {
                await client.query(`UPDATE interview_requests
                  SET preferred_mode = proposed_mode, mode_change_status = 'accepted', status = 'approved'
                  WHERE id = $1`, [interviewRequest.id]);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_mode_response', 'Candidate approved interview type change',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [interviewRequest.owner_user_id,
                    `The candidate approved the change to ${interviewRequest.proposed_mode === 'live' ? 'Live' : 'Local'} for ${interviewRequest.position}. The request is approved; schedule the interview.`,
                    `interview-mode-response:${interviewRequest.id}:approve`]);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_approved', 'Interview request approved',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [request.user.sub,
                    `You approved the ${interviewRequest.proposed_mode === 'live' ? 'Live' : 'Local'} interview type. Your request for ${interviewRequest.position} is approved, and the company will schedule the interview.`,
                    `interview-mode-approved:${interviewRequest.id}`]);
            }
            else {
                await client.query(`UPDATE interview_requests
                  SET mode_change_status = 'declined'
                  WHERE id = $1`, [interviewRequest.id]);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_mode_response', 'Candidate declined interview type change',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [interviewRequest.owner_user_id,
                    `The candidate declined the change to ${interviewRequest.proposed_mode === 'live' ? 'Live' : 'Local'} for ${interviewRequest.position}. The request is awaiting your decision; you can approve the original ${interviewRequest.preferred_mode === 'live' ? 'Live' : 'Local'} type or reject it.`,
                    `interview-mode-response:${interviewRequest.id}:decline`]);
            }
            await client.query('COMMIT');
            return {
                status: approved ? 'approved' : 'requested',
                modeChangeStatus: approved ? 'accepted' : 'declined',
                message: approved
                    ? 'Interview type approved. Your interview request is now approved.'
                    : 'Interview type change declined. The company will decide whether to approve or reject your request.',
            };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.patch('/company/requests/:id/decision', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        const parsed = z.object({ decision: z.enum(['approve', 'reject', 'restrict']) }).safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: parsed.success ? 'Invalid interview request ID.' : 'Choose approve, reject, or restrict.' });
        const companyId = await ownedCompanyId(request.user.sub);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT id, candidate_id, position, status, mode_change_status
              FROM interview_requests WHERE id = $1 AND company_id = $2 FOR UPDATE`,
            [params.data.id, companyId]);
            const interviewRequest = rows[0];
            if (!interviewRequest) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview request not found.' });
            }
            if (interviewRequest.status !== 'requested') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Only a request awaiting review can be approved, rejected, or restricted.' });
            }
            if (interviewRequest.mode_change_status === 'pending') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Wait for the candidate to respond to the interview type change.' });
            }
            const status = parsed.data.decision === 'approve' ? 'approved'
                : parsed.data.decision === 'reject' ? 'rejected' : 'restricted';
            if (parsed.data.decision === 'restrict') {
                await client.query(`INSERT INTO company_user_restrictions (company_id, user_id, restricted_by)
                  VALUES ($1, $2, $3) ON CONFLICT (company_id, user_id) DO NOTHING`,
                [companyId, interviewRequest.candidate_id, request.user.sub]);
            }
            await client.query('UPDATE interview_requests SET status = $2 WHERE id = $1', [interviewRequest.id, status]);
            const title = parsed.data.decision === 'approve' ? 'Interview request approved'
                : parsed.data.decision === 'reject' ? 'Interview request rejected' : 'Company interview restriction';
            const message = parsed.data.decision === 'approve'
                ? `Your request for ${interviewRequest.position} was approved. The company will schedule the written interview.`
                : parsed.data.decision === 'reject'
                    ? `Your request for ${interviewRequest.position} was rejected. You can submit another interview request.`
                    : `Your request for ${interviewRequest.position} was restricted. You cannot request another interview with this company.`;
            const type = parsed.data.decision === 'approve' ? 'interview_approved'
                : parsed.data.decision === 'reject' ? 'interview_rejected' : 'interview_restricted';
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, $2, $3, $4, $5)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [interviewRequest.candidate_id, type, title, message, `interview-decision:${interviewRequest.id}:${parsed.data.decision}`]);
            await client.query('COMMIT');
            const decisionLabel = parsed.data.decision === 'approve' ? 'approved'
                : parsed.data.decision === 'reject' ? 'rejected' : 'restricted';
            return { status, message: `Interview request ${decisionLabel}.` };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.delete('/requests/:id', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview request ID.' });
        const companyId = await ownedCompanyId(request.user.sub);
        const result = await pool.query(`DELETE FROM interview_requests
          WHERE id = $1 AND status = 'requested'
            AND company_id = $3`,
        [params.data.id, request.user.sub, companyId]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'Only a pending company request can be deleted by its administrator.' });
        return { message: 'Interview request deleted.' };
    });

    app.patch('/requests/:id/schedule', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        const parsed = scheduleInput.safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: parsed.success ? 'Provide a valid request ID.' : parsed.error.issues[0]?.message ?? 'Provide one valid interview phase.' });
        const companyId = await ownedCompanyId(request.user.sub);
        const phase = { ...parsed.data.phase, title: phaseTitles[parsed.data.phase.phaseType] };
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const requestRow = await client.query(`SELECT id, candidate_id, status, company, position FROM interview_requests
              WHERE id = $1 AND company_id = $2 FOR UPDATE`, [params.data.id, companyId]);
            if (!requestRow.rows[0]) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview request not found.' });
            }
            const existing = await client.query(`SELECT phase_type, passed FROM interview_phases
              WHERE request_id = $1
              ORDER BY CASE phase_type WHEN 'online' THEN 1 WHEN 'oral' THEN 2 ELSE 3 END`,
            [params.data.id]);
            const phaseOrder = ['online', 'oral', 'technical'];
            const expectedPhase = phaseOrder[existing.rowCount];
            if (!expectedPhase || phase.phaseType !== expectedPhase) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: expectedPhase
                    ? `Schedule the ${expectedPhase} interview next.`
                    : 'All interview stages have already been scheduled.' });
            }
            if (existing.rowCount && existing.rows[existing.rowCount - 1].passed !== true) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'The candidate must pass the previous stage before another interview can be scheduled.' });
            }
            if (!existing.rowCount && requestRow.rows[0].status !== 'approved') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Approve this request before scheduling its written interview.' });
            }
            const questionIds = phase.questionIds;
            const availableQuestions = await client.query(`SELECT q.id FROM questions q
              JOIN question_libraries l ON l.id = q.library_id
              WHERE q.id = ANY($1::uuid[]) AND l.company_id = $2`, [questionIds, companyId]);
            if (availableQuestions.rowCount !== questionIds.length) {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'One or more selected questions are unavailable to this company.' });
            }
            let notes = phase.notes;
            if (phase.taskId) {
                const task = await client.query(`SELECT title, description FROM technical_tasks
                  WHERE id = $1 AND company_id = $2`,
                [phase.taskId, companyId]);
                if (!task.rows[0]) {
                    await client.query('ROLLBACK');
                    return reply.code(400).send({ message: 'The selected Tech Interview task is unavailable to this company.' });
                }
                notes = `Task: ${task.rows[0].title}\n\n${task.rows[0].description}${notes ? `\n\nAdditional instructions:\n${notes}` : ''}`;
            }
            await client.query(`UPDATE interview_requests SET status = 'scheduled'
              WHERE id = $1 AND company_id = $2`, [params.data.id, companyId]);
            const insertedPhase = await client.query(`INSERT INTO interview_phases
              (request_id, phase_type, title, mode, starts_at, duration_minutes, location, notes)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
            [params.data.id, phase.phaseType, phase.title, phase.mode, phase.startsAt,
                phase.durationMinutes, phase.location, notes]);
            for (const [position, questionId] of phase.questionIds.entries()) {
                await client.query('INSERT INTO phase_questions (phase_id, question_id, position) VALUES ($1, $2, $3)',
                    [insertedPhase.rows[0].id, questionId, position]);
            }
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_approved', $2, $3, $4)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [requestRow.rows[0].candidate_id, `${phase.title} scheduled`,
                `${phase.title} for ${requestRow.rows[0].position} at ${requestRow.rows[0].company} is scheduled as ${phase.mode === 'online' ? 'Live' : 'Local'}.`,
                `interview-stage-scheduled:${insertedPhase.rows[0].id}`]);
            await client.query('COMMIT');
            return { message: `The ${phase.phaseType} interview is scheduled.` };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.post('/phases/:phaseId/attend', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview stage.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT p.id, p.phase_type, p.status, p.starts_at,
                r.id AS request_id, r.candidate_id, r.position
              FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
              WHERE p.id = $1 AND r.candidate_id = $2
                AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.owner_user_id = $2)
              FOR UPDATE OF p, r`,
            [params.data.phaseId, request.user.sub]);
            const phase = rows[0];
            if (!phase) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'This interview stage was not found.' });
            }
            if (phase.phase_type === 'online') {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'Start attendance by opening the written interview.' });
            }
            if (phase.status === 'in_progress') {
                await client.query('COMMIT');
                return { status: 'in_progress' };
            }
            if (phase.status !== 'scheduled') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'This interview is no longer available to attend.' });
            }
            const startsAt = new Date(phase.starts_at).getTime();
            if (Date.now() < startsAt) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Attendance opens at the scheduled interview time.' });
            }
            if (Date.now() >= startsAt + 5 * 60_000) {
                await client.query(`UPDATE interview_phases SET status = 'dismissed' WHERE id = $1`, [phase.id]);
                await client.query(`UPDATE interview_requests SET status = 'completed' WHERE id = $1`, [phase.request_id]);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_dismissed', 'Interview dismissed',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [phase.candidate_id, `You did not attend the ${phase.phase_type} interview for ${phase.position} within five minutes of its scheduled time.`,
                    `interview-dismissed:${phase.id}`]);
                await client.query('COMMIT');
                return reply.code(410).send({ message: 'This interview was dismissed because attendance was not recorded within five minutes.' });
            }
            await client.query(`UPDATE interview_phases SET status = 'in_progress'
              WHERE id = $1 AND status = 'scheduled'`, [phase.id]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_start', 'Interview started',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [phase.candidate_id, `Your ${phaseTitles[phase.phase_type]} for ${phase.position} has started.`,
                `candidate-start:${phase.id}`]);
            await client.query('COMMIT');
            return { status: 'in_progress' };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.post('/phases/:phaseId/technical-submission', {
        preHandler: authenticate,
        bodyLimit: maximumSubmissionBytes + 1024 * 1024,
    }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid technical interview phase.' });
        const fields = {};
        let archive;
        try {
            for await (const part of request.parts({ limits: { files: 1, fileSize: maximumSubmissionBytes } })) {
                if (part.type === 'file') {
                    if (part.fieldname !== 'archive' || archive)
                        return reply.code(400).send({ message: 'Upload at most one ZIP archive.' });
                    if (!zipTypes.has(part.mimetype) || !part.filename.toLowerCase().endsWith('.zip'))
                        return reply.code(400).send({ message: 'Upload a .zip archive.' });
                    const bytes = await part.toBuffer();
                    if (!isZipArchive(bytes))
                        return reply.code(400).send({ message: 'The uploaded file is not a valid ZIP archive.' });
                    archive = {
                        filename: safeDownloadFilename(part.filename),
                        contentType: part.mimetype,
                        bytes,
                    };
                }
                else {
                    fields[part.fieldname] = part.value;
                }
            }
        }
        catch (error) {
            if (error?.code === 'FST_REQ_FILE_TOO_LARGE')
                return reply.code(413).send({ message: 'The ZIP archive must be 10 MB or smaller.' });
            if (error?.code === 'FST_FILES_LIMIT')
                return reply.code(413).send({ message: 'Upload at most one ZIP archive.' });
            throw error;
        }
        const parsed = z.object({ sourceCode: z.string().trim().min(1).max(100000) }).safeParse(fields);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Write code before submitting.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT p.id, p.phase_type, p.status, p.starts_at,
                p.duration_minutes, r.candidate_id, r.position,
                c.owner_user_id AS company_admin_id
              FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
              JOIN companies c ON c.id = r.company_id
              WHERE p.id = $1 AND r.candidate_id = $2
                AND NOT EXISTS (SELECT 1 FROM companies owned WHERE owned.owner_user_id = $2)
              FOR UPDATE OF p`,
            [params.data.phaseId, request.user.sub]);
            const phase = rows[0];
            if (!phase) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'This technical interview was not found.' });
            }
            if (phase.phase_type !== 'technical' || phase.status !== 'in_progress') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Attend the active Tech interview before submitting your work.' });
            }
            const deadline = new Date(phase.starts_at).getTime() + phase.duration_minutes * 60_000;
            if (Date.now() > deadline + 30_000) {
                await client.query('ROLLBACK');
                return reply.code(410).send({ message: 'The scheduled Tech interview time has ended.' });
            }
            const { rows: submissionRows } = await client.query(`INSERT INTO technical_submissions
                (phase_id, candidate_id, source_code, archive_filename, archive_content_type,
                 archive_size_bytes, archive_data, submitted_at)
              VALUES ($1, $2, $3, $4, $5, $6, $7, now())
              ON CONFLICT (phase_id) DO UPDATE SET
                source_code = EXCLUDED.source_code,
                archive_filename = EXCLUDED.archive_filename,
                archive_content_type = EXCLUDED.archive_content_type,
                archive_size_bytes = EXCLUDED.archive_size_bytes,
                archive_data = EXCLUDED.archive_data,
                submitted_at = EXCLUDED.submitted_at
              RETURNING submitted_at`,
            [phase.id, request.user.sub, parsed.data.sourceCode,
                archive?.filename ?? null, archive?.contentType ?? null, archive?.bytes.length ?? null, archive?.bytes ?? null]);
            const submittedAt = new Date(submissionRows[0].submitted_at).getTime();
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'technical_submission', 'Tech interview submission received',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [phase.company_admin_id,
                `A candidate submitted code${archive ? ' and a ZIP archive' : ''} for the Tech interview for ${phase.position}.`,
                `admin-tech-submission:${phase.id}:${submittedAt}`]);
            await client.query('COMMIT');
            return { submittedAt: submissionRows[0].submitted_at };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.get('/company/phases/:phaseId/technical-submission', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid technical interview phase.' });
        const { rows } = await pool.query(`SELECT ts.source_code, ts.archive_filename, ts.submitted_at,
            u.name AS candidate_name
          FROM technical_submissions ts
          JOIN interview_phases p ON p.id = ts.phase_id
          JOIN interview_requests r ON r.id = p.request_id
          JOIN companies c ON c.id = r.company_id
          JOIN users u ON u.id = ts.candidate_id
          WHERE ts.phase_id = $1 AND c.owner_user_id = $2`,
        [params.data.phaseId, request.user.sub]);
        if (!rows[0])
            return reply.code(404).send({ message: 'No Tech interview submission is available yet.' });
        return rows[0];
    });

    app.get('/phases/:phaseId/technical-submission', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid technical interview phase.' });
        const { rows } = await pool.query(`SELECT ts.source_code, ts.archive_filename, ts.submitted_at
          FROM technical_submissions ts
          JOIN interview_phases p ON p.id = ts.phase_id
          JOIN interview_requests r ON r.id = p.request_id
          WHERE ts.phase_id = $1 AND r.candidate_id = $2
            AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.owner_user_id = $2)`,
        [params.data.phaseId, request.user.sub]);
        if (!rows[0])
            return reply.code(404).send({ message: 'No Tech interview submission is available yet.' });
        return rows[0];
    });

    app.get('/company/phases/:phaseId/technical-submission/archive', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid technical interview phase.' });
        const { rows } = await pool.query(`SELECT ts.archive_filename, ts.archive_content_type, ts.archive_data
          FROM technical_submissions ts
          JOIN interview_phases p ON p.id = ts.phase_id
          JOIN interview_requests r ON r.id = p.request_id
          JOIN companies c ON c.id = r.company_id
          WHERE ts.phase_id = $1 AND c.owner_user_id = $2`,
        [params.data.phaseId, request.user.sub]);
        if (!rows[0]?.archive_data)
            return reply.code(404).send({ message: 'No ZIP archive was attached to this submission.' });
        return reply.type(rows[0].archive_content_type)
            .header('Content-Disposition', `attachment; filename="${safeDownloadFilename(rows[0].archive_filename)}"`)
            .header('X-Content-Type-Options', 'nosniff')
            .send(rows[0].archive_data);
    });

    app.patch('/company/phases/:phaseId/complete', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        const parsed = z.object({ passed: z.boolean() }).safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Provide a valid phase and pass/fail result.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT p.id, p.phase_type, p.status, p.passed,
                r.id AS request_id, r.candidate_id, r.position, u.name AS candidate_name
              FROM interview_phases p
              JOIN interview_requests r ON r.id = p.request_id
              JOIN companies c ON c.id = r.company_id
              JOIN users u ON u.id = r.candidate_id
              WHERE p.id = $1 AND c.owner_user_id = $2
              FOR UPDATE OF p, r`,
            [params.data.phaseId, request.user.sub]);
            const phase = rows[0];
            if (!phase) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview stage not found.' });
            }
            if (!['oral', 'technical'].includes(phase.phase_type)) {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'Only Oral and Tech interviews use a pass/fail result.' });
            }
            if (phase.status !== 'in_progress' || phase.passed !== null) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Complete an attended interview that has not already been reviewed.' });
            }
            if (phase.phase_type === 'technical') {
                const submission = await client.query('SELECT 1 FROM technical_submissions WHERE phase_id = $1', [phase.id]);
                if (!submission.rowCount) {
                    await client.query('ROLLBACK');
                    return reply.code(409).send({ message: 'Review the candidate’s submitted work before deciding the Tech interview result.' });
                }
            }
            await client.query(`UPDATE interview_phases SET status = 'completed', passed = $2 WHERE id = $1`,
                [phase.id, parsed.data.passed]);
            if (!parsed.data.passed || phase.phase_type === 'technical')
                await client.query(`UPDATE interview_requests SET status = 'completed' WHERE id = $1`, [phase.request_id]);
            const resultText = parsed.data.passed ? 'passed' : 'failed';
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_result', 'Interview result available',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [phase.candidate_id,
                `You ${resultText} the ${phaseTitles[phase.phase_type]} for ${phase.position}.`,
                `interview-result:${phase.id}`]);
            if (parsed.data.passed && phase.phase_type === 'oral') {
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_next_stage', 'Schedule the next interview',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [request.user.sub,
                    `${phase.candidate_name} passed the Oral interview and is ready for the Tech interview.`,
                    `admin-next-stage:${phase.id}`]);
            }
            await client.query('COMMIT');
            return { status: 'completed', passed: parsed.data.passed };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.patch('/company/phases/:phaseId/result', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ phaseId: z.string().uuid() }).safeParse(request.params);
        const resultInput = z.object({
            score: z.number().int().min(0).max(1000),
            totalPoints: z.number().int().min(1).max(1000),
        });
        const parsed = resultInput.safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Provide a valid phase score and total.' });
        if (parsed.data.score > parsed.data.totalPoints)
            return reply.code(400).send({ message: 'The score cannot exceed the total possible points.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT p.id, p.phase_type, p.status, p.starts_at, p.duration_minutes, p.passed,
                r.id AS request_id, r.candidate_id, r.position, u.name AS candidate_name,
                c.owner_user_id AS company_admin_id
              FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
              JOIN companies c ON c.id = r.company_id
              JOIN users u ON u.id = r.candidate_id
              WHERE p.id = $1 AND c.owner_user_id = $2
              FOR UPDATE OF p, r`,
            [params.data.phaseId, request.user.sub]);
            const phase = rows[0];
            if (!phase) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Interview stage not found.' });
            }
            if (phase.phase_type === 'online') {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'Online written assessments are scored from submitted answers.' });
            }
            if (phase.status !== 'in_progress') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'The candidate must attend this interview before it can be scored.' });
            }
            if (phase.passed !== null) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'This interview already has a recorded score.' });
            }
            const endsAt = new Date(phase.starts_at).getTime() + phase.duration_minutes * 60_000;
            if (Date.now() < endsAt) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'Record the result after the scheduled interview has ended.' });
            }
            const passed = parsed.data.score * 100 >= parsed.data.totalPoints * 60;
            await client.query(`UPDATE interview_phases
              SET status = 'completed', score = $2, total_points = $3, passed = $4
              WHERE id = $1`,
            [phase.id, parsed.data.score, parsed.data.totalPoints, passed]);
            if (!passed || phase.phase_type === 'technical')
                await client.query(`UPDATE interview_requests SET status = 'completed' WHERE id = $1`, [phase.request_id]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_score', 'Interview score available',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [phase.candidate_id,
                `Your ${phase.phase_type} interview for ${phase.position} scored ${parsed.data.score} / ${parsed.data.totalPoints}.`,
                `interview-score:${phase.id}`]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_score', 'Interview score recorded',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [phase.company_admin_id,
                `${phase.candidate_name} scored ${parsed.data.score} / ${parsed.data.totalPoints} in the ${phaseTitles[phase.phase_type]} for ${phase.position}.`,
                `admin-interview-score:${phase.id}`]);
            if (passed && phase.phase_type !== 'technical') {
                const nextStage = phase.phase_type === 'online' ? 'Oral interview' : 'Tech interview';
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_next_stage', 'Schedule the next interview',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [phase.company_admin_id, `${phase.candidate_name} passed the ${phaseTitles[phase.phase_type]} and is ready for the ${nextStage}.`,
                    `admin-next-stage:${phase.id}`]);
            }
            await client.query('COMMIT');
            return { score: parsed.data.score, totalPoints: parsed.data.totalPoints, passed };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.post('/company/requests/:id/offer', {
        preHandler: requireCompanyOwner,
        bodyLimit: maximumSubmissionBytes + 1024 * 1024,
    }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview request ID.' });
        const fields = {};
        let document;
        try {
            for await (const part of request.parts({ limits: { files: 1, fileSize: maximumSubmissionBytes } })) {
                if (part.type === 'file') {
                    if (part.fieldname !== 'document' || document)
                        return reply.code(400).send({ message: 'Upload at most one offer document.' });
                    if (!offerDocumentTypes.has(part.mimetype))
                        return reply.code(400).send({ message: 'Upload a PDF or DOCX offer document.' });
                    const bytes = await part.toBuffer();
                    if (!isValidOfferDocument(part.mimetype, bytes))
                        return reply.code(400).send({ message: 'The uploaded offer document is not a valid PDF or DOCX file.' });
                    document = {
                        filename: safeDownloadFilename(part.filename),
                        contentType: part.mimetype,
                        bytes,
                    };
                }
                else {
                    fields[part.fieldname] = part.value;
                }
            }
        }
        catch (error) {
            if (error?.code === 'FST_REQ_FILE_TOO_LARGE')
                return reply.code(413).send({ message: 'The offer document must be 10 MB or smaller.' });
            if (error?.code === 'FST_FILES_LIMIT')
                return reply.code(413).send({ message: 'Upload at most one offer document.' });
            throw error;
        }
        const parsed = z.object({
            joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).default(''),
            salary: z.string().trim().min(1).max(100),
            joiningMode: z.enum(['local', 'live', 'later']),
            address: z.string().trim().max(500).default(''),
        }).superRefine((offer, context) => {
            if (offer.joiningMode === 'local' && !offer.address)
                context.addIssue({ code: 'custom', path: ['address'], message: 'Enter the local joining address.' });
            if (offer.joiningMode === 'later' && !document)
                context.addIssue({ code: 'custom', path: ['document'], message: 'Attach a PDF or DOCX for joining later.' });
            if (offer.joiningMode !== 'later' && !offer.joiningDate)
                context.addIssue({ code: 'custom', path: ['joiningDate'], message: 'Choose a joining date.' });
            if (offer.joiningDate) {
                const date = new Date(`${offer.joiningDate}T00:00:00.000Z`);
                if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== offer.joiningDate)
                    context.addIssue({ code: 'custom', path: ['joiningDate'], message: 'Enter a valid joining date.' });
                else if (offer.joiningDate < new Date().toISOString().slice(0, 10))
                    context.addIssue({ code: 'custom', path: ['joiningDate'], message: 'Choose a joining date that is today or later.' });
            }
        }).safeParse(fields);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Enter valid offer details.' });

        const companyId = await ownedCompanyId(request.user.sub);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT r.id AS request_id, r.candidate_id, r.position,
                p.id AS phase_id
              FROM interview_requests r
              JOIN companies c ON c.id = r.company_id
              JOIN interview_phases p ON p.request_id = r.id AND p.phase_type = 'technical'
              WHERE r.id = $1 AND r.company_id = $2 AND c.owner_user_id = $3
                AND p.status = 'completed' AND p.passed = true
              FOR UPDATE OF r, p`,
            [params.data.id, companyId, request.user.sub]);
            const eligible = rows[0];
            if (!eligible) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'A hiring offer is available only after the candidate passes the Tech interview.' });
            }
            const offerDate = parsed.data.joiningDate || null;
            const { rows: offerRows } = await client.query(`INSERT INTO hiring_offers
                (request_id, phase_id, company_id, candidate_id, joining_date, salary,
                 joining_mode, address, document_filename, document_content_type,
                 document_size_bytes, document_data)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
              ON CONFLICT (request_id) DO NOTHING
              RETURNING id`,
            [eligible.request_id, eligible.phase_id, companyId, eligible.candidate_id, offerDate,
                parsed.data.salary, parsed.data.joiningMode, parsed.data.address,
                document?.filename ?? null, document?.contentType ?? null,
                document?.bytes.length ?? null, document?.bytes ?? null]);
            if (!offerRows[0]) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'An offer has already been sent for this interview request.' });
            }
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'hiring_offer', 'You received a job offer',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [eligible.candidate_id,
                `A job offer for ${eligible.position} is ready. Review the joining details and respond in My interviews.`,
                `hiring-offer:${offerRows[0].id}`]);
            await client.query('COMMIT');
            return reply.code(201).send({ message: 'Job offer sent to the candidate.' });
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.get('/requests/:id/offer-document', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview request ID.' });
        const { rows } = await pool.query(`SELECT o.document_filename, o.document_content_type, o.document_data
          FROM hiring_offers o
          WHERE o.request_id = $1 AND o.candidate_id = $2
            AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.owner_user_id = $2)`,
        [params.data.id, request.user.sub]);
        if (!rows[0]?.document_data)
            return reply.code(404).send({ message: 'Offer document not found.' });
        return reply.type(rows[0].document_content_type)
            .header('Content-Disposition', `attachment; filename="${safeDownloadFilename(rows[0].document_filename)}"`)
            .header('X-Content-Type-Options', 'nosniff')
            .send(rows[0].document_data);
    });

    app.patch('/requests/:id/offer-response', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        const parsed = z.object({ response: z.enum(['accepted', 'rejected']) }).safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Provide a valid offer response.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT o.id, o.response, o.company_id, r.position, c.owner_user_id
              FROM hiring_offers o
              JOIN interview_requests r ON r.id = o.request_id
              JOIN companies c ON c.id = o.company_id
              WHERE o.request_id = $1 AND o.candidate_id = $2
                AND NOT EXISTS (SELECT 1 FROM companies owned WHERE owned.owner_user_id = $2)
              FOR UPDATE OF o`,
            [params.data.id, request.user.sub]);
            const offer = rows[0];
            if (!offer) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Job offer not found.' });
            }
            if (offer.response !== 'pending') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'You have already responded to this job offer.' });
            }
            await client.query(`UPDATE hiring_offers SET response = $2, responded_at = now() WHERE id = $1`,
                [offer.id, parsed.data.response]);
            const accepted = parsed.data.response === 'accepted';
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'offer_response', $2, $3, $4)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [offer.owner_user_id, accepted ? 'Candidate accepted the job offer' : 'Candidate declined the job offer',
                `${request.user.name ?? 'The candidate'} ${accepted ? 'accepted' : 'declined'} the offer for ${offer.position}.`,
                `offer-response:${offer.id}`]);
            await client.query('COMMIT');
            return { response: parsed.data.response, message: `Job offer ${accepted ? 'accepted' : 'declined'}.` };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });
}
