/**
 * INCUYO Web — Express Server
 */
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── View Engine ─────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ─── CSS Bundle (evita @import secuenciales en cascada) ───
const CSS_MODULES = [
    'variables.css', 'base.css', 'navbar.css', 'hero.css', 'components.css',
    'sections.css', 'animations.css', 'responsive.css', 'home.css',
    'diplomaturas.css', 'talleres.css', 'chatbot-widget.css', 'reviews.css',
];
let _cachedStyleCss = null;

function buildStyleCss() {
    if (_cachedStyleCss && process.env.NODE_ENV === 'production') return _cachedStyleCss;
    const css = CSS_MODULES
        .map(file => fs.readFileSync(path.join(__dirname, 'public/css/modules', file), 'utf8'))
        .join('\n');
    _cachedStyleCss = css;
    return css;
}

app.get('/css/style.css', (req, res) => {
    res.type('text/css').set('Cache-Control', 'public, max-age=604800').send(buildStyleCss());
});

// ─── Middleware ──────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public'), {
    maxAge: '7d',
    etag: true,
    setHeaders: (res, filePath) => {
        if (/\.(webp|png|jpe?g|ico|mp4|webm)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=2592000');
        }
    },
}));

app.use(session({
    secret: process.env.SESSION_SECRET || 'incuyo-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 },
}));

// ─── Routes ─────────────────────────────────────────
app.use('/', require('./routes/public'));
app.use('/admin', require('./routes/admin'));


// ─── Gemini Chatbot Proxy (módulo separado en lib/chatbot.js) ────────────────
const { handleChat } = require('./lib/chatbot');
app.post('/api/chat', handleChat);

// ─── Start Server ───────────────────────────────────
app.listen(PORT, async () => {
    console.log(`\n🚀 Instituto INCUYO Server running at http://localhost:${PORT}`);
    console.log(`📊 Admin Dashboard: http://localhost:${PORT}/admin`);
    console.log(`\nPress Ctrl+C to stop.\n`);

});

