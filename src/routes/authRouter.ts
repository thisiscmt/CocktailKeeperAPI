import express, {Request, Response} from 'express';
import google from 'googleapis';

import * as Constants from '../constants/constants.js'

const authRouter = express.Router();

authRouter.get('/google', async (request: Request, response: Response) => {
    try {
        if (request.query.state === undefined || typeof request.query.state !== 'string') {
            response.status(400).send('Missing or invalid state parameter');
            return;
        }

        const authState = request.query.state as string;

        request.app.locals.googleAuthClients[authState] = new google.Auth.OAuth2Client({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            redirectUri: process.env.OAUTH_REDIRECT_URL
        });

        // The 'drive.file' scope is considered non-sensitive and allows enough access to read/write Cocktail Keeper backups
        const url = request.app.locals.googleAuthClients[authState].generateAuthUrl({
            access_type: 'offline',
            scope: ['https://www.googleapis.com/auth/drive.file'],
            include_granted_scopes: true,
            state: request.query.state
        });

        response.redirect(url);
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error authenticating Google account');
    }
});

authRouter.post('/google/token', async (request: Request, response: Response) => {
    try {
        if (request.body.state === undefined) {
            response.status(400).send('Missing state parameter');
            return;
        }

        const authState = request.body.state;

        if (!request.app.locals.googleAuthClients[authState]) {
            request.app.locals.googleAuthClients[authState] = new google.Auth.OAuth2Client({
                clientId: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                redirectUri: process.env.OAUTH_REDIRECT_URL
            });
        }

        const { tokens } = await request.app.locals.googleAuthClients[authState].getToken({ code: request.body.code });
        request.app.locals.googleAuthClients[authState].setCredentials(tokens);

        response.cookie(Constants.AUTH_STATE_COOKIE, authState, {
            secure: process.env.NODE_ENV === 'production',
            domain: process.env.NODE_ENV === 'production' ? '.cmtybur.com' : undefined,
            maxAge: 15552000000,  // 180 days
            httpOnly: false,
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
        });

        response.status(200).send();
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error authenticating a Google account');
    }
});

authRouter.post('/google/logout', async (request: Request, response: Response) => {
    try {
        const authState = request.cookies[Constants.AUTH_STATE_COOKIE];
        const authClient = request.app.locals.googleAuthClients[authState] as google.Auth.OAuth2Client;

        response.clearCookie(Constants.AUTH_STATE_COOKIE, {
            secure: process.env.NODE_ENV === 'production',
            domain: process.env.NODE_ENV === 'production' ? '.cmtybur.com' : undefined,
            maxAge: 0,
            httpOnly: false,
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
        });

        if (authClient) {
            if (authClient.credentials && authClient.credentials.access_token) {
                authClient.revokeToken(authClient.credentials.access_token);
            }

            delete request.app.locals.googleAuthClients[authState];
        }

        response.status(204).send();
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error logging out a Google account');
    }
});

authRouter.post('/google/refresh', async (request: Request, response: Response) => {
    try {
        // TODO
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error refreshing Google access');
    }
});

export default authRouter;
