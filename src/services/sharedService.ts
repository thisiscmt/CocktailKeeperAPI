import * as winston from 'winston';

import * as Constants from '../constants/constants.js';

const { format, createLogger, transports } = winston;
const { timestamp: timestamp, combine: combine, errors: errors, json: json } = format;

export const getLogger = () => {
    if (process.env.NODE_ENV === 'development') {
        return createLogger({
            format: combine(timestamp(), errors({ stack: true }), json()),
            defaultMeta: { service: "ck-api" },
            transports: [
                new transports.Console(),
                new transports.File({ filename: Constants.LOG_FILE_NAME })
            ]
        });
    } else {
        return createLogger({
            format: combine(timestamp(), errors({ stack: true }), json()),
            defaultMeta: { service: "ck-api" },
            transports: [
                new transports.File({ filename: Constants.LOG_FILE_NAME })
            ]
        });
    }
};
