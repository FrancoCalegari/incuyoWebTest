/**
 * Spider API Helper — SQL Database, Cloud Storage & SpiderIA with automatic failover
 */
const fetch = require('node-fetch');
const FormData = require('form-data');

const PRIMARY_URL = process.env.SPIDER_API_URL ? process.env.SPIDER_API_URL.replace(/\/+$/, '') : '';
const FALLBACK_URL = (process.env.SPIDER_API_FALLBACK_URL || 'https://api.spiderwebargapi.com.ar/api/v1').replace(/\/+$/, '');
const API_KEY = process.env.SPIDER_API_KEY;
const DB_NAME = process.env.SPIDER_DB_NAME;

const FAILOVER_COOLDOWN_MS = 60 * 1000;
let primaryFailedUntil = 0;

function getCandidateUrls() {
    const urls = [PRIMARY_URL, FALLBACK_URL].filter(Boolean);
    const unique = [...new Set(urls)];
    if (unique.length > 1 && Date.now() < primaryFailedUntil) {
        return [unique[1], unique[0]];
    }
    return unique;
}

function getActiveApiUrl() {
    return getCandidateUrls()[0] || '';
}

function markPrimaryStatus(url, ok) {
    if (!PRIMARY_URL || !FALLBACK_URL || PRIMARY_URL === FALLBACK_URL) return;
    if (url === PRIMARY_URL) {
        if (!ok) {
            if (Date.now() >= primaryFailedUntil) {
                console.warn(`⚠️ [Spider] API base caída (${PRIMARY_URL}). Activando failover a auxiliar (${FALLBACK_URL}) por 60s.`);
            }
            primaryFailedUntil = Date.now() + FAILOVER_COOLDOWN_MS;
        } else if (primaryFailedUntil > 0) {
            primaryFailedUntil = 0;
            console.log(`✅ [Spider] API base recuperada (${PRIMARY_URL}).`);
        }
    }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Ejecuta fetch contra la API base y ante caída/timeout/5xx hace failover automático a la auxiliar.
 */
async function spiderFetch(subPath, options = {}, config = {}) {
    const {
        timeoutMs = 10000,
        retryStatuses = [500, 502, 503, 504],
        buildOptions = null,
    } = config;
    const candidates = getCandidateUrls();
    if (candidates.length === 0) throw new Error('SPIDER_API_URL no configurada');

    let lastErr = null;
    let lastRes = null;

    for (const baseUrl of candidates) {
        try {
            const reqOpts = buildOptions ? buildOptions(baseUrl) : options;
            const res = await fetchWithTimeout(`${baseUrl}${subPath}`, reqOpts, timeoutMs);
            if (retryStatuses.includes(res.status)) {
                markPrimaryStatus(baseUrl, false);
                lastRes = res;
                lastErr = new Error(`HTTP ${res.status} en ${baseUrl}`);
                continue;
            }
            markPrimaryStatus(baseUrl, true);
            res._spiderBaseUrl = baseUrl;
            return res;
        } catch (err) {
            markPrimaryStatus(baseUrl, false);
            lastErr = err;
        }
    }

    if (lastRes) return lastRes;
    throw lastErr || new Error('No se pudo conectar con Spider API');
}

// ─── SQL ─────────────────────────────────────────────
async function query(sql, params = []) {
    let processedSQL = sql;
    try {
        // Replace ? placeholders one at a time, advancing position after each
        // to avoid matching ? characters inside already-substituted values (e.g. URLs)
        let searchFrom = 0;
        params.forEach((param) => {
            const value = typeof param === 'string' ? `'${param.replace(/'/g, "''")}'` : String(param ?? '');
            const idx = processedSQL.indexOf('?', searchFrom);
            if (idx !== -1) {
                processedSQL = processedSQL.slice(0, idx) + value + processedSQL.slice(idx + 1);
                searchFrom = idx + value.length; // skip past inserted value
            }
        });

        const res = await spiderFetch(
            '/query',
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-API-KEY': API_KEY },
                body: JSON.stringify({ database: DB_NAME, query: processedSQL }),
            },
            { timeoutMs: 12000 }
        );

        const rawText = await res.text();
        let data;
        try {
            data = JSON.parse(rawText);
        } catch (_) {
            // Si respondió HTML/texto inválido en vez de JSON, reintentar en auxiliar si estaba usando primaria
            const active = res._spiderBaseUrl;
            markPrimaryStatus(active, false);
            if (active === PRIMARY_URL && FALLBACK_URL && FALLBACK_URL !== PRIMARY_URL) {
                const retryRes = await fetchWithTimeout(
                    `${FALLBACK_URL}/query`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'X-API-KEY': API_KEY },
                        body: JSON.stringify({ database: DB_NAME, query: processedSQL }),
                    },
                    12000
                );
                data = await retryRes.json();
            } else {
                throw new Error(`Respuesta no-JSON de SpiderDB: ${rawText.slice(0, 120)}`);
            }
        }

        if (data.error) {
            console.error('\n❌ Spider SQL Error:', data.error);
            console.error('📝 Failed Query:', processedSQL);
            throw new Error(data.error);
        }
        return data;
    } catch (err) {
        console.error('\n❌ Spider query failed:', err.message);
        console.error('📝 Failed Query:', processedSQL);
        throw err;
    }
}

// ─── Cloud Storage ───────────────────────────────────
async function getStorageProjectId(targetBaseUrl) {
    const projectName = process.env.SPIDER_CLOUD_PROJECT;
    const baseUrl = targetBaseUrl || getActiveApiUrl();
    const res = await fetchWithTimeout(`${baseUrl}/storage/projects`, { headers: { 'X-API-KEY': API_KEY } }, 8000);
    const data = await res.json();

    const project = (data.projects || data || []).find(
        (p) => p.name === projectName || p.id === projectName
    );

    if (project) return project.id;

    // Create the project if it doesn't exist
    const createRes = await fetchWithTimeout(`${baseUrl}/storage/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-KEY': API_KEY },
        body: JSON.stringify({ name: projectName }),
    }, 8000);
    const created = await createRes.json();
    return created.id || created.project?.id;
}

async function uploadFileToBaseUrl(baseUrl, fileBuffer, filename, mimetype) {
    const projectId = await getStorageProjectId(baseUrl);
    const form = new FormData();
    const options = { filename, contentType: mimetype };
    if (Buffer.isBuffer(fileBuffer)) {
        options.knownLength = fileBuffer.length;
    }
    form.append('files', fileBuffer, options);

    const res = await fetchWithTimeout(`${baseUrl}/storage/projects/${projectId}/files`, {
        method: 'POST',
        headers: { 'X-API-KEY': API_KEY, ...form.getHeaders() },
        body: form,
    }, 60000);

    if (!res.ok) throw new Error(`HTTP ${res.status} subiendo archivo a ${baseUrl}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const file = data.files?.[0] || data[0] || data;
    return {
        id: file.id,
        url: file.url || `${baseUrl}/storage/files/${file.id}?api_key=${API_KEY}`,
        name: file.original_name || file.name || filename,
    };
}

async function uploadFile(fileBuffer, filename, mimetype) {
    const candidates = getCandidateUrls();
    let lastErr = null;
    for (const baseUrl of candidates) {
        try {
            const out = await uploadFileToBaseUrl(baseUrl, fileBuffer, filename, mimetype);
            markPrimaryStatus(baseUrl, true);
            return out;
        } catch (err) {
            markPrimaryStatus(baseUrl, false);
            lastErr = err;
        }
    }
    throw lastErr || new Error('No se pudo subir el archivo a Spider Cloud Storage');
}

async function deleteFile(fileId) {
    const res = await spiderFetch(`/storage/files/${fileId}`, {
        method: 'DELETE',
        headers: { 'X-API-KEY': API_KEY },
    });
    return res.json();
}

async function fetchStorageFile(fileId, rangeHeader) {
    const headers = { 'X-API-KEY': API_KEY };
    if (rangeHeader) headers.Range = rangeHeader;
    return spiderFetch(
        `/storage/files/${fileId}`,
        { method: 'GET', headers },
        { timeoutMs: 25000, retryStatuses: [404, 500, 502, 503, 504] }
    );
}

async function getFileUrl(fileId) {
    return `${getActiveApiUrl()}/storage/files/${fileId}?api_key=${API_KEY}`;
}

module.exports = {
    query,
    uploadFile,
    uploadFileToBaseUrl,
    deleteFile,
    fetchStorageFile,
    getFileUrl,
    getStorageProjectId,
    spiderFetch,
    getActiveApiUrl,
    PRIMARY_URL,
    FALLBACK_URL,
};
