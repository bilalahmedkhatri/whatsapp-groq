require('dotenv').config({ path: '.env' });

const { MongoClient, ServerApiVersion } = require('mongodb');

async function testMongoConnection() {
    const uri = process.env.MONGODB_URI;
    console.log(uri)
    if (!uri) {
        console.error('❌ MONGODB_URI not set');
        process.exit(1);
    }

    const client = new MongoClient(uri, {
        serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true }
    });

    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });
        console.log('✅ MongoDB ping successful - connection is healthy');
    } catch (err) {
        console.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    } finally {
        await client.close();
    }
}

// Run if file is executed directly
if (require.main === module) {
    testMongoConnection();
}

module.exports = { testMongoConnection };