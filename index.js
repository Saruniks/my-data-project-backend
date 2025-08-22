const { DsqlSigner } = require("@aws-sdk/dsql-signer");
const { Client } = require('pg');

async function generateToken(hostname, region) {
    console.log('Generating token with:', { hostname, region });
    
    if (!hostname) {
        throw new Error('Database hostname is empty or undefined');
    }
    
    const signer = new DsqlSigner({
        hostname,
        region,
    });
    try {
        console.log('Calling getDbConnectAdminAuthToken()...');
        const token = await signer.getDbConnectAdminAuthToken();
        console.log('Token generated successfully (length):', token ? token.length : 0);
        console.log(`Token 0: ${token}`);
        return token;
    } catch (error) {
        console.error("Failed to generate token: ", error);
        // Log more details about the error
        if (error.stack) {
            console.error("Error stack:", error.stack);
        }
        throw error;
    }
}

async function connectToDatabase(endpoint, token) {
    const client = new Client({
        host: endpoint,
        port: '5432',
        database: 'postgres',
        user: 'admin',
        password: token,
        ssl: true
    });
    
    console.log('Attempting to connect to database...');
    try {
        await client.connect();
        console.log('Successfully connected to database!');
        return client;
    } catch (err) {
        console.error('Database connection error:', err.message);
        console.error('Full error object:', JSON.stringify(err, Object.getOwnPropertyNames(err)));
        throw err;
    }
}

exports.handler = async (event) => {
    console.log('Event:', JSON.stringify(event, null, 2));
    
    const databaseEndpoint = process.env.DATABASE_ENDPOINT;
    const region = 'us-east-1'; // Hardcoded as mentioned
    
    console.log('=== DEBUG INFO ===');
    console.log('Database Endpoint:', databaseEndpoint);
    console.log('Region:', region);
    console.log('Environment Variables:', JSON.stringify(process.env, (key, value) => 
        // Redact sensitive values but keep keys for debugging
        key === 'AWS_SECRET_ACCESS_KEY' || key === 'AWS_SESSION_TOKEN' ? '[REDACTED]' : value
    ));
    
    let dbResult = {};
    let client;
    
    // Validate environment variables
    if (!databaseEndpoint) {
        console.error('DATABASE_ENDPOINT environment variable is not set');
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'Configuration error',
                error: 'DATABASE_ENDPOINT environment variable is not set or empty'
            })
        };
    }
    
    try {
        const token = await generateToken(databaseEndpoint, region);
        client = await connectToDatabase(databaseEndpoint, token);
        
        // Check if record exists and create/increment it
        const counterId = 'visitor_counter';
        
        // Create table if it doesn't exist
        await client.query(`
            CREATE TABLE IF NOT EXISTS counters (
                id TEXT PRIMARY KEY,
                count INTEGER NOT NULL DEFAULT 0
            )
        `);
        
        // Upsert operation - insert if not exists, otherwise increment
        const result = await client.query(`
            INSERT INTO counters (id, count) 
            VALUES ($1, 1)
            ON CONFLICT (id) 
            DO UPDATE SET count = counters.count + 1
            RETURNING *
        `, [counterId]);
        
        const counter = result.rows[0];
        
        dbResult = {
            success: true,
            message: "Successfully updated counter",
            counter: counter
        };
    } catch (error) {
        dbResult = {
            success: false,
            message: "Failed to interact with database",
            error: error.message
        };
    } finally {
        if (client) {
            await client.end();
        }
    }
    
    return {
        statusCode: 200,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            message: 'Hello from Lambda!',
            timestamp: new Date().toISOString(),
            dbResult: dbResult,
            event: event
        })
    };
};