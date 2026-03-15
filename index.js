// index.js
require('dotenv').config({ path: ['.env.local', '.env'] });

const { Client, RemoteAuth } = require('whatsapp-web.js');
const { MongoStore } = require('wwebjs-mongo');
const mongoose = require('mongoose');
const qrcode = require('qrcode-terminal');
const express = require('express');
const helmet = require('helmet');

const app = express();
const log = (msg) => console.log(`[${new Date().toISOString()}] ${msg}`);

app.use(helmet());
app.use(express.json({ limit: '1mb' }));

// ─── REQUEST LOGGER MIDDLEWARE ──────────────────────────────────────────────
app.use((req, res, next) => {
    const { method, url } = req;
    const body = method === 'POST' ? JSON.stringify(req.body) : '';
    log(`📩 INCOMING: ${method} ${url} ${body}`);
    res.on('finish', () => log(`📤 RESPONSE: ${method} ${url} -> Status: ${res.statusCode}`));
    next();
});
// ────────────────────────────────────────────────────────────────────────────

const port = process.env.PORT || 8080;
let clientReady = false;
let client = null;
let qrCount = 0; // Track how many times QR is shown (helps diagnose session restore failures)


async function initWhatsAppClient(store) {
    client = new Client({
        authStrategy: new RemoteAuth({
            store,
            backupSyncIntervalMs: 300000, // Sync to MongoDB every 5 minutes
            clientId: 'azeemlab-cloud-run-bot',
            dataPath: '/usr/src/app/.wwebjs_auth',
        }),
        puppeteer: {
            headless: true, // Use boolean true, not the string 'new'
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--single-process',
                '--disable-gpu',
                '--disable-extensions',
            ],
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium',
            timeout: 60000,
        },
    });

    // ─── Session Lifecycle Events ─────────────────────────────────────────
    client.on('remote_session_saved', () => {
        log('✅ Session saved to MongoDB (remote_session_saved)');
    });

    client.on('authenticated', () => {
        log('✅ Authenticated — session was restored from MongoDB or newly created');
        qrCount = 0; // Reset counter on successful auth
    });

    client.on('auth_failure', (msg) => {
        log(`❌ AUTH FAILURE: ${msg} — the saved session is invalid, a new QR scan is needed`);
        clientReady = false;
    });

    client.on('qr', (qr) => {
        qrCount++;
        log(`📱 QR CODE requested (attempt #${qrCount}). ${qrCount === 1 ? 'No valid session found in MongoDB — please scan.' : 'Previous scan may have timed out.'}`);
        qrcode.generate(qr, { small: true });
    });

    client.on('loading_screen', (percent, message) => {
        log(`⏳ Loading WhatsApp Web: ${percent}% — ${message}`);
    });

    client.on('ready', () => {
        log('✅ WhatsApp Client is READY — messages can be sent now');
        clientReady = true;
    });

    client.on('disconnected', (reason) => {
        log(`⚠️ Client disconnected: ${reason}`);
        clientReady = false;
    });
    // ─────────────────────────────────────────────────────────────────────

    await client.initialize();
    log('🚀 WhatsApp client initialized');
}


async function start() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000,
            retryWrites: true,
        });
        log('✅ MongoDB connected');

        const store = new MongoStore({ mongoose });

        await initWhatsAppClient(store);

        // ─── Health Check ─────────────────────────────────────────────────
        app.get('/', (req, res) => {
            res.json({
                status: 'running',
                ready: clientReady,
                qrScansRequested: qrCount,
                timestamp: new Date().toISOString(),
            });
        });

        // ─── Send Message ─────────────────────────────────────────────────
        app.post('/api/v1/azeemlab-send-msg-to-w8sapp', async (req, res) => {
            if (!clientReady || !client) {
                return res.status(503).json({ error: 'WhatsApp client not ready. Check QR code in container logs.' });
            }

            const { number, message } = req.body;

            if (!number || !message) {
                return res.status(400).json({ error: 'number and message are required' });
            }

            // Validate: country code + digits, no +, no spaces, 8-15 chars
            if (!/^\d{8,15}$/.test(number)) {
                return res.status(400).json({ error: 'Invalid number format. Use country code + digits only, e.g. 923001234567' });
            }

            try {
                // getNumberId() resolves the correct JID and avoids "No LID for user" errors
                const numberId = await client.getNumberId(number);

                if (!numberId) {
                    return res.status(404).json({ error: `Number ${number} is not registered on WhatsApp` });
                }

                const chatId = numberId._serialized;
                log(`📤 Sending message to ${chatId}`);

                const complete_message = `
                    *🚀 New Project Inquiry*
                    --------------------------------
                    *👤 Name:* ${body.name}
                    *📧 Email:* ${body.email}
                    *📞 Phone:* ${body.phone || 'Not provided'}
                    *💼 Project:* ${body.projectType}

                    *📝 Message:*
                    ${body.message}
                    --------------------------------
                    _Sent from Website Contact Form_
                    `.trim();

                // await client.sendMessage(chatId, message);
                await client.sendMessage(chatId, complete_message);
                res.json({ success: true, to: chatId, timestamp: new Date().toISOString() });
            } catch (err) {
                log(`❌ Send error: ${err.message}`);
                res.status(500).json({ error: err.message });
            }
        });
        // ─────────────────────────────────────────────────────────────────

        app.listen(port, () => log(`✅ Server listening on port ${port}`));

    } catch (err) {
        log(`❌ Fatal startup error: ${err.message}`);
        process.exit(1);
    }
}


// ─── Graceful Shutdown ────────────────────────────────────────────────────────
const shutdown = async () => {
    log('🛑 Shutting down gracefully...');
    if (client) await client.destroy().catch(() => { });
    await mongoose.disconnect().catch(() => { });
    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('unhandledRejection', (reason) => log(`❌ Unhandled Rejection: ${reason}`));
process.on('uncaughtException', (err) => {
    log(`💥 Uncaught Exception: ${err.message}`);
    process.exit(1);
});
// ─────────────────────────────────────────────────────────────────────────────

start();