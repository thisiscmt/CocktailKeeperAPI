import express, { Request, Response } from 'express';

const authRouter = express.Router();

authRouter.get('/google', async (request: Request, response: Response) => {
    try {
        const url = request.app.locals.googleAuthClient.generateAuthUrl({
            access_type: 'offline',
            scope: [
                'https://www.googleapis.com/auth/drive.appdata',
                'https://www.googleapis.com/auth/drive.appfolder',
                'https://www.googleapis.com/auth/drive.file'  // The File scope is needed to create even app-related files, otherwise you will get a 403
            ],
            include_granted_scopes: true,
            state: request.query.state
        });

        response.redirect(url);
    } catch (_error) {
        response.status(500).send('Error authenticating Google account');
    }
});

authRouter.post('/google/token', async (request: Request, response: Response) => {
    try {
        const { tokens } = await request.app.locals.googleAuthClient.getToken({ code: request.body.code });
        request.app.locals.googleAuthClient.setCredentials(tokens);

        response.send().status(200);
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error obtaining access to Google account');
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
