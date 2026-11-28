/**
 * Script para crear y poblar la tabla talleres en SpiderWeb DB
 * Ejecutar con: node create-talleres-table.js
 */
require('dotenv').config();
const { query } = require('./lib/spider');

const TALLER_ROBOTICA = {
    slug: 'robotica-educativa',
    badge_edad: '+10 años',
    badge_temporada: 'Verano: Dic · Ene · Feb',
    titulo: 'Taller de Robótica Educativa',
    subtitulo: '¡Aprendé a crear y programar tu propio robot desde cero con Arduino Uno!',
    destacado_texto: '¡Incluye certificado oficial y el Kit Robot 4WD en el precio! Te lo llevás a casa funcionando al finalizar el curso.',
    imagen_url: '/assets/img/taller-robotica.webp',
    niveles_json: JSON.stringify([
        { titulo: 'Nivel 1', rango: '10 a 13 años' },
        { titulo: 'Nivel 2', rango: '14 a 17 años' },
    ]),
    actividades_json: JSON.stringify([
        { icono: 'fas fa-robot', texto: 'Construir tu propio auto robot desde cero.' },
        { icono: 'fas fa-code', texto: 'Aprender a programar sus movimientos.' },
        { icono: 'fas fa-route', texto: 'Lograr que esquive obstáculos y siga líneas automáticamente.' },
        { icono: 'fas fa-lightbulb', texto: 'Resolver desafíos prácticos y poner a prueba tu creatividad.' },
    ]),
    modalidad_json: JSON.stringify([
        { icono: 'fas fa-calendar-check', texto: '2 clases semanales (1 ½ hs por clase).' },
        { icono: 'fas fa-clock', texto: 'Turnos: Mañana y Tarde.' },
        { icono: 'fas fa-users', texto: 'Cupos reducidos: grupos de 10 alumnos.' },
    ]),
    aranceles_json: JSON.stringify({
        inscripcion_label: 'Inscripción:',
        inscripcion_monto: '$45.000 ARS',
        inscripcion_detalle: '(noviembre).',
        cuotas_label: '3 cuotas mensuales de',
        cuotas_monto: '$78.000 ARS',
        cuotas_detalle: '(desde diciembre).',
        descuento: 'Descuento del 5% por familiares directos.',
    }),
    ubicacion: 'Rioja 612-614, Ciudad de Mendoza (Instituto de Estudios Superiores Nuevo Cuyo PT-169).',
    whatsapp_msg: '¡Hola! Me interesa recibir información e inscribirme en el Taller de Robótica Educativa.',
    destacado: 1,
    activo: 1,
    order_index: 1,
};

const TALLER_VIDEOJUEGOS = {
    slug: 'programacion-videojuegos',
    badge_edad: 'Adolescentes y Adultos',
    badge_temporada: 'Taller Práctico · 2 Niveles',
    titulo: 'Taller de Programación de Videojuegos',
    subtitulo: '¡Aprendé a diseñar y programar tus propios videojuegos 2D y 3D desde cero con lógica real de desarrollo!',
    destacado_texto: '¡Creá tu propio proyecto jugable desde cero con acompañamiento docente y certificado oficial de INCUYO!',
    imagen_url: '/assets/img/taller-videojuegos.webp',
    niveles_json: JSON.stringify([
        { titulo: 'Nivel Adolescentes', rango: '13 a 17 años' },
        { titulo: 'Nivel Adultos', rango: '+18 años' },
    ]),
    actividades_json: JSON.stringify([
        { icono: 'fas fa-gamepad', texto: 'Diseñar mecánicas de juego, personajes, niveles y físicas interactivas.' },
        { icono: 'fas fa-code', texto: 'Programar lógica, eventos, colisiones y sistemas de puntuación desde cero.' },
        { icono: 'fas fa-cubes', texto: 'Integrar animaciones, interfaces, audio y efectos visuales en 2D y 3D.' },
        { icono: 'fas fa-trophy', texto: 'Publicar tu propio prototipo jugable y resolver desafíos creativos.' },
    ]),
    modalidad_json: JSON.stringify([
        { icono: 'fas fa-laptop-code', texto: 'Clases 100% prácticas orientadas a proyectos.' },
        { icono: 'fas fa-layer-group', texto: '2 niveles diferenciados: Adolescentes y Adultos.' },
        { icono: 'fas fa-users', texto: 'Cupos reducidos para seguimiento personalizado.' },
    ]),
    aranceles_json: JSON.stringify({}),
    ubicacion: 'Rioja 612-614, Ciudad de Mendoza (Instituto de Estudios Superiores Nuevo Cuyo PT-169).',
    whatsapp_msg: '¡Hola! Me interesa recibir información sobre el Taller de Programación de Videojuegos (Adolescentes / Adultos).',
    destacado: 1,
    activo: 1,
    order_index: 2,
};

const TALLERES_SEED = [TALLER_ROBOTICA, TALLER_VIDEOJUEGOS];

async function main() {
    console.log('🔧 Creando tabla talleres en SpiderWeb DB...');
    try {
        await query(`CREATE TABLE IF NOT EXISTS talleres (
            id INT AUTO_INCREMENT PRIMARY KEY,
            slug VARCHAR(120) UNIQUE NOT NULL,
            badge_edad VARCHAR(80),
            badge_temporada VARCHAR(120),
            titulo VARCHAR(255) NOT NULL,
            subtitulo VARCHAR(255),
            destacado_texto TEXT,
            imagen_url TEXT,
            niveles_json TEXT,
            actividades_json TEXT,
            modalidad_json TEXT,
            aranceles_json TEXT,
            ubicacion TEXT,
            whatsapp_msg TEXT,
            destacado TINYINT(1) DEFAULT 1,
            activo TINYINT(1) DEFAULT 1,
            order_index INT DEFAULT 0
        )`);
        console.log('✅ Tabla talleres verificada/creada.');

        for (const taller of TALLERES_SEED) {
            const existing = await query('SELECT id, imagen_url FROM talleres WHERE slug=?', [taller.slug]);
            const rows = existing?.result || existing?.results || (Array.isArray(existing) ? existing : []);

            if (rows.length > 0) {
                if (taller.imagen_url && !rows[0].imagen_url) {
                    await query('UPDATE talleres SET imagen_url=? WHERE id=?', [taller.imagen_url, rows[0].id]);
                    console.log(`🖼️ Imagen actualizada para "${taller.slug}" (id=${rows[0].id}).`);
                } else {
                    console.log(`⏩ El taller "${taller.slug}" ya existe en SpiderDB (id=${rows[0].id}).`);
                }
            } else {
                await query(
                    `INSERT INTO talleres (
                        slug, badge_edad, badge_temporada, titulo, subtitulo, destacado_texto,
                        imagen_url, niveles_json, actividades_json, modalidad_json, aranceles_json,
                        ubicacion, whatsapp_msg, destacado, activo, order_index
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        taller.slug,
                        taller.badge_edad,
                        taller.badge_temporada,
                        taller.titulo,
                        taller.subtitulo,
                        taller.destacado_texto,
                        taller.imagen_url,
                        taller.niveles_json,
                        taller.actividades_json,
                        taller.modalidad_json,
                        taller.aranceles_json,
                        taller.ubicacion,
                        taller.whatsapp_msg,
                        taller.destacado,
                        taller.activo,
                        taller.order_index,
                    ]
                );
                console.log(`✅ Taller "${taller.titulo}" insertado correctamente.`);
            }
        }
        process.exit(0);
    } catch (err) {
        console.error('❌ Error inicializando talleres:', err.message);
        process.exit(1);
    }
}

main();
