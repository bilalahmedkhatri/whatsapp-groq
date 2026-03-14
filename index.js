// index.js
require('dotenv').config({ path: ['.env.local', '.env'] });

const { Client, RemoteAuth } = require('whatsapp-web.js');
const { MongoStore } = require('wwebjs-mongo');
const mongoose = require('mongoose');
const qrcode = require('qrcode-terminal');
const express = require('express');
const helmet = require('helmet');
const path = require('path');


const app = express();
const log = (msg) => console.log(`[${new Date().toISOString()}] ${msg}`);

app.use(helmet());                    // Security headers
app.use(express.json({ limit: '1mb' }));

// ─── REQUEST LOGGER MIDDLEWARE ──────────────────────────────────
app.use((req, res, next) => {
    const { method, url } = req;
    const body = method === 'POST' ? JSON.stringify(req.body) : '';
    log(`📩 INCOMING: ${method} ${url} ${body}`);

    // Log when the response is finished
    res.on('finish', () => {
        log(`📤 RESPONSE: ${method} ${url} -> Status: ${res.statusCode}`);
    });
    next();
});
// ────────────────────────────────────────────────────────────────


const port = process.env.PORT || 8080;
let clientReady = false;
let client = null;


async function start() {
    try {
        // MongoDB connection with better error handling
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 5000,
            retryWrites: true
        });
        log('✅ MongoDB connected');

        const store = new MongoStore({ mongoose });

        client = new Client({
            authStrategy: new RemoteAuth({
                store,
                backupSyncIntervalMs: 300000,
                clientId: 'azeemlab-cloud-run-bot', // optional but recommended
                dataPath: '.wwebjs_auth',
            }),
            puppeteer: {
                headless: 'new',
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--single-process',
                    '--disable-gpu',
                    '--disable-extensions'
                ],
                executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium',
                timeout: 60000
            }
        });

        client.on('remote_session_saved', () => {
            log('✅ Remote session saved in MongoDB');
        });

        client.on('authenticated', () => {
            log('✅ Authenticated: session restored, or newly created');
        });

        client.on('auth_failure', (msg) => {
            log(`❌ AUTH FAILURE: ${msg}. You may need to scan the QR code again.`);
        });

        client.on('qr', (qr) => {
            log('📱 SCAN THIS QR CODE:');
            qrcode.generate(qr, { small: true });
        });

        client.on('ready', () => {
            log('✅ WhatsApp Client is ready!');
            clientReady = true;
        });

        client.on('auth_failure', (msg) => {
            log(`❌ Auth failure: ${msg}`);
            clientReady = false;
        });

        client.on('disconnected', (reason) => {
            log(`⚠️ Client disconnected: ${reason}`);
            clientReady = false;
        });

        await client.initialize();
        log('🚀 WhatsApp client initialized');

        // ─── Health check ──────────────────────────────────────────────
        app.get('/', (req, res) => {
            res.json({ status: 'running', ready: clientReady, timestamp: new Date().toISOString() });
        });

        // ─── Send Message (with validation + logging) ──────────────────
        app.post('/send-message', async (req, res) => {
            if (!clientReady || !client) {
                return res.status(503).json({ error: 'WhatsApp client not ready' });
            }

            const { number, message } = req.body;

            if (!number || !message) {
                return res.status(400).json({ error: 'number and message are required' });
            }

            // Basic phone validation (country code + digits)
            if (!/^\d{8,15}$/.test(number)) {
                return res.status(400).json({ error: 'Invalid number format (use country code + number, no + or spaces)' });
            }

            try {
                const chatId = number.includes('@c.us') ? number : `${number}@c.us`;
                log(`📤 Sending message to ${chatId}`);

                await client.sendMessage(chatId, message);
                res.json({ success: true, to: chatId, timestamp: new Date().toISOString() });
            } catch (err) {
                log(`❌ Send error: ${err.message}`);
                res.status(500).json({ error: err.message });
            }
        });

        app.listen(port, () => {
            log(`✅ Server listening on port ${port}`);
        });

    } catch (err) {
        log(`❌ Fatal startup error: ${err.message}`);
        process.exit(1);
    }
}

// Graceful shutdown
const shutdown = async () => {
    log('🛑 Shutting down...');
    if (client) await client.destroy().catch(() => { });
    await mongoose.disconnect().catch(() => { });
    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('unhandledRejection', (reason) => {
    log(`❌ Unhandled Rejection: ${reason}`);
});
process.on('uncaughtException', (err) => {
    log(`💥 Uncaught Exception: ${err.message}`);
    process.exit(1);
});

start();