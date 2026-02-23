const assert = require('assert');

// A simple thenable
const query = {
  then(resolve) {
    setTimeout(() => resolve(['doc1', 'doc2']), 10);
  }
};

async function getClaims() {
  return query; // returned without await
}

async function run() {
  try {
    const claims = await getClaims();
    console.log('claims is:', claims);
    console.log('Array?', Array.isArray(claims));
    assert(Array.isArray(claims));
  } catch (e) {
    console.error(e);
  }
}
run();
