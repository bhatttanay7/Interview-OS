import { z } from 'zod';
import { ownedCompanyId, requireCompanyOwner } from './auth-routes.js';
import { pool } from '../repository/db.js';
const libraryInput = z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).default(''),
    parentId: z.string().uuid().nullable().default(null),
});
const questionInput = z.object({
    type: z.enum(['mcq', 'short', 'long', 'code']),
    prompt: z.string().trim().min(5).max(10000),
    options: z.array(z.string().trim().min(1).max(300)).max(8).default([]),
    expectedAnswer: z.string().trim().max(10000).default(''),
    points: z.number().int().min(1).max(100).default(1),
    timerSeconds: z.number().int().min(10).max(7200).default(60),
}).superRefine((question, context) => {
    if (question.type === 'mcq' && (question.options.length < 2 || !question.expectedAnswer)) {
        context.addIssue({ code: 'custom', message: 'MCQs need at least two choices and a correct answer.' });
    }
    if (question.type === 'mcq' && !question.options.includes(question.expectedAnswer)) {
        context.addIssue({ code: 'custom', path: ['expectedAnswer'], message: 'The correct answer must match one of the choices exactly.' });
    }
});
const technicalTaskInput = z.object({
    title: z.string().trim().min(2).max(120),
    description: z.string().trim().min(5).max(10000),
});
export async function registerLibraryRoutes(app) {
    app.get('/question-bank', { preHandler: requireCompanyOwner }, async (request) => {
        const companyId = await ownedCompanyId(request.user.sub);
        const { rows } = await pool.query(`SELECT q.id, q.question_type, q.prompt, q.points, q.timer_seconds, l.name AS library_name
       FROM questions q JOIN question_libraries l ON l.id = q.library_id
       WHERE l.company_id = $1 ORDER BY l.name, q.created_at DESC`, [companyId]);
        return { questions: rows };
    });
    app.get('/libraries', { preHandler: requireCompanyOwner }, async (request) => {
        const companyId = await ownedCompanyId(request.user.sub);
        const { rows } = await pool.query(`SELECT l.id, l.name, l.description, l.parent_id, l.created_at,
              count(q.id)::int AS question_count
       FROM question_libraries l
       LEFT JOIN questions q ON q.library_id = l.id
       WHERE l.company_id = $1
       GROUP BY l.id ORDER BY l.name`, [companyId]);
        return { libraries: rows };
    });
    app.post('/libraries', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const parsed = libraryInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Invalid library details.' });
        const { name, description, parentId } = parsed.data;
        const companyId = await ownedCompanyId(request.user.sub);
        if (parentId) {
            const parent = await pool.query('SELECT id FROM question_libraries WHERE id = $1 AND company_id = $2', [parentId, companyId]);
            if (!parent.rowCount)
                return reply.code(404).send({ message: 'Parent folder not found.' });
        }
        const { rows } = await pool.query(`INSERT INTO question_libraries (company_id, name, description, parent_id, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, description, parent_id, created_at`,
        [companyId, name, description, parentId, request.user.sub]);
        return reply.code(201).send({ library: rows[0] });
    });
    app.get('/libraries/:id/questions', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid library ID.' });
        const { rows } = await pool.query(`SELECT q.id, q.library_id, q.question_type, q.prompt, q.options, q.expected_answer,
              q.points, q.timer_seconds, q.created_at
       FROM questions q JOIN question_libraries l ON l.id = q.library_id
       WHERE q.library_id = $1 AND l.company_id = $2 ORDER BY q.created_at DESC`,
        [params.data.id, await ownedCompanyId(request.user.sub)]);
        return { questions: rows };
    });
    app.post('/libraries/:id/questions', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        const parsed = questionInput.safeParse(request.body);
        if (!params.success || !parsed.success)
            return reply.code(400).send({ message: parsed.success ? 'Invalid library ID.' : parsed.error.issues[0]?.message ?? 'Invalid question.' });
        const value = parsed.data;
        const { rows } = await pool.query(`INSERT INTO questions
       (library_id, question_type, prompt, options, expected_answer, points, timer_seconds)
       SELECT l.id, $3, $4, $5, $6, $7, $8 FROM question_libraries l
       WHERE l.id = $1 AND l.company_id = $2
       RETURNING id, library_id, question_type, prompt, options, expected_answer, points, timer_seconds, created_at`,
        [params.data.id, await ownedCompanyId(request.user.sub), value.type, value.prompt, JSON.stringify(value.options),
            value.expectedAnswer, value.points, value.timerSeconds]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Question folder not found.' });
        return reply.code(201).send({ question: rows[0] });
    });

    app.get('/technical-tasks', { preHandler: requireCompanyOwner }, async (request) => {
        const { rows } = await pool.query(`SELECT id, title, description, created_at
          FROM technical_tasks WHERE company_id = $1 ORDER BY created_at DESC`,
        [await ownedCompanyId(request.user.sub)]);
        return { tasks: rows };
    });

    app.post('/technical-tasks', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const parsed = technicalTaskInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Enter the task title and instructions.' });
        const { rows } = await pool.query(`INSERT INTO technical_tasks
          (company_id, title, description, created_by)
          VALUES ($1, $2, $3, $4) RETURNING id, title, description, created_at`,
        [await ownedCompanyId(request.user.sub), parsed.data.title, parsed.data.description, request.user.sub]);
        return reply.code(201).send({ task: rows[0] });
    });

    app.delete('/technical-tasks/:id', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid technical task ID.' });
        const { rowCount } = await pool.query(`DELETE FROM technical_tasks
          WHERE id = $1 AND company_id = $2`,
        [params.data.id, await ownedCompanyId(request.user.sub)]);
        if (!rowCount)
            return reply.code(404).send({ message: 'Technical task not found.' });
        return { message: 'Technical task removed.' };
    });
}
