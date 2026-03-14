require('dotenv').config();

const fetch = require('node-fetch');
async function sendMessage() {
    const url = 'http://localhost:8080/send-message';

    const payload = {
        number: '923001882638',
        message: 'Hello from docker container.',
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        // 1. Check if the HTTP status is 200-299
        if (!response.ok) {
            const errorText = await response.text(); // Get server error message if available
            throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
        }

        // 2. Parse JSON
        const data = await response.json();
        console.log("Message sent successfully:", data);
        return data;

    } catch (error) {
        // 3. Catch network errors OR errors thrown above
        console.error('Fetch error:', error.message);
    }
}

sendMessage();
