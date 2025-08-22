// local.js
require('dotenv').config();

// Set up mock event for local testing
const mockEvent = {
  // Add any mock event data needed for testing
  requestContext: {
    identity: {
      sourceIp: '127.0.0.1'
    }
  },
  path: '/visit',
  httpMethod: 'GET',
  headers: {
    'User-Agent': 'Local Test'
  }
};

// Import and run the handler
const { handler } = require('./index');
handler(mockEvent)
  .then(response => console.log('Response:', JSON.stringify(response, null, 2)))
  .catch(error => console.error('Error:', error));
