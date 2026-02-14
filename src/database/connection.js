import { Client } from 'pg';
import { environmentVariablesConfig } from '../config/appConfig.js';
import { logger } from '../helpers/logger.js';

const con = new Client({
	host: environmentVariablesConfig.dbhost,
	user: environmentVariablesConfig.dbuser,
	port: environmentVariablesConfig.dbport,
	password: environmentVariablesConfig.dbpass,
	database: environmentVariablesConfig.database,
});

export const connectDB = async () => {
	try {
		await con.connect();
		logger.info('Database connection successful');
	} catch (err) {
		logger.error({ err }, 'Database connection failed');
		throw err;
	}
};


export default con;