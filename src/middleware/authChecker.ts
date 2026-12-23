import { NextFunction, Request, Response } from 'express';

import * as UserService from '../services/userService.js';

const authChecker = async (request: Request, response: Response, next: NextFunction) => {
    try {
        const user = UserService.verifyUser(request.headers.authorization || '');

        if (user === undefined || (user && user.role !== 'Admin')) {
            request.app.locals.logger.error('Authentication failed', { metadata: request.headers.authorization });
            return response.status(401).send('Authentication failed');
        }
    } catch (error) {
        request.app.locals.logger.error(error);
        return response.status(500).send('An unexpected error occurred')
    }

    next();
};

export default authChecker;
