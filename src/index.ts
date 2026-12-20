import http from 'http';
import dotenv from 'dotenv';

import app from './app.js';
import * as SharedService from './services/sharedService.js';

dotenv.config();

const port = process.env.PORT || 3060;

function onError(error: NodeJS.ErrnoException) {
    if (error.syscall !== 'listen') {
        logger.error(error);
        throw error;
    }

    const bind = typeof port === 'string'
        ? 'Pipe ' + port
        : 'Port ' + port;

    let exitProcess = false;

    switch (error.code) {
        case 'EACCES':
            logger.error(bind + ' requires elevated privileges');
            exitProcess = true;

            break;
        case 'EADDRINUSE':
            logger.error(bind + ' is already in use');
            exitProcess = true;

            break;
        default:
            logger.error(error);
            throw error;
    }

    if (exitProcess) {
        process.exit(1);
    }
}

const logger = SharedService.getLogger();

try {
    app.set('port', port);
    app.locals.logger = logger;

    // Map storing the auth tokens for users using the Google data provider
    app.locals.googleAuthClients = {};

    const server = http.createServer(app);
    server.listen(port);
    server.on('error', onError);

    logger.info(`Cocktail Keeper API has started on port ${port}`);
} catch(error) {
    logger.error('Error starting the API', error);
    process.exit(1);
}
