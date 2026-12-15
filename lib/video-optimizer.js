/**
 * Video Optimizer — Compresses uploaded promo videos to web-ready MP4 (+faststart)
 * and extracts a WebP poster frame using ffmpeg.
 */
const { execFile } = require('child_process');
const { promisify } = require('util');
const path = require('path');
const fs = require('fs');

const execFileAsync = promisify(execFile);

async function runFfmpeg(args) {
    await execFileAsync('ffmpeg', args, { timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
}

/**
 * Optimizes an uploaded video file into `<base>-opt.mp4` and `<base>-poster.webp`.
 * Falls back to the original file if ffmpeg is unavailable or fails.
 *
 * @param {string} inputPath Absolute path to the uploaded video file
 * @param {string} outputDir Directory inside `public/uploads`
 * @returns {Promise<{ mp4Url: string, posterUrl: string, optimized: boolean }>}
 */
async function optimizePromoVideo(inputPath, outputDir) {
    const ext = path.extname(inputPath);
    const baseName = path.basename(inputPath, ext);
    const optFilename = `${baseName}-opt.mp4`;
    const posterFilename = `${baseName}-poster.webp`;
    const optPath = path.join(outputDir, optFilename);
    const posterPath = path.join(outputDir, posterFilename);

    try {
        await runFfmpeg([
            '-y',
            '-i', inputPath,
            '-vf', "scale='min(720,iw)':-2",
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '26',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            '-c:a', 'aac',
            '-b:a', '96k',
            optPath,
        ]);

        // Extract poster frame at 0.5s (fallback to frame 0 for ultra-short clips)
        let posterCreated = false;
        try {
            await runFfmpeg([
                '-y',
                '-ss', '00:00:00.5',
                '-i', optPath,
                '-frames:v', '1',
                '-vf', "scale='min(720,iw)':-2",
                '-c:v', 'libwebp',
                '-quality', '80',
                posterPath,
            ]);
            posterCreated = fs.existsSync(posterPath) && fs.statSync(posterPath).size > 0;
        } catch (_) {
            posterCreated = false;
        }

        if (!posterCreated) {
            try {
                await runFfmpeg([
                    '-y',
                    '-i', optPath,
                    '-frames:v', '1',
                    '-vf', "scale='min(720,iw)':-2",
                    '-c:v', 'libwebp',
                    '-quality', '80',
                    posterPath,
                ]);
                posterCreated = fs.existsSync(posterPath) && fs.statSync(posterPath).size > 0;
            } catch (_) {
                posterCreated = false;
            }
        }

        if (fs.existsSync(optPath) && fs.statSync(optPath).size > 0) {
            if (inputPath !== optPath && fs.existsSync(inputPath)) {
                fs.unlink(inputPath, () => {});
            }
            return {
                mp4Url: `/uploads/${optFilename}`,
                posterUrl: posterCreated ? `/uploads/${posterFilename}` : '',
                optimized: true,
            };
        }
    } catch (err) {
        console.error('[VideoOptimizer] ffmpeg fallback to original file:', err.message);
        if (fs.existsSync(optPath)) fs.unlink(optPath, () => {});
        if (fs.existsSync(posterPath)) fs.unlink(posterPath, () => {});
    }

    return {
        mp4Url: `/uploads/${path.basename(inputPath)}`,
        posterUrl: '',
        optimized: false,
    };
}

module.exports = { optimizePromoVideo };
