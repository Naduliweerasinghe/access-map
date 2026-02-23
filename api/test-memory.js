const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function debugAsyncReturn() {
    const TestModel = mongoose.model('Test3', new mongoose.Schema({ name: String }));
    await TestModel.create({ name: 'test' });
    
    // Simulating exactly what getPendingClaims did
    async function getPendingClaims() {
        return TestModel.find({});
    }

    const claims = await getPendingClaims();
    console.log('Array?', Array.isArray(claims));
    if (!Array.isArray(claims)) {
        console.log('Constructor name:', claims.constructor.name);
    }
}

async function run() {
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);

    try {
        await debugAsyncReturn();
    } catch(e) {
        console.error('Error:', e);
    } finally {
        await mongoose.disconnect();
        await mongod.stop();
    }
}

run();
