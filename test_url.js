// test_url.js — WhatsApp Bot API Test Client
// Usage:
//   node test_url.js                              → sends test message
//   node test_url.js status                       → checks bot health
//   node test_url.js send 923001234567 "Hi there" → send to specific number
//
// Run inside the container:
//   docker exec whatsapp-bot-api node test_url.js status

require('dotenv').config();

const BASE_URL = process.env.BOT_API_URL || 'http://localhost:8080';

// ─── Helper ────────────────────────────────────────────────────────────────
async function request(method, path, body = null) {
    const fetch = (await import('node-fetch')).default;
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`${BASE_URL}${path}`, opts);
    const data = await res.json().catch(() => ({ raw: res.statusText }));
    return { status: res.status, ok: res.ok, data };
}
// ──────────────────────────────────────────────────────────────────────────

async function checkStatus() {
    console.log(`\n🔍 Checking bot status at ${BASE_URL}/ ...\n`);
    try {
        const { status, data } = await request('GET', '/');
        console.log(`HTTP ${status}`);
        console.log(JSON.stringify(data, null, 2));

        if (!data.ready) {
            console.log('\n⚠️  Bot is NOT ready yet.');
            if (data.qrScansRequested > 0) {
                console.log(`   QR code has been shown ${data.qrScansRequested} time(s).`);
                console.log('   → Check the container logs and scan the QR code:');
                console.log('     docker logs --follow whatsapp-bot-api');
            } else {
                console.log('   → Still initializing (this can take up to 60 seconds).');
            }
        } else {
            console.log('\n✅ Bot is READY! You can send messages now.');
        }
    } catch (err) {
        console.error('❌ Cannot reach bot:', err.message);
        console.error('   Is the container running? Try: docker ps');
    }
}

async function sendMessage(number, message) {
    console.log(`\n📤 Sending message to ${number}...\n`);
    try {
        const { status, ok, data } = await request('POST', '/send-message', { number, message });
        if (ok) {
            console.log(`✅ Message sent! (HTTP ${status})`);
            console.log(JSON.stringify(data, null, 2));
        } else {
            console.error(`❌ Failed (HTTP ${status})`);
            console.error(JSON.stringify(data, null, 2));

            if (status === 503) {
                console.error('\n  → Bot is not ready. Scan the QR code first:');
                console.error('    docker logs --follow whatsapp-bot-api');
            } else if (status === 404) {
                console.error(`\n  → Number ${number} is not on WhatsApp.`);
            } else if (status === 400) {
                console.error('\n  → Invalid input. Use: node test_url.js send <number> "<message>"');
                console.error('    Number must be digits only with country code, e.g. 923001234567');
            }
        }
    } catch (err) {
        console.error('❌ Network error:', err.message);
    }
}

// ─── Main ──────────────────────────────────────────────────────────────────
async function main() {
    const args = process.argv.slice(2);
    const cmd = args[0] || 'send';

    if (cmd === 'status') {
        await checkStatus();

    } else if (cmd === 'send') {
        const number = args[1] || '923001882638';   // default test number
        const message = args[2] || 'Hello from the WhatsApp Bot! 🤖';
        await sendMessage(number, message);

    } else {
        // Default: run status check then send test message
        await checkStatus();
        console.log('\n--- Now attempting to send a test message ---');
        await sendMessage('923001882638', 'Hello from docker container. 🚀');
    }
}

main();
