require('dotenv').config();
const { handler } = require('./index');

// Mock event for testing locally
const mockEvent = {
  version: "2.0",
  routeKey: "$default",
  rawPath: "/"
};

// Execute the handler
async function runLocal() {
  try {
    console.log('Starting local execution...');
    const response = await handler(mockEvent);
    console.log('Response:', JSON.stringify(response, null, 2));
  } catch (error) {
    console.error('Execution failed:', error);
  }
}

runLocal();
