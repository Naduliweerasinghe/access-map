const mongoose = require('mongoose');

// Mongoose query mock using primitive thenable
const query = {
  then: (resolve, reject) => {
    resolve([ { _id: "1" } ]);
  }
};

async function test() {
  return query;
}

async function run() {
  const result = await test();
  console.log('Result is array?', Array.isArray(result));
}

run();
