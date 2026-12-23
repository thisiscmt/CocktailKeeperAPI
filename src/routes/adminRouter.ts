import express, { Request, Response } from 'express';
import path from 'path';
import { open, truncate } from 'node:fs/promises';

import authChecker from '../middleware/authChecker.js';
import * as Constants from '../constants/constants.js';

const adminRouter = express.Router();
adminRouter.use(authChecker);

adminRouter.get('/log', async (request: Request, response: Response) => {
    try {
        const page = request.query.page ? Number(request.query.page) : 1;
        const pageSize = request.query.pageSize ? Number(request.query.pageSize) : 20;
        const service = request.query.service ? request.query.service : '';
        const logFilePath = `${path.join(process.cwd(), Constants.LOG_FILE_NAME)}`;
        const file = await open(logFilePath);
        const startingLine = (page - 1) * pageSize;
        let logData = '';
        let lineNumber = 0;

        for await (const line of file.readLines()) {
            if (lineNumber < startingLine ) {
                lineNumber += 1;
                continue;
            }

            if (lineNumber > (startingLine + (pageSize - 1))) {
                break;
            }

            if (service && service !== 'all' && !line.includes(`"service":"${service}"`)) {
                continue;
            }

            logData += `${line},`;
            lineNumber += 1;
        }

        if (logData.endsWith(',')) {
            logData = logData.slice(0, -1);
        }

        response.status(200).send(`{"rows":[${logData}]}`);
    } catch (error) {
        console.log(error);
        response.status(500).send('Error retrieving log data');
    }
});

adminRouter.post('/log', async (request: Request, response: Response) => {
    try {
        const message = request.body.message ? request.body.message : 'The UI is logging a message.';
        const level = request.body.level ? request.body.level : 'error';

        /* eslint-disable @typescript-eslint/no-explicit-any */
        const logData: any = {};

        if (request.body.logData) {
            if (request.body.logData.stack) {
                logData.stack = request.body.logData.stack;
            }

            if (request.body.logData.metadata) {
                logData.metadata = request.body.logData.metadata;
            }
        }

        if (level === 'info') {
            request.app.locals.logger.info(message, { ...logData, service: 'ck-ui' });
        } else if (level === 'warn') {
            request.app.locals.logger.warn(message, { ...logData, service: 'ck-ui' });
        } else {
            request.app.locals.logger.error(message, { ...logData, service: 'ck-ui' });
        }

        response.status(201).send();
    } catch (error) {
        console.log(error);
    }
});

adminRouter.delete('/log', async (_request: Request, response: Response) => {
    try {
        await truncate(Constants.LOG_FILE_NAME, 0);
        response.status(204).send();
    } catch (error) {
        console.log(error);
        response.status(500).send('Error clearing log data');
    }
});

export default adminRouter;
