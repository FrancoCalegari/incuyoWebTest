/**
 * Public Routes — Landing page, Diplomaturas & Student Projects
 */
const express = require('express');
const router = express.Router();
const { query, uploadFile } = require('../lib/spider');
const { randomUUID: uuidv4 } = require('crypto');
const nodemailer = require('nodemailer');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const photoUpload = multer({
    storage: multer.diskStorage({
        destination: path.join(__dirname, '../public/uploads'),
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname);
            cb(null, 'review-' + Date.now() + '-' + Math.round(Math.random() * 1E9) + ext);
        }
    }),
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB máximo para fotos
});

// ─── Email transporter ───────────────────────────────
function createTransporter() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: false,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });
}

async function sendAdminNotificationEmail(sessionId, chatHistory) {
    const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean);
    if (!adminEmails.length) {
        console.warn('⚠️ [LiveChat] No hay ADMIN_EMAILS configurados en .env');
        return;
    }
    if (!process.env.SMTP_USER || process.env.SMTP_PASS === 'xxxx xxxx xxxx xxxx') {
        console.warn('⚠️ [LiveChat] SMTP no configurado — email no enviado. Configurar SMTP_USER y SMTP_PASS en .env');
        return;
    }

    const historyHtml = (chatHistory || [])
        .map(m => `<tr style="border-bottom:1px solid #eee;">
            <td style="padding:6px 12px;color:${m.role === 'user' ? '#1a56db' : '#059669'};font-weight:600;white-space:nowrap;">${m.role === 'user' ? '👤 Visitante' : '🤖 Asistente IA'}</td>
            <td style="padding:6px 12px;">${m.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>
        </tr>`).join('');

    const dashboardUrl = `${process.env.SITE_URL || 'http://localhost:3000'}/admin`;

    const transporter = createTransporter();
    try {
        await transporter.sendMail({
            from: `"INCUYO Web" <${process.env.SMTP_USER}>`,
            to: adminEmails.join(', '),
            subject: '🚨 Un visitante solicita asistencia humana en el chat',
            html: `
            <div style="font-family:sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
                <div style="background:linear-gradient(135deg,#1e3a5f,#2563eb);padding:24px;color:white;">
                    <h2 style="margin:0;font-size:1.3rem;">🙋 Solicitud de Asistencia Humana</h2>
                    <p style="margin:8px 0 0;opacity:0.85;">Instituto INCUYO — Chat en Vivo</p>
                </div>
                <div style="padding:24px;">
                    <p style="margin-top:0;">Un visitante del sitio web solicitó charlar con una persona real. A continuación el historial de conversación con el asistente IA:</p>
                    ${historyHtml ? `<table style="width:100%;border-collapse:collapse;font-size:0.9rem;">${historyHtml}</table>` : '<p style="color:#888;">Sin historial previo.</p>'}
                    <div style="margin-top:24px;text-align:center;">
                        <a href="${dashboardUrl}" style="background:#2563eb;color:white;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">
                            🖥️ Ir al Dashboard Admin
                        </a>
                    </div>
                    <p style="font-size:0.8rem;color:#888;margin-top:20px;">ID de sesión: ${sessionId} · Válida por 48 horas</p>
                </div>
            </div>`,
        });
        console.log(`✉️ [LiveChat] Email enviado a: ${adminEmails.join(', ')}`);
    } catch (err) {
        console.error('❌ [LiveChat] Error enviando email:', err.message);
    }
}

async function sendCompanyContactNotificationEmail({ company_name, contact_name, email, phone, service_type, message }) {
    const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean);
    if (!adminEmails.length) {
        console.warn('⚠️ [CompanyContact] No hay ADMIN_EMAILS configurados en .env');
        return;
    }
    if (!process.env.SMTP_USER || process.env.SMTP_PASS === 'xxxx xxxx xxxx xxxx') {
        console.warn('⚠️ [CompanyContact] SMTP no configurado — email no enviado');
        return;
    }

    const serviceLabels = {
        'desarrollo_software': 'Desarrollo de Software / Plataforma Web',
        'pasantes': 'Incorporación de Pasantes / Alumnos del Último Año',
        'digitalizacion': 'Digitalización y Automatización de Procesos',
        'consultoria': 'Auditoría / Consultoría Tecnológica',
        'otro': 'Otro requerimiento'
    };
    const serviceLabel = serviceLabels[service_type] || service_type;

    const dashboardUrl = `${process.env.SITE_URL || 'http://localhost:3000'}/admin`;

    const transporter = createTransporter();
    try {
        await transporter.sendMail({
            from: `"INCUYO Web — IncStudents" <${process.env.SMTP_USER}>`,
            to: adminEmails.join(', '),
            subject: `💼 Nueva Solicitud Corporativa: ${company_name} (IncStudents)`,
            html: `
            <div style="font-family:sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;background:#ffffff;">
                <div style="background:linear-gradient(135deg,#10182c,#1e3a5f);padding:24px;color:white;border-bottom:3px solid #c39215;">
                    <span style="background:rgba(195,146,21,0.25);color:#c39215;font-size:0.75rem;padding:4px 8px;border-radius:4px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">IncStudents</span>
                    <h2 style="margin:10px 0 0;font-size:1.35rem;color:#ffffff;">💼 Solicitud de Contacto Corporativo</h2>
                    <p style="margin:6px 0 0;opacity:0.85;font-size:0.9rem;">Una empresa se ha contactado a través de la sección de servicios</p>
                </div>
                <div style="padding:24px;color:#333;">
                    <table style="width:100%;border-collapse:collapse;font-size:0.95rem;margin-bottom:20px;">
                        <tr style="border-bottom:1px solid #f0f0f0;">
                            <td style="padding:8px 0;font-weight:600;color:#555;width:160px;">Empresa / Organización:</td>
                            <td style="padding:8px 0;font-weight:700;color:#10182c;">${company_name}</td>
                        </tr>
                        <tr style="border-bottom:1px solid #f0f0f0;">
                            <td style="padding:8px 0;font-weight:600;color:#555;">Referente / Cargo:</td>
                            <td style="padding:8px 0;">${contact_name}</td>
                        </tr>
                        <tr style="border-bottom:1px solid #f0f0f0;">
                            <td style="padding:8px 0;font-weight:600;color:#555;">Email:</td>
                            <td style="padding:8px 0;"><a href="mailto:${email}" style="color:#1a56db;text-decoration:none;">${email}</a></td>
                        </tr>
                        <tr style="border-bottom:1px solid #f0f0f0;">
                            <td style="padding:8px 0;font-weight:600;color:#555;">Teléfono:</td>
                            <td style="padding:8px 0;">${phone ? `<a href="https://wa.me/${phone.replace(/[^0-9]/g, '')}" style="color:#059669;text-decoration:none;">${phone}</a>` : 'No especificado'}</td>
                        </tr>
                        <tr style="border-bottom:1px solid #f0f0f0;">
                            <td style="padding:8px 0;font-weight:600;color:#555;">Interés / Servicio:</td>
                            <td style="padding:8px 0;font-weight:600;color:#c39215;">${serviceLabel}</td>
                        </tr>
                    </table>

                    <div style="background:#f8fafc;padding:16px;border-left:4px solid #c39215;border-radius:4px;margin-bottom:24px;">
                        <p style="margin:0 0 6px;font-size:0.85rem;color:#666;font-weight:600;text-transform:uppercase;">Mensaje / Requerimiento:</p>
                        <p style="margin:0;white-space:pre-line;color:#222;font-size:0.95rem;">${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
                    </div>

                    <div style="text-align:center;">
                        <a href="${dashboardUrl}" style="background:#10182c;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;border:1px solid #c39215;">
                            🖥️ Ver en Panel de Administración
                        </a>
                    </div>
                </div>
            </div>`,
        });
        console.log(`✉️ [CompanyContact] Notificación enviada a: ${adminEmails.join(', ')}`);
    } catch (err) {
        console.error('❌ [CompanyContact] Error enviando email:', err.message);
    }
}


// ─── Helper: normalizar imagen URLs ─────────────────
function normalizeImgUrl(url) {
    if (!url) return '';
    if (url.includes('/api/v1/storage/files/')) {
        const fileId = url.split('/api/v1/storage/files/')[1].split('?')[0];
        return `/api/storage/files/${fileId}`;
    }
    return url;
}

function parseJsonSafe(str, fallback) {
    try {
        return str ? JSON.parse(str) : fallback;
    } catch (e) {
        return fallback;
    }
}

const DEFAULT_PROMO_VIDEOS = [
    {
        id: 1,
        titulo: 'Video promocional — Estudiá Programación en INCUYO',
        descripcion: '',
        video_mp4_url: '/promo-incuyo.mp4',
        video_webm_url: '/promo-incuyo.webm',
        poster_url: '/promo-incuyo-poster.webp',
        activo: 1,
        order_index: 1,
    },
];

function extractYoutubeEmbedUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? `https://www.youtube.com/embed/${m[1]}?rel=0&playsinline=1` : '';
}

function getVideoMimeType(url) {
    if (!url || typeof url !== 'string') return '';
    if (/\.mp4(\?|$)/i.test(url)) return 'video/mp4';
    if (/\.webm(\?|$)/i.test(url)) return 'video/webm';
    if (/\.mov(\?|$)/i.test(url)) return 'video/quicktime';
    return '';
}

function parsePromoVideoRow(v) {
    const mp4 = normalizeImgUrl(v.video_mp4_url || '');
    const webm = normalizeImgUrl(v.video_webm_url || '');
    return {
        ...v,
        video_mp4_url: mp4,
        video_mp4_type: getVideoMimeType(mp4),
        video_webm_url: webm,
        video_webm_type: getVideoMimeType(webm),
        poster_url: normalizeImgUrl(v.poster_url || ''),
        youtube_embed_url: extractYoutubeEmbedUrl(mp4),
    };
}

function parseTallerRow(t) {
    const placeholder = t.slug === 'programacion-videojuegos'
        ? { icon: 'fas fa-gamepad', label: 'Videojuegos 2D y 3D · Lógica Real', sub: 'Imagen del taller de videojuegos' }
        : t.slug === 'robotica-educativa'
            ? { icon: 'fas fa-robot', label: 'Kit Robot 4WD · Arduino Uno', sub: 'Imagen del carrito robot 4WD' }
            : { icon: 'fas fa-laptop-code', label: t.titulo || 'Taller Educativo', sub: 'Espacio preparado para imagen' };

    return {
        ...t,
        imagen_url: normalizeImgUrl(t.imagen_url),
        niveles: parseJsonSafe(t.niveles_json, []),
        actividades: parseJsonSafe(t.actividades_json, []),
        modalidad: parseJsonSafe(t.modalidad_json, []),
        aranceles: parseJsonSafe(t.aranceles_json, {}),
        placeholder,
    };
}

// ─── SEO Helpers (JSON-LD) ──────────────────────────
const SITE_URL = (process.env.SITE_URL || 'https://incuyo.edu.ar').replace(/\/+$/, '');

function getOrgSchema() {
    return {
        '@context': 'https://schema.org',
        '@type': ['EducationalOrganization', 'LocalBusiness'],
        name: 'Instituto de Estudios Superiores Nuevo Cuyo (INCUYO) PT-169',
        alternateName: 'INCUYO',
        url: SITE_URL,
        logo: `${SITE_URL}/assets/img/logo.png`,
        image: `${SITE_URL}/img/webpreview.png`,
        telephone: '+54-9-261-627-1658',
        email: 'incuyo@gmail.com',
        address: {
            '@type': 'PostalAddress',
            streetAddress: 'La Rioja 614',
            addressLocality: 'Ciudad de Mendoza',
            addressRegion: 'Mendoza',
            postalCode: 'M5500',
            addressCountry: 'AR',
        },
        openingHoursSpecification: [
            {
                '@type': 'OpeningHoursSpecification',
                dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                opens: '16:00',
                closes: '20:00',
            },
        ],
        sameAs: ['https://aula.incuyo.edu.ar/'],
    };
}

function buildTalleresJsonLd(talleres) {
    return {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Talleres Educativos INCUYO',
        itemListElement: (talleres || []).map((t, i) => {
            const course = {
                '@type': 'Course',
                name: t.titulo,
                description: t.subtitulo || t.destacado_texto || t.titulo,
                provider: {
                    '@type': 'EducationalOrganization',
                    name: 'Instituto de Estudios Superiores Nuevo Cuyo (INCUYO) PT-169',
                    sameAs: SITE_URL,
                },
                courseMode: 'onsite',
                location: {
                    '@type': 'Place',
                    name: 'Instituto Nuevo Cuyo',
                    address: t.ubicacion || 'Rioja 612-614, Ciudad de Mendoza, Mendoza, Argentina',
                },
            };
            if (t.aranceles && t.aranceles.cuotas_monto) {
                course.offers = {
                    '@type': 'Offer',
                    priceCurrency: 'ARS',
                    price: '78000',
                    description: `${t.aranceles.inscripcion_label || 'Inscripción:'} ${t.aranceles.inscripcion_monto || ''} · ${t.aranceles.cuotas_label || ''} ${t.aranceles.cuotas_monto}`,
                };
            }
            return { '@type': 'ListItem', position: i + 1, item: course };
        }),
    };
}

function buildDiplomaturasJsonLd(diplomaturas) {
    return {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Diplomaturas y Cursos INCUYO',
        itemListElement: (diplomaturas || []).map((d, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: {
                '@type': 'Course',
                name: d.nombre,
                description: d.descripcion_breve || d.nombre,
                provider: {
                    '@type': 'EducationalOrganization',
                    name: 'Instituto de Estudios Superiores Nuevo Cuyo (INCUYO) PT-169',
                    sameAs: SITE_URL,
                },
            },
        })),
    };
}

// ─── Helper: visibilidad de becas ───────────────────
function isBecaVisible(config) {
    // Si el toggle manual está en '0', siempre oculto
    if (config.beca_activa === '0') return false;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const desde = config.beca_desde ? new Date(config.beca_desde) : null;
    const hasta  = config.beca_hasta  ? new Date(config.beca_hasta)  : null;
    if (desde && hoy < desde) return false;
    if (hasta  && hoy > hasta)  return false;
    return true; // sin fechas → siempre visible mientras beca_activa !== '0'
}

// GET / — Landing page
router.get('/', async (req, res) => {
    try {
        const [currResult, scResult, diplomResult, pasResult, configResult, certResult, reviewsResult, talleresResult, promoResult] = await Promise.all([
            query('SELECT * FROM curriculum ORDER BY year, order_index'),
            query('SELECT * FROM social_commitment ORDER BY order_index'),
            query('SELECT * FROM diplomaturas WHERE destacado=1 ORDER BY order_index LIMIT 6').catch(() => ({ result: [] })),
            query('SELECT * FROM pasantias_empresas ORDER BY order_index').catch(() => ({ result: [] })),
            query("SELECT * FROM configuracion").catch(() => ({ result: [] })),
            query('SELECT * FROM certificaciones_laborales ORDER BY year, order_index').catch(() => ({ result: [] })),
            query("SELECT * FROM student_reviews WHERE status='approved' ORDER BY created_at DESC").catch(() => ({ result: [] })),
            query('SELECT * FROM talleres WHERE activo=1 AND destacado=1 ORDER BY order_index ASC, id ASC LIMIT 3').catch(() => ({ result: [] })),
            query('SELECT * FROM promo_videos WHERE activo=1 ORDER BY order_index ASC, id ASC').catch(() => ({ result: [] })),
        ]);

        const currRows = currResult?.result || currResult?.results || (Array.isArray(currResult) ? currResult : []);
        const curriculum = { 1: [], 2: [], 3: [] };
        currRows.forEach((row) => {
            if (curriculum[row.year]) curriculum[row.year].push(row);
        });

        const commitments = scResult?.result || scResult?.results || (Array.isArray(scResult) ? scResult : []);

        const diplomRows = diplomResult?.result || diplomResult?.results || (Array.isArray(diplomResult) ? diplomResult : []);
        diplomRows.forEach(d => { d.imagen_url = normalizeImgUrl(d.imagen_url); });

        const pasRows = pasResult?.result || pasResult?.results || (Array.isArray(pasResult) ? pasResult : []);
        pasRows.forEach(p => { p.logo_url = normalizeImgUrl(p.logo_url); });

        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });

        let horario = null;
        try { horario = JSON.parse(configMap.horario || 'null'); } catch (e) { horario = null; }

        const certRows = certResult?.result || certResult?.results || (Array.isArray(certResult) ? certResult : []);
        const certificaciones = { 1: [], 2: [], 3: [] };
        certRows.forEach((row) => {
            if (certificaciones[row.year]) certificaciones[row.year].push(row);
        });

        const approvedReviews = reviewsResult?.result || reviewsResult?.results || (Array.isArray(reviewsResult) ? reviewsResult : []);
        approvedReviews.forEach(r => { r.photo_url = normalizeImgUrl(r.photo_url); });

        const rawTalleres = talleresResult?.result || talleresResult?.results || (Array.isArray(talleresResult) ? talleresResult : []);
        const talleres = rawTalleres.map(parseTallerRow);

        const rawPromo = promoResult?.result || promoResult?.results || (Array.isArray(promoResult) ? promoResult : []);
        const promoVideos = (rawPromo.length > 0 ? rawPromo : DEFAULT_PROMO_VIDEOS).map(parsePromoVideoRow);

        const seoJsonLd = [
            getOrgSchema(),
            { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Instituto Nuevo Cuyo INCUYO', url: SITE_URL },
        ];

        res.render('index', { curriculum, commitments, diplomaturas: diplomRows, pasantias: pasRows, horario, certificaciones, config: configMap, reviews: approvedReviews, talleres, promoVideos, becaVisible: isBecaVisible(configMap), seoJsonLd });
    } catch (err) {
        console.error('Error loading landing page:', err);
        res.render('index', {
            curriculum: { 1: [], 2: [], 3: [] },
            commitments: [],
            diplomaturas: [],
            pasantias: [],
            horario: null,
            certificaciones: { 1: [], 2: [], 3: [] },
            config: {},
            reviews: [],
            talleres: [],
            promoVideos: DEFAULT_PROMO_VIDEOS.map(parsePromoVideoRow),
            becaVisible: true,
            seoJsonLd: getOrgSchema()
        });
    }
});

// GET /talleres — Página dedicada de Talleres Educativos
router.get('/talleres', async (req, res) => {
    try {
        const [talleresResult, configResult] = await Promise.all([
            query('SELECT * FROM talleres WHERE activo=1 ORDER BY order_index ASC, id ASC'),
            query('SELECT * FROM configuracion').catch(() => ({ result: [] }))
        ]);
        const rawTalleres = talleresResult?.result || talleresResult?.results || (Array.isArray(talleresResult) ? talleresResult : []);
        const talleres = rawTalleres.map(parseTallerRow);

        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });

        res.render('talleres', { talleres, config: configMap, seoJsonLd: buildTalleresJsonLd(talleres) });
    } catch (err) {
        console.error('Error loading talleres:', err);
        res.render('talleres', { talleres: [], config: {}, seoJsonLd: null });
    }
});

router.get('/talleres.html', (req, res) => res.redirect(301, '/talleres'));

// GET /diplomaturas — Página completa de diplomaturas
router.get('/diplomaturas', async (req, res) => {
    try {
        const [result, configResult] = await Promise.all([
            query('SELECT * FROM diplomaturas ORDER BY order_index'),
            query("SELECT * FROM configuracion").catch(() => ({ result: [] }))
        ]);
        const diplomaturas = result?.result || result?.results || (Array.isArray(result) ? result : []);
        diplomaturas.forEach(d => { d.imagen_url = normalizeImgUrl(d.imagen_url); });

        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });

        res.render('diplomaturas', { diplomaturas, config: configMap, seoJsonLd: buildDiplomaturasJsonLd(diplomaturas) });
    } catch (err) {
        console.error('Error loading diplomaturas:', err);
        res.render('diplomaturas', { diplomaturas: [], config: {}, seoJsonLd: null });
    }
});

// GET /sobrenosotros — Nuestra Historia
router.get('/sobrenosotros', (req, res) => {
    res.render('sobrenosotros');
});

// GET /proyectosalumnos — Student Projects
router.get('/proyectosalumnos', async (req, res) => {
    try {
        const [projResult, testResult, configResult] = await Promise.all([
            query('SELECT * FROM student_projects ORDER BY year, order_index'),
            query('SELECT * FROM testimonios ORDER BY order_index').catch(() => ({ result: [] })),
            query("SELECT * FROM configuracion").catch(() => ({ result: [] }))
        ]);
        const projRows = projResult?.result || projResult?.results || (Array.isArray(projResult) ? projResult : []);
        const testimonios = testResult?.result || testResult?.results || (Array.isArray(testResult) ? testResult : []);

        const projects = { 1: [], 2: [], 3: [] };
        projRows.forEach((row) => {
            row.tech_tags_arr = [];
            try {
                row.tech_tags_arr = JSON.parse(row.tech_tags || '[]');
            } catch (e) { }
            if (projects[row.year]) projects[row.year].push(row);
        });

        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });

        res.render('proyectos', { projects, testimonios, config: configMap });
    } catch (err) {
        console.error('Error loading projects:', err);
        res.render('proyectos', { projects: { 1: [], 2: [], 3: [] }, testimonios: [], config: {} });
    }
});

// GET /servicios — Servicios tecnológicos integrales INCUYO
router.get('/servicios', async (req, res) => {
    try {
        const configResult = await query("SELECT * FROM configuracion").catch(() => ({ result: [] }));
        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });
        res.render('Servicios', { config: configMap });
    } catch (err) {
        console.error('Error loading servicios:', err);
        res.render('Servicios', { config: {} });
    }
});

// GET /sabermas
router.get('/sabermas', async (req, res) => {
    try {
        const [currResult, certResult, configResult] = await Promise.all([
            query('SELECT * FROM curriculum ORDER BY year, order_index'),
            query('SELECT * FROM certificaciones_laborales ORDER BY year, order_index').catch(() => ({ result: [] })),
            query("SELECT * FROM configuracion").catch(() => ({ result: [] }))
        ]);
        const currRows = currResult?.result || currResult?.results || (Array.isArray(currResult) ? currResult : []);
        const curriculum = { 1: [], 2: [], 3: [] };
        currRows.forEach((row) => {
            if (curriculum[row.year]) curriculum[row.year].push(row);
        });

        const certRows = certResult?.result || certResult?.results || (Array.isArray(certResult) ? certResult : []);
        const certificaciones = { 1: [], 2: [], 3: [] };
        certRows.forEach((row) => {
            if (certificaciones[row.year]) certificaciones[row.year].push(row);
        });

        const configRows = configResult?.result || configResult?.results || (Array.isArray(configResult) ? configResult : []);
        const configMap = {};
        configRows.forEach(r => { configMap[r.clave] = r.valor; });

        const seoJsonLd = {
            '@context': 'https://schema.org',
            '@type': 'Course',
            name: 'Tecnicatura Superior en Desarrollo de Software',
            description: 'Carrera oficial DGE/RES 6079 de 3 años con modalidad bimodal, Inteligencia Artificial integrada, certificaciones laborales y materias opcionales en Robótica y Programación de Videojuegos.',
            provider: {
                '@type': 'EducationalOrganization',
                name: 'Instituto de Estudios Superiores Nuevo Cuyo (INCUYO) PT-169',
                sameAs: SITE_URL,
            },
            educationalCredentialAwarded: 'Técnico Superior en Desarrollo de Software',
            timeToComplete: 'P3Y',
            teaches: ['Desarrollo de Software', 'Inteligencia Artificial', 'Robótica (Materia opcional)', 'Programación de Videojuegos (Materia opcional)'],
        };

        res.render('masinfo', { curriculum, certificaciones, config: configMap, becaVisible: isBecaVisible(configMap), seoJsonLd });
    } catch (err) {
        console.error('Error loading sabermas:', err);
        res.render('masinfo', { curriculum: { 1: [], 2: [], 3: [] }, certificaciones: { 1: [], 2: [], 3: [] }, config: {}, becaVisible: true, seoJsonLd: null });
    }
});

// Redirigir /masinfo.html y /talleres.html de forma permanente (301) por SEO
router.get('/masinfo.html', (req, res) => res.redirect(301, '/sabermas'));

let _sitemapCache = { xml: null, expiresAt: 0 };

function escapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// GET /sitemap.xml — Sitemap dinámico para buscadores
router.get('/sitemap.xml', async (req, res) => {
    try {
        const now = Date.now();
        if (_sitemapCache.xml && now < _sitemapCache.expiresAt) {
            res.type('application/xml').set('Cache-Control', 'public, max-age=900').send(_sitemapCache.xml);
            return;
        }

        const baseUrl = (process.env.SITE_URL || 'https://incuyo.edu.ar').replace(/\/+$/, '');
        const today = new Date().toISOString().split('T')[0];

        const staticUrls = [
            { loc: '/', changefreq: 'weekly', priority: '1.0' },
            { loc: '/sabermas', changefreq: 'monthly', priority: '0.9' },
            { loc: '/talleres', changefreq: 'weekly', priority: '0.9' },
            { loc: '/diplomaturas', changefreq: 'weekly', priority: '0.8' },
            { loc: '/servicios', changefreq: 'monthly', priority: '0.8' },
            { loc: '/proyectosalumnos', changefreq: 'monthly', priority: '0.7' },
            { loc: '/sobrenosotros', changefreq: 'yearly', priority: '0.6' },
        ];

        const xmlItems = staticUrls.map(u =>
            `  <url>\n` +
            `    <loc>${escapeXml(baseUrl + u.loc)}</loc>\n` +
            `    <lastmod>${today}</lastmod>\n` +
            `    <changefreq>${u.changefreq}</changefreq>\n` +
            `    <priority>${u.priority}</priority>\n` +
            `  </url>`
        ).join('\n');

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlItems}\n</urlset>\n`;
        _sitemapCache = { xml, expiresAt: now + 15 * 60 * 1000 };

        res.type('application/xml').set('Cache-Control', 'public, max-age=900').send(xml);
    } catch (err) {
        console.error('Error generating sitemap:', err);
        res.status(500).send('Error generating sitemap');
    }
});

// Proxy for Cloud Storage Images & Videos to bypass CORS, support Range seeking, and hide API KEY
router.get('/api/storage/files/:id', async (req, res) => {
    try {
        const fileId = req.params.id;
        const baseUrl = process.env.SPIDER_API_URL ? process.env.SPIDER_API_URL.replace(/\/+$/, '') : '';
        const spiderUrl = `${baseUrl}/storage/files/${fileId}`;
        const upstreamHeaders = { 'X-API-KEY': process.env.SPIDER_API_KEY };
        if (req.headers.range) upstreamHeaders.Range = req.headers.range;

        const response = await fetch(spiderUrl, {
            method: 'GET',
            headers: upstreamHeaders
        });

        if (!response.ok && response.status !== 206) {
            return res.status(response.status).send('Error fetching file');
        }

        res.status(response.status);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
            const val = response.headers.get(h);
            if (val) res.setHeader(h, val);
        }

        const { Readable } = require('stream');
        Readable.fromWeb(response.body).pipe(res);
    } catch (err) {
        console.error('Error proxying file:', err);
        res.status(500).send('Internal Server Error proxying file');
    }
});

// ─── LIVE CHAT — Solicitud de asistencia humana ───────────────────────────────

/**
 * POST /api/chat/request-human
 * Body: { history: [{role, content}], visitorKey?: string }
 * Crea (o retorna existente) una sesión de live chat y notifica a los admins.
 */
router.post('/api/chat/request-human', async (req, res) => {
    try {
        const { history = [], visitorKey } = req.body;

        // Si ya hay una clave, buscar sesión existente activa
        if (visitorKey) {
            const existing = await query(
                `SELECT id, status FROM chat_sessions WHERE session_key=? AND expires_at > NOW() AND status != 'closed'`,
                [visitorKey]
            );
            const rows = existing?.result || existing?.results || (Array.isArray(existing) ? existing : []);
            if (rows.length > 0) {
                return res.json({ ok: true, sessionKey: visitorKey, sessionId: rows[0].id, status: rows[0].status, alreadyExisted: true });
            }
        }

        // Crear nueva sesión
        const sessionId = uuidv4();
        const sessionKey = visitorKey || uuidv4();

        await query(
            `INSERT INTO chat_sessions (id, session_key, status, created_at, expires_at) VALUES (?, ?, 'waiting', NOW(), DATE_ADD(NOW(), INTERVAL 48 HOUR))`,
            [sessionId, sessionKey]
        );

        // Guardar el historial del bot como mensajes iniciales
        if (history.length > 0) {
            for (const msg of history) {
                const role = msg.role === 'user' ? 'user' : 'bot';
                const content = Array.isArray(msg.parts)
                    ? msg.parts.map(p => p.text || '').join('')
                    : (msg.content || '');
                if (content.trim()) {
                    await query(
                        `INSERT INTO chat_messages (session_id, role, content, created_at) VALUES (?, ?, ?, NOW())`,
                        [sessionId, role, content.substring(0, 4000)]
                    );
                }
            }
        }

        // Notificar admins por email (en background, sin bloquear respuesta)
        const histForEmail = history.map(m => ({
            role: m.role === 'user' ? 'user' : 'bot',
            content: Array.isArray(m.parts)
                ? m.parts.map(p => p.text || '').join('')
                : (m.content || '')
        })).filter(m => m.content.trim());

        sendAdminNotificationEmail(sessionId, histForEmail).catch(err =>
            console.error('Email error (non-fatal):', err.message)
        );

        console.log(`🙋 [LiveChat] Nueva sesión creada: ${sessionId}`);
        res.json({ ok: true, sessionKey, sessionId, status: 'waiting' });
    } catch (err) {
        console.error('❌ [LiveChat] Error en request-human:', err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

/**
 * GET /api/chat/session/:sessionKey/messages
 * Retorna todos los mensajes + estado de la sesión.
 * Usado por polling del usuario (cada 5s).
 */
router.get('/api/chat/session/:sessionKey/messages', async (req, res) => {
    try {
        const { sessionKey } = req.params;
        const { since } = req.query; // ID del último mensaje conocido

        const sessResult = await query(
            `SELECT id, status, admin_name, expires_at FROM chat_sessions WHERE session_key=? AND expires_at > NOW()`,
            [sessionKey]
        );
        const sessRows = sessResult?.result || sessResult?.results || (Array.isArray(sessResult) ? sessResult : []);

        if (!sessRows.length) {
            return res.json({ ok: false, expired: true, messages: [], status: 'closed' });
        }

        const session = sessRows[0];
        let msgQuery = `SELECT id, role, content, created_at FROM chat_messages WHERE session_id=?`;
        const params = [session.id];
        if (since) {
            msgQuery += ` AND id > ?`;
            params.push(parseInt(since));
        }
        msgQuery += ` ORDER BY id ASC`;

        const msgResult = await query(msgQuery, params);
        const messages = msgResult?.result || msgResult?.results || (Array.isArray(msgResult) ? msgResult : []);

        res.json({ ok: true, status: session.status, adminName: session.admin_name, messages });
    } catch (err) {
        console.error('❌ [LiveChat] Error en messages polling:', err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

/**
 * POST /api/chat/session/:sessionKey/send
 * Body: { content: string }
 * Usuario envía un mensaje (cuando el admin tiene el control).
 */
router.post('/api/chat/session/:sessionKey/send', async (req, res) => {
    try {
        const { sessionKey } = req.params;
        const { content } = req.body;

        if (!content || !content.trim()) {
            return res.status(400).json({ ok: false, error: 'content requerido' });
        }

        const sessResult = await query(
            `SELECT id, status FROM chat_sessions WHERE session_key=? AND expires_at > NOW() AND status='active'`,
            [sessionKey]
        );
        const sessRows = sessResult?.result || sessResult?.results || (Array.isArray(sessResult) ? sessResult : []);

        if (!sessRows.length) {
            return res.status(404).json({ ok: false, error: 'Sesión no encontrada o no activa' });
        }

        await query(
            `INSERT INTO chat_messages (session_id, role, content, created_at) VALUES (?, 'user', ?, NOW())`,
            [sessRows[0].id, content.substring(0, 4000)]
        );

        res.json({ ok: true });
    } catch (err) {
        console.error('❌ [LiveChat] Error en user send:', err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

// ─── SOLICITUD DE BECAS ──────────────────────────────────────────
router.post('/api/scholarships', async (req, res) => {
    try {
        const { first_name, last_name, email, phone, reason, age, high_school_finished, preferred_shifts } = req.body;
        
        if (!email) {
            return res.status(400).json({ ok: false, error: 'El correo electrónico es obligatorio' });
        }

        await query(
            `INSERT INTO scholarship_applications (first_name, last_name, email, phone, reason, age, high_school_finished, preferred_shifts, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW())`,
            [first_name || '', last_name || '', email, phone || '', reason || '', age || null, high_school_finished ? 1 : 0, preferred_shifts || '']
        );

        res.json({ ok: true });
    } catch (err) {
        console.error('❌ Error en scholarship submit:', err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

// ─── CONTACTO DE EMPRESAS (INCSTUDENTS) ──────────────────────────
router.post('/api/company-contact', async (req, res) => {
    try {
        const { company_name, contact_name, email, phone, service_type, message } = req.body;

        if (!company_name || !company_name.trim()) {
            return res.status(400).json({ ok: false, error: 'El nombre de la empresa es obligatorio' });
        }
        if (!contact_name || !contact_name.trim()) {
            return res.status(400).json({ ok: false, error: 'El nombre del contacto o referente es obligatorio' });
        }
        if (!email || !email.trim() || !email.includes('@')) {
            return res.status(400).json({ ok: false, error: 'Ingrese un correo electrónico válido' });
        }
        if (!message || !message.trim()) {
            return res.status(400).json({ ok: false, error: 'Por favor describa brevemente su necesidad o proyecto' });
        }

        const safeCompany = company_name.trim();
        const safeContact = contact_name.trim();
        const safeEmail = email.trim();
        const safePhone = (phone || '').trim();
        const safeService = (service_type || 'desarrollo_software').trim();
        const safeMessage = message.trim();

        await query(
            `INSERT INTO company_contacts (company_name, contact_name, email, phone, service_type, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())`,
            [safeCompany, safeContact, safeEmail, safePhone, safeService, safeMessage]
        );

        // Envío asincrónico del email para no demorar la respuesta del endpoint
        sendCompanyContactNotificationEmail({
            company_name: safeCompany,
            contact_name: safeContact,
            email: safeEmail,
            phone: safePhone,
            service_type: safeService,
            message: safeMessage
        }).catch(e => console.error('Error background email notification:', e));

        res.json({ ok: true, message: '¡Gracias por contactarnos! Un responsable de IncStudents se comunicará a la brevedad.' });
    } catch (err) {
        console.error('❌ Error en company-contact submit:', err);
        res.status(500).json({ ok: false, error: 'Error al enviar la solicitud. Por favor intente nuevamente.' });
    }
});

// ─── COMENTARIOS ALUMNOS (STUDENT REVIEWS) PÚBLICOS ────────────────────────
router.post('/api/reviews/upload-photo', photoUpload.single('photo'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ ok: false, error: 'No se envíó archivo' });

        const fileBuffer = fs.readFileSync(req.file.path);
        const uploaded = await uploadFile(fileBuffer, req.file.originalname, req.file.mimetype);
        fs.unlinkSync(req.file.path);

        // Devolver URL normalizada (proxy interno)
        const url = `/api/storage/files/${uploaded.id}`;
        res.json({ ok: true, url });
    } catch (err) {
        console.error('❌ Error subiendo foto de review:', err);
        // Si falla el cloud, intentar guardar localmente
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
            const localUrl = `/uploads/${req.file.filename}`;
            return res.json({ ok: true, url: localUrl });
        }
        res.status(500).json({ ok: false, error: err.message });
    }
});

router.post('/api/reviews', async (req, res) => {
    try {
        const { student_name, description, photo_url } = req.body;

        if (!student_name || !student_name.trim()) {
            return res.status(400).json({ ok: false, error: 'El nombre es obligatorio' });
        }
        if (!description || !description.trim()) {
            return res.status(400).json({ ok: false, error: 'La descripción es obligatoria' });
        }

        // Validar máx 230 palabras
        const wordCount = description.trim().split(/\s+/).filter(Boolean).length;
        if (wordCount > 230) {
            return res.status(400).json({ ok: false, error: 'La descripción no puede superar las 230 palabras' });
        }

        // Auto-crear la tabla si no existe todavía
        await ensureReviewsTable();

        await query(
            `INSERT INTO student_reviews (student_name, description, photo_url, status, created_at) VALUES (?, ?, ?, 'pending', NOW())`,
            [student_name.trim(), description.trim(), photo_url || null]
        );

        res.json({ ok: true });
    } catch (err) {
        console.error('❌ Error en review submit:', err);
        res.status(500).json({ ok: false, error: 'No se pudo guardar el comentario. Intentá de nuevo más tarde.' });
    }
});

async function ensureReviewsTable() {
    try {
        await query(`CREATE TABLE IF NOT EXISTS student_reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,
            student_name VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            photo_url TEXT,
            status VARCHAR(20) DEFAULT 'pending',
            created_at DATETIME DEFAULT NOW()
        )`);
    } catch (e) {
        // Si falla CREATE TABLE (ej. ya existe), ignorar
    }
}

module.exports = router;
