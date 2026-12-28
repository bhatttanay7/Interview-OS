import '../repository/env.js';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerAuthRoutes } from '../presentation/auth-routes.js';
import { registerAssessmentRoutes } from '../presentation/assessment-routes.js';
import { registerCompanyRoutes } from '../presentation/company-routes.js';
import { registerInterviewRoutes } from '../presentation/interview-routes.js';
import { registerLibraryRoutes } from '../presentation/library-routes.js';
import { registerNotificationRoutes, startNotificationScheduler } from '../presentation/notification-routes.js';
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random value with at least 32 characters.');
}
const app = Fastify({ logger: true });
await app.register(helmet);
await app.register(cors, {
    origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
});
await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
await app.register(jwt, { secret, sign: { expiresIn: '12h' } });
await app.register(multipart, { limits: { files: 8, fileSize: 10 * 1024 * 1024 } });
app.get('/api/v1/health', async () => ({ status: 'ok' }));
await app.register(async (api) => {
    await registerAuthRoutes(api);
    await registerAssessmentRoutes(api);
    await registerCompanyRoutes(api);
    await registerInterviewRoutes(api);
    await registerLibraryRoutes(api);
    await registerNotificationRoutes(api);
}, { prefix: '/api/v1' });
const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../apps/client/dist');
if (existsSync(clientDist)) {
    await app.register(fastifyStatic, { root: clientDist, prefix: '/' });
    app.get('/', async (_request, reply) => reply.sendFile('index.html', { maxAge: 0, immutable: false }));
}
else {
    app.get('/', async (_request, reply) => reply.code(503).send({ message: 'The client build is unavailable. Run npm run build before starting the production server.' }));
}
app.get('/favicon.ico', async (_request, reply) => reply.code(204).send());
startNotificationScheduler(app);
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
try {
    await app.listen({ port, host: '0.0.0.0' });
}
catch (error) {
    app.log.error(error);
    process.exit(1);
}
