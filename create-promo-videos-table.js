/**
 * Script para crear y poblar la tabla promo_videos en SpiderWeb DB
 * Ejecutar con: node create-promo-videos-table.js
 */
require('dotenv').config();
const { query } = require('./lib/spider');

const PROMO_VIDEOS_SEED = [
    {
        titulo: 'Video promocional — Estudiá Programación en INCUYO',
        descripcion: 'Conocé INCUYO por dentro y descubrí cómo aprendés programación con IA.',
        video_mp4_url: '/promo-incuyo.mp4',
        video_webm_url: '/promo-incuyo.webm',
        poster_url: '/promo-incuyo-poster.webp',
        activo: 1,
        order_index: 1,
    },
];

async function main() {
    console.log('🎬 Creando tabla promo_videos en SpiderWeb DB...');
    try {
        await query(`CREATE TABLE IF NOT EXISTS promo_videos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            titulo VARCHAR(255) NOT NULL,
            descripcion TEXT,
            video_mp4_url TEXT,
            video_webm_url TEXT,
            poster_url TEXT,
            activo TINYINT(1) DEFAULT 1,
            order_index INT DEFAULT 0
        )`);
        console.log('✅ Tabla promo_videos verificada/creada.');

        const existing = await query('SELECT COUNT(*) as total FROM promo_videos');
        const rows = existing?.result || existing?.results || (Array.isArray(existing) ? existing : []);
        const count = Number(rows[0]?.total || 0);

        if (count === 0) {
            for (const v of PROMO_VIDEOS_SEED) {
                await query(
                    `INSERT INTO promo_videos (titulo, descripcion, video_mp4_url, video_webm_url, poster_url, activo, order_index)
                     VALUES (?, ?, ?, ?, ?, ${parseInt(v.activo, 10)}, ${parseInt(v.order_index, 10)})`,
                    [v.titulo, v.descripcion, v.video_mp4_url, v.video_webm_url, v.poster_url]
                );
                console.log(`✅ Video promocional "${v.titulo}" insertado.`);
            }
        } else {
            console.log(`⏩ La tabla promo_videos ya contiene ${count} registro(s).`);
        }
        process.exit(0);
    } catch (err) {
        console.error('❌ Error inicializando promo_videos:', err.message);
        process.exit(1);
    }
}

main();
