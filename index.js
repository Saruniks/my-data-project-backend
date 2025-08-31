const { DsqlSigner } = require("@aws-sdk/dsql-signer");
const { Client } = require('pg');

/**
 * Generates an authentication token for Aurora DSQL
 */
async function generateToken(hostname, region) {
    if (!hostname) {
        throw new Error('Database hostname is empty or undefined');
    }
    
    const signer = new DsqlSigner({
        hostname,
        region,
    });
    
    try {
        return await signer.getDbConnectAdminAuthToken();
    } catch (error) {
        console.error("Failed to generate token:", error);
        throw error;
    }
}

/**
 * Connects to Aurora DSQL database using token authentication
 */
async function connectToDatabase(endpoint, token) {
    const client = new Client({
        host: endpoint,
        port: 5432,
        database: 'postgres',
        user: 'admin',
        password: token,
        ssl: true
    });
    
    await client.connect();
    return client;
}

/**
 * Lambda handler function
 */
exports.handler = async (event) => {
    const databaseEndpoint = process.env.DATABASE_ENDPOINT;
    const region = process.env.AWS_REGION || 'us-east-1';
    let dbResult = {};
    let client;
    
    // Validate environment variables
    if (!databaseEndpoint) {
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'Configuration error',
                error: 'DATABASE_ENDPOINT environment variable is not set'
            })
        };
    }
    
    try {
        const token = await generateToken(databaseEndpoint, region);
        client = await connectToDatabase(databaseEndpoint, token);
        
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
        `, ['visitor_counter']);
        
        dbResult = {
            success: true,
            counter: result.rows[0]
        };
    } catch (error) {
        console.error('Operation failed:', error);
        dbResult = {
            success: false,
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
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            message: 'Hello from Lambda!',
            timestamp: new Date().toISOString(),
            dbResult
        })
    };
};