import { z } from 'zod';
import { authenticate } from './auth-routes.js';
import { pool } from '../repository/db.js';

export async function registerNotificationRoutes(app) {
    app.get('/notifications', { preHandler: authenticate }, async (request) => {
        const [notificationResult, unreadResult] = await Promise.all([
            pool.query(`SELECT id, type, title, message, event_key, read_at, created_at
          FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`, [request.user.sub]),
            pool.query('SELECT count(*)::int AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL', [request.user.sub]),
        ]);
        return { notifications: notificationResult.rows, unreadCount: unreadResult.rows[0].count };
    });

    app.patch('/notifications/read-all', { preHandler: authenticate }, async (request) => {
        const result = await pool.query(`UPDATE notifications SET read_at = now()
          WHERE user_id = $1 AND read_at IS NULL`, [request.user.sub]);
        return { updated: result.rowCount };
    });

    app.delete('/notifications', { preHandler: authenticate }, async (request) => {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await client.query(`INSERT INTO notification_event_dedup (user_id, event_key)
              SELECT user_id, event_key FROM notifications
              WHERE user_id = $1 AND event_key IS NOT NULL
              ON CONFLICT (user_id, event_key) DO NOTHING`, [request.user.sub]);
            const result = await client.query('DELETE FROM notifications WHERE user_id = $1', [request.user.sub]);
            await client.query('COMMIT');
            return { deleted: result.rowCount };
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    });

    app.patch('/notifications/:id/read', { preHandler: authenticate }, async (request, reply) => {
        const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid notification ID.' });
        const { rows } = await pool.query(`UPDATE notifications SET read_at = COALESCE(read_at, now())
          WHERE id = $1 AND user_id = $2
          RETURNING id, type, title, message, read_at, created_at`,
        [params.data.id, request.user.sub]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Notification not found.' });
        return { notification: rows[0] };
    });
}

export function startNotificationScheduler(app) {
    let running = false;
    const processDueNotifications = async () => {
        if (running)
            return;
        running = true;
        try {
            const dismissed = await pool.query(`UPDATE interview_phases
              SET status = 'dismissed'
              WHERE status = 'scheduled'
                AND starts_at + interval '5 minutes' <= now()
              RETURNING id, request_id`);
            if (dismissed.rowCount) {
                const phaseIds = dismissed.rows.map((phase) => phase.id);
                const requestIds = dismissed.rows.map((phase) => phase.request_id);
                await pool.query(`UPDATE interview_requests SET status = 'completed'
                  WHERE id = ANY($1::uuid[])`, [requestIds]);
                await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
                  SELECT r.candidate_id, 'interview_dismissed', 'Interview dismissed',
                    'Your ' || p.title || ' was dismissed because attendance was not recorded within five minutes.',
                    'interview-dismissed:' || p.id
                  FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
                  WHERE p.id = ANY($1::uuid[])
                  ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`, [phaseIds]);
            }
            await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              SELECT r.candidate_id, 'interview_reminder', 'Interview in 5 minutes',
                p.title || ' begins at ' || to_char(p.starts_at, 'FMHH12:MI AM'), 'candidate-5m:' || p.id
              FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
              WHERE p.status = 'scheduled'
                AND p.starts_at > now() AND p.starts_at <= now() + interval '5 minutes'
                AND NOT EXISTS (SELECT 1 FROM notification_event_dedup d
                  WHERE d.user_id = r.candidate_id AND d.event_key = 'candidate-5m:' || p.id)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`);
            await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              SELECT c.owner_user_id, 'interview_reminder', 'Local interview in 30 minutes',
                p.title || ' with ' || u.name || ' begins at ' || to_char(p.starts_at, 'FMHH12:MI AM'),
                'admin-local-30m:' || p.id
              FROM interview_phases p
              JOIN interview_requests r ON r.id = p.request_id
              JOIN companies c ON c.id = r.company_id
              JOIN users u ON u.id = r.candidate_id
              WHERE p.status = 'scheduled' AND p.mode = 'in_person'
                AND p.starts_at > now() AND p.starts_at <= now() + interval '30 minutes'
                AND NOT EXISTS (SELECT 1 FROM notification_event_dedup d
                  WHERE d.user_id = c.owner_user_id AND d.event_key = 'admin-local-30m:' || p.id)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`);
            await pool.query(`INSERT INTO notifications (user_id, type, title, message, event_key)
              SELECT r.candidate_id, 'interview_start', 'Interview starting now',
                p.title || ' is starting now.', 'candidate-start:' || p.id
              FROM interview_phases p JOIN interview_requests r ON r.id = p.request_id
              WHERE p.status IN ('scheduled', 'in_progress')
                AND p.starts_at <= now() AND p.starts_at >= now() - interval '24 hours'
                AND NOT EXISTS (SELECT 1 FROM notification_event_dedup d
                  WHERE d.user_id = r.candidate_id AND d.event_key = 'candidate-start:' || p.id)
              ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING`);
        }
        catch (error) {
            app.log.error({ err: error }, 'Could not process scheduled interview notifications.');
        }
        finally {
            running = false;
        }
    };
    void processDueNotifications();
    const timer = setInterval(() => { void processDueNotifications(); }, 15_000);
    timer.unref();
    app.addHook('onClose', async () => clearInterval(timer));
}