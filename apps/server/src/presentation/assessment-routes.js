import { z } from 'zod';
import { pool } from '../repository/db.js';
import { authenticate, requireCompanyOwner } from './auth-routes.js';
const phaseParams = z.object({ phaseId: z.string().uuid() });
const submissionInput = z.object({
    answers: z.array(z.object({
        questionId: z.string().uuid(),
        answer: z.string().max(10000).default(''),
    })).max(100),
});
const reviewInput = z.object({
    answers: z.array(z.object({
        questionId: z.string().uuid(),
        pointsAwarded: z.number().int().min(0).max(100),
    })).max(100),
});
async function loadQuestions(phaseId) {
    const { rows } = await pool.query(`SELECT q.id, q.question_type, q.prompt, q.options, q.points, q.timer_seconds
     FROM phase_questions pq JOIN questions q ON q.id = pq.question_id
     WHERE pq.phase_id = $1 ORDER BY pq.position`, [phaseId]);
    return rows;
}
export async function registerAssessmentRoutes(app) {
    app.post('/phases/:phaseId/assessment/start', { preHandler: authenticate }, async (request, reply) => {
        const params = phaseParams.safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview phase.' });
        const { rows: phaseRows } = await pool.query(`SELECT p.id, p.phase_type, p.status, p.starts_at, p.duration_minutes,
            p.passed, r.id AS request_id, r.candidate_id, r.position
       FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
       WHERE p.id = $1 AND r.candidate_id = $2
         AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.owner_user_id = $2)`,
        [params.data.phaseId, request.user.sub]);
        const phase = phaseRows[0];
        if (!phase)
            return reply.code(404).send({ message: 'This scheduled interview phase was not found.' });
        if (phase.phase_type !== 'online')
            return reply.code(400).send({ message: 'Only online interview phases have an assessment.' });
        if (!['scheduled', 'in_progress'].includes(phase.status))
            return reply.code(409).send({ message: 'This written interview is no longer available.' });
        const questions = await loadQuestions(phase.id);
        if (!questions.length)
            return reply.code(409).send({ message: 'The administrator has not added questions to this assessment yet.' });
        const { rows: attemptRows } = await pool.query(`SELECT id, status, score, total_points, started_at, submitted_at
       FROM assessment_attempts WHERE phase_id = $1 AND candidate_id = $2`, [phase.id, request.user.sub]);
        const previousAttempt = attemptRows[0];
        if (previousAttempt && previousAttempt.status !== 'in_progress') {
            return {
                status: previousAttempt.status,
                score: previousAttempt.score,
                totalPoints: previousAttempt.total_points,
                passed: phase.passed,
                needsReview: previousAttempt.status === 'awaiting_review',
                submittedAt: previousAttempt.submitted_at ?? undefined,
            };
        }
        const now = Date.now();
        const opensAt = new Date(phase.starts_at).getTime();
        const deadlineAt = opensAt + phase.duration_minutes * 60_000;
        if (phase.status === 'dismissed' || (!previousAttempt && now >= opensAt + 5 * 60_000)) {
            await pool.query(`UPDATE interview_phases SET status = 'dismissed'
              WHERE id = $1 AND status = 'scheduled'`, [phase.id]);
            await pool.query(`UPDATE interview_requests SET status = 'completed' WHERE id = $1`, [phase.request_id]);
            await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_dismissed', 'Interview dismissed',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [request.user.sub, `You did not attend the Written interview for ${phase.position} within five minutes of its scheduled time.`,
                `interview-dismissed:${phase.id}`]);
            return reply.code(410).send({ message: 'This interview was dismissed because attendance was not recorded within five minutes.' });
        }
        if (!previousAttempt && now < opensAt) {
            return reply.code(409).send({ message: `This assessment opens ${new Date(opensAt).toLocaleString()}.` });
        }
        if (now > deadlineAt + 30_000) {
            return reply.code(410).send({ message: 'The scheduled assessment time has ended.' });
        }
        const attempt = previousAttempt ?? (await pool.query(`INSERT INTO assessment_attempts (phase_id, candidate_id)
       VALUES ($1, $2) ON CONFLICT (phase_id, candidate_id) DO NOTHING
       RETURNING id, started_at`, [phase.id, request.user.sub])).rows[0];
        if (!attempt) {
            return reply.code(409).send({ message: 'An assessment attempt already exists. Refresh and try again.' });
        }
        await pool.query(`UPDATE interview_phases SET status = 'in_progress'
          WHERE id = $1 AND status = 'scheduled'`, [phase.id]);
        await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
          VALUES ($1, 'interview_start', 'Interview started',
            $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
        [request.user.sub, `Your Written interview for ${phase.position} has started.`,
            `candidate-start:${phase.id}`]);
        return {
            status: 'in_progress',
            attemptId: attempt.id,
            startedAt: attempt.started_at,
            deadlineAt: new Date(deadlineAt).toISOString(),
            questions,
        };
    });
    app.post('/phases/:phaseId/assessment/submit', { preHandler: authenticate }, async (request, reply) => {
        const params = phaseParams.safeParse(request.params);
        const parsed = submissionInput.safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Invalid assessment submission.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows: attemptRows } = await client.query(`SELECT a.id, a.status, a.started_at, p.id AS phase_id,
                p.phase_type, p.duration_minutes, p.starts_at, r.position, r.candidate_id,
                u.name AS candidate_name, c.owner_user_id AS company_admin_id
         FROM assessment_attempts a
         JOIN interview_phases p ON p.id = a.phase_id
         JOIN interview_requests r ON r.id = p.request_id
         JOIN companies c ON c.id = r.company_id
         JOIN users u ON u.id = r.candidate_id
         WHERE a.phase_id = $1 AND a.candidate_id = $2 AND r.candidate_id = $2
           AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.owner_user_id = $2)
         FOR UPDATE OF a`, [params.data.phaseId, request.user.sub]);
            const attempt = attemptRows[0];
            if (!attempt) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Start this assessment before submitting answers.' });
            }
            if (attempt.status !== 'in_progress') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'This assessment has already been submitted.' });
            }
            const serverDeadline = new Date(attempt.starts_at).getTime() + attempt.duration_minutes * 60_000;
            if (Date.now() > serverDeadline + 30_000) {
                await client.query('ROLLBACK');
                return reply.code(410).send({ message: 'The scheduled assessment time has ended.' });
            }
            const { rows: questions } = await client.query(`SELECT q.id, q.question_type, q.expected_answer, q.points, q.prompt, q.options, q.timer_seconds
         FROM phase_questions pq JOIN questions q ON q.id = pq.question_id
         WHERE pq.phase_id = $1 ORDER BY pq.position`, [params.data.phaseId]);
            const submittedIds = parsed.data.answers.map((answer) => answer.questionId);
            const expectedIds = questions.map((question) => question.id);
            if (submittedIds.length !== expectedIds.length || new Set(submittedIds).size !== submittedIds.length ||
                expectedIds.some((id) => !submittedIds.includes(id))) {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'Submit one answer for every assessment question.' });
            }
            let score = 0;
            let totalPoints = 0;
            let needsReview = false;
            for (const question of questions) {
                const answer = parsed.data.answers.find((item) => item.questionId === question.id).answer.trim();
                const autoGradable = question.question_type === 'mcq';
                const correct = autoGradable &&
                    answer.normalize('NFKC').toLocaleLowerCase() === question.expected_answer.trim().normalize('NFKC').toLocaleLowerCase();
                const awardedPoints = correct ? question.points : 0;
                score += awardedPoints;
                totalPoints += question.points;
                if (!autoGradable)
                    needsReview = true;
                await client.query(`INSERT INTO assessment_answers
           (attempt_id, question_id, answer_text, is_correct, awarded_points, reviewed)
           VALUES ($1, $2, $3, $4, $5, $6)`, [attempt.id, question.id, answer, autoGradable ? correct : null, awardedPoints, autoGradable]);
            }
            const status = needsReview ? 'awaiting_review' : 'graded';
            await client.query(`UPDATE assessment_attempts
         SET status = $2, score = $3, total_points = $4, submitted_at = now()
         WHERE id = $1`, [attempt.id, status, score, totalPoints]);
            if (status === 'graded') {
                const passed = score * 100 >= totalPoints * 60;
                await client.query(`UPDATE interview_phases
                  SET status = 'completed', score = $2, total_points = $3, passed = $4
                  WHERE id = $1`, [attempt.phase_id, score, totalPoints, passed]);
                if (!passed)
                    await client.query('UPDATE interview_requests SET status = $2 WHERE id = (SELECT request_id FROM interview_phases WHERE id = $1)',
                        [attempt.phase_id, 'completed']);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_score', 'Interview score available',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [request.user.sub, `Your Written interview for ${attempt.position} scored ${score} / ${totalPoints}.`,
                    `interview-score:${attempt.phase_id}`]);
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_score', 'Interview score recorded',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [attempt.company_admin_id, `${attempt.candidate_name} scored ${score} / ${totalPoints} in the Written interview for ${attempt.position}.`,
                    `admin-interview-score:${attempt.phase_id}`]);
                if (passed) {
                    await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                      VALUES ($1, 'interview_next_stage', 'Schedule the next interview',
                        $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                    [attempt.company_admin_id, `${attempt.candidate_name} passed the Written interview and is ready for the Oral interview.`,
                        `admin-next-stage:${attempt.phase_id}`]);
                }
            }
            await client.query('COMMIT');
            return { status, score, totalPoints, needsReview, passed: status === 'graded' ? score * 100 >= totalPoints * 60 : null };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });
    app.get('/phases/:phaseId/assessment/results', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = phaseParams.safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid interview phase.' });
        const { rows: attemptRows } = await pool.query(`SELECT a.id, a.status, a.score, a.total_points, a.started_at, a.submitted_at,
              u.name AS candidate_name, u.email AS candidate_email
       FROM assessment_attempts a
       JOIN interview_phases p ON p.id = a.phase_id
       JOIN interview_requests r ON r.id = p.request_id
       JOIN companies c ON c.id = r.company_id
       JOIN users u ON u.id = a.candidate_id
       WHERE a.phase_id = $1 AND c.owner_user_id = $2`, [params.data.phaseId, request.user.sub]);
        const attempt = attemptRows[0];
        if (!attempt)
            return reply.code(404).send({ message: 'No assessment attempt has been submitted for this phase.' });
        const { rows: answers } = await pool.query(`SELECT q.id AS question_id, q.prompt, q.question_type, q.expected_answer,
              q.points AS max_points, aa.answer_text, aa.is_correct,
              aa.awarded_points, aa.reviewed
       FROM assessment_answers aa JOIN questions q ON q.id = aa.question_id
       WHERE aa.attempt_id = $1 ORDER BY q.created_at`, [attempt.id]);
        return { attempt, answers };
    });
    app.patch('/phases/:phaseId/assessment/review', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = phaseParams.safeParse(request.params);
        const parsed = reviewInput.safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: 'Invalid assessment review.' });
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows: attemptRows } = await client.query(`SELECT a.id, a.status, r.candidate_id, r.position,
                p.id AS phase_id, u.name AS candidate_name
         FROM assessment_attempts a
         JOIN interview_phases p ON p.id = a.phase_id
         JOIN interview_requests r ON r.id = p.request_id
         JOIN companies c ON c.id = r.company_id
         JOIN users u ON u.id = r.candidate_id
         WHERE a.phase_id = $1 AND c.owner_user_id = $2 FOR UPDATE OF a`,
        [params.data.phaseId, request.user.sub]);
            const attempt = attemptRows[0];
            if (!attempt) {
                await client.query('ROLLBACK');
                return reply.code(404).send({ message: 'Assessment attempt not found.' });
            }
            if (attempt.status !== 'awaiting_review') {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'This assessment does not need manual review.' });
            }
            const { rows: pendingAnswers } = await client.query(`SELECT aa.question_id, q.points AS max_points
         FROM assessment_answers aa JOIN questions q ON q.id = aa.question_id
         WHERE aa.attempt_id = $1 AND q.question_type <> 'mcq' AND aa.reviewed = false`, [attempt.id]);
            const submittedIds = parsed.data.answers.map((answer) => answer.questionId);
            if (submittedIds.length !== pendingAnswers.length ||
                new Set(submittedIds).size !== submittedIds.length ||
                pendingAnswers.some((item) => !submittedIds.includes(item.question_id))) {
                await client.query('ROLLBACK');
                return reply.code(400).send({ message: 'Score every written and code answer exactly once.' });
            }
            for (const review of parsed.data.answers) {
                const pending = pendingAnswers.find((answer) => answer.question_id === review.questionId);
                if (review.pointsAwarded > pending.max_points) {
                    await client.query('ROLLBACK');
                    return reply.code(400).send({ message: 'Awarded points cannot exceed a question’s maximum.' });
                }
                await client.query(`UPDATE assessment_answers
           SET awarded_points = $3, reviewed = true
           WHERE attempt_id = $1 AND question_id = $2`, [attempt.id, review.questionId, review.pointsAwarded]);
            }
            const { rows: scoreRows } = await client.query(`SELECT COALESCE(sum(awarded_points), 0)::int AS score,
                COALESCE(sum(q.points), 0)::int AS total_points
         FROM assessment_answers aa JOIN questions q ON q.id = aa.question_id
         WHERE aa.attempt_id = $1`, [attempt.id]);
            await client.query(`UPDATE assessment_attempts
         SET status = 'graded', score = $2, total_points = $3
         WHERE id = $1`, [attempt.id, scoreRows[0].score, scoreRows[0].total_points]);
            const passed = scoreRows[0].score * 100 >= scoreRows[0].total_points * 60;
            await client.query(`UPDATE interview_phases
              SET status = 'completed', score = $2, total_points = $3, passed = $4
              WHERE id = $1`,
            [attempt.phase_id, scoreRows[0].score, scoreRows[0].total_points, passed]);
            if (!passed)
                await client.query(`UPDATE interview_requests SET status = 'completed'
                  WHERE id = (SELECT request_id FROM interview_phases WHERE id = $1)`, [attempt.phase_id]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_score', 'Interview score available',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [attempt.candidate_id, `Your Written interview for ${attempt.position} scored ${scoreRows[0].score} / ${scoreRows[0].total_points}.`,
                `interview-score:${attempt.phase_id}`]);
            await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              VALUES ($1, 'interview_score', 'Interview score recorded',
                $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
            [request.user.sub, `${attemptRows[0].candidate_name} scored ${scoreRows[0].score} / ${scoreRows[0].total_points} in the Written interview for ${attemptRows[0].position}.`,
                `admin-interview-score:${attempt.phase_id}`]);
            if (passed) {
                await client.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  VALUES ($1, 'interview_next_stage', 'Schedule the next interview',
                    $2, $3) ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`,
                [request.user.sub, `${attemptRows[0].candidate_name} passed the Written interview and is ready for the Oral interview.`,
                    `admin-next-stage:${attempt.phase_id}`]);
            }
            await client.query('COMMIT');
            return { status: 'graded', ...scoreRows[0], passed };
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
