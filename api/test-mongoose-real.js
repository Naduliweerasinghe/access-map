const mongoose = require('mongoose');
mongoose.connect('mongodb://127.0.0.1:27017/access-map-test').then(async () => {
    const TestModel = mongoose.model('Test2', new mongoose.Schema({ name: String }));
    await TestModel.create({ name: 'test' });

    async function getQuery() {
        return TestModel.find({});
    }

    const result = await getQuery();
    console.log('Is result array?', Array.isArray(result));
    console.log('Result type:', typeof result);
    process.exit(0);
}).catch(console.error);
