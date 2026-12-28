import { z } from 'zod';
import { ownedCompanyId, authenticate, requireCompanyOwner } from './auth-routes.js';
import { pool } from '../repository/db.js';

const profileInput = z.object({
    name: z.string().trim().min(2).max(120),
    industry: z.string().trim().min(2).max(100),
    location: z.string().trim().min(2).max(160),
    website: z.string().trim().max(2048).default('').refine((value) => {
        if (!value)
            return true;
        try {
            return ['http:', 'https:'].includes(new URL(value).protocol);
        }
        catch {
            return false;
        }
    }, 'Enter a valid http or https website URL.'),
    description: z.string().trim().max(2000).default(''),
});

const mediaTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxImageBytes = 5 * 1024 * 1024;
function isValidImage(type, bytes) {
    if (type === 'image/jpeg')
        return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (type === 'image/png')
        return bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return type === 'image/webp' && bytes.length > 12 &&
        bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

async function loadCompany(companyId) {
    const { rows } = await pool.query(`SELECT c.id, c.name, c.industry, c.location, c.website,
      c.description, c.created_at, c.updated_at,
      COALESCE(json_agg(json_build_object(
        'id', m.id, 'filename', m.filename, 'contentType', m.content_type,
        'url', '/api/v1/companies/' || c.id || '/media/' || m.id
      ) ORDER BY m.created_at) FILTER (WHERE m.id IS NOT NULL), '[]') AS media
      FROM companies c LEFT JOIN company_media m ON m.company_id = c.id
      WHERE c.id = $1 GROUP BY c.id`, [companyId]);
    return rows[0] ?? null;
}

export async function registerCompanyRoutes(app) {
    app.get('/companies', async () => {
        const { rows } = await pool.query(`SELECT c.id, c.name, c.industry, c.location, c.website,
          c.description, c.created_at,
          COALESCE(json_agg(json_build_object(
            'id', m.id, 'filename', m.filename, 'contentType', m.content_type,
            'url', '/api/v1/companies/' || c.id || '/media/' || m.id
          ) ORDER BY m.created_at) FILTER (WHERE m.id IS NOT NULL), '[]') AS media
          FROM companies c LEFT JOIN company_media m ON m.company_id = c.id
          GROUP BY c.id ORDER BY c.name`);
        return { companies: rows };
    });

    app.get('/companies/mine', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const company = await loadCompany(await ownedCompanyId(request.user.sub));
        if (!company)
            return reply.code(404).send({ message: 'Company not found.' });
        return { company };
    });

    app.post('/companies', { preHandler: authenticate }, async (request, reply) => {
        const parsed = profileInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Invalid company profile.' });
        if (await ownedCompanyId(request.user.sub))
            return reply.code(409).send({ message: 'Your account already administers a company.' });
        const { name, industry, location, website, description } = parsed.data;
        try {
            const { rows } = await pool.query(`INSERT INTO companies
          (owner_user_id, name, industry, location, website, description)
          VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [request.user.sub, name, industry, location, website, description]);
            return reply.code(201).send({ company: await loadCompany(rows[0].id) });
        }
        catch (error) {
            if (error?.code === '23505')
                return reply.code(409).send({ message: 'Your account already administers a company.' });
            throw error;
        }
    });

    app.patch('/companies/mine', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const parsed = profileInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Invalid company profile.' });
        const { name, industry, location, website, description } = parsed.data;
        const { rows } = await pool.query(`UPDATE companies SET name = $2, industry = $3, location = $4,
          website = $5, description = $6, updated_at = now()
          WHERE owner_user_id = $1 RETURNING id`,
        [request.user.sub, name, industry, location, website, description]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Company not found.' });
        return { company: await loadCompany(rows[0].id) };
    });

    app.get('/companies/:companyId/media/:mediaId', async (request, reply) => {
        const params = z.object({ companyId: z.string().uuid(), mediaId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid company media URL.' });
        const { rows } = await pool.query(`SELECT content_type, file_data FROM company_media
          WHERE id = $1 AND company_id = $2`, [params.data.mediaId, params.data.companyId]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Company media not found.' });
        return reply.type(rows[0].content_type)
            .header('X-Content-Type-Options', 'nosniff')
            .header('Cross-Origin-Resource-Policy', 'cross-origin')
            .send(rows[0].file_data);
    });

    app.post('/companies/mine/media', {
        preHandler: requireCompanyOwner,
        bodyLimit: 41 * 1024 * 1024,
    }, async (request, reply) => {
        const images = [];
        try {
            for await (const part of request.files({ limits: { files: 8, fileSize: maxImageBytes } })) {
                if (!mediaTypes.has(part.mimetype))
                    return reply.code(400).send({ message: 'Upload JPEG, PNG, or WebP images only.' });
                const bytes = await part.toBuffer();
                if (!isValidImage(part.mimetype, bytes))
                    return reply.code(400).send({ message: `${part.filename} is not a valid ${part.mimetype} image.` });
                images.push({
                    filename: part.filename.replace(/[\\/]/g, '_').slice(0, 200) || 'company-image',
                    contentType: part.mimetype,
                    bytes,
                });
            }
        }
        catch (error) {
            if (error?.code === 'FST_REQ_FILE_TOO_LARGE')
                return reply.code(413).send({ message: 'Each image must be 5 MB or smaller.' });
            if (error?.code === 'FST_FILES_LIMIT')
                return reply.code(413).send({ message: 'Upload no more than 8 images at a time.' });
            throw error;
        }
        if (!images.length)
            return reply.code(400).send({ message: 'Choose at least one image to upload.' });

        const companyId = await ownedCompanyId(request.user.sub);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            for (const image of images) {
                await client.query(`INSERT INTO company_media
              (company_id, filename, content_type, size_bytes, file_data)
              VALUES ($1, $2, $3, $4, $5)`,
                [companyId, image.filename, image.contentType, image.bytes.length, image.bytes]);
            }
            await client.query('COMMIT');
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
        return reply.code(201).send({ company: await loadCompany(companyId) });
    });

    app.delete('/companies/mine/media/:mediaId', { preHandler: requireCompanyOwner }, async (request, reply) => {
        const params = z.object({ mediaId: z.string().uuid() }).safeParse(request.params);
        if (!params.success)
            return reply.code(400).send({ message: 'Invalid media ID.' });
        const { rowCount } = await pool.query(`DELETE FROM company_media m USING companies c
          WHERE m.company_id = c.id AND c.owner_user_id = $1 AND m.id = $2`,
        [request.user.sub, params.data.mediaId]);
        if (!rowCount)
            return reply.code(404).send({ message: 'Company media not found.' });
        return { message: 'Company image removed.' };
    });

    app.delete('/companies/mine/media', { preHandler: requireCompanyOwner }, async (request) => {
        const { rowCount } = await pool.query(`DELETE FROM company_media m USING companies c
          WHERE m.company_id = c.id AND c.owner_user_id = $1`, [request.user.sub]);
        return { deleted: rowCount };
    });
}
