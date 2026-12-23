import express, {Request, Response} from 'express';
import { drive_v3, google } from 'googleapis';
import Schema$File = drive_v3.Schema$File;

import { DataProvider } from '../enums/enums.js';
import * as UserService from '../services/userService.js';
import * as DataService from '../services/dataService.js';
import * as Constants from '../constants/constants.js';

const cocktailRouter = express.Router();

cocktailRouter.get('/backup', async (request: Request, response: Response) => {
    try {
        const provider = request.query.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                const user = UserService.verifyUser(request.headers.authorization || '');

                if (user) {
                    const cocktailDataJSON = await DataService.getServerBackup(user);
                    response.status(200).send(cocktailDataJSON);
                } else {
                    request.app.locals.logger.error('Authentication failed', { metadata: request.headers.authorization });
                    response.status(401).send('Authentication failed');
                }

                break;
            }
            case DataProvider.GoogleDrive:
            {
                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    request.app.locals.logger.error(`Could not find an authentication client for ID '${authState}'`);
                    response.status(401).send('Authentication failed');

                    return;
                }

                const drive = google.drive({version: 'v3', auth: request.app.locals.googleAuthClients[authState] });
                const result = await DataService.getGoogleBackupMetadata(request.app.locals.googleAuthClients[authState]);

                if (result) {
                    const file = await drive.files.get({
                        fileId: result.id,
                        alt: 'media'  // Needed to actually return the content of the file
                    });

                    response.status(200).send(file.data);
                } else {
                    response.status(404).send('Backup file was not found');
                }

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                break;
        }
    } catch (error) {
        request.app.locals.logger.error(error);

        // TODO: If the file couldn't be found, include that message in the response
        response.status(500).send('Error retrieving cocktail data');
    }
});

cocktailRouter.post('/backup', async (request: Request, response: Response) => {
    try {
        const provider = request.body.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                const authHeader = request.headers.authorization || '';
                const user = UserService.verifyUser(authHeader);

                if (user) {
                    await DataService.createServerBackup(user, request.body.data);
                    const backupMetadata = DataService.getServerBackupMetadata(authHeader);

                    response.status(200).send(backupMetadata);
                } else {
                    response.status(401).send('Authentication failed');
                }

                break;
            }
            case DataProvider.GoogleDrive:
            {
                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    response.status(401).send('Authentication failed');
                    request.app.locals.logger.error(`Could not find an authentication client for ID '${authState}'`);

                    return;
                }

                const requestBody: Schema$File = { name: Constants.COCKTAIL_DATA_FILE };

                const media = {
                    mimeType: 'application/json',
                    body: request.body.data
                };

                const drive = google.drive({version: 'v3', auth: request.app.locals.googleAuthClients[authState] });
                const result = await DataService.getGoogleBackupMetadata(request.app.locals.googleAuthClients[authState]);

                if (result && result.id) {
                    await drive.files.update({
                        fileId: result.id,
                        fields: 'id',
                        requestBody,
                        media
                    });
                } else {
                    await drive.files.create({
                        fields: 'id',
                        requestBody,
                        media
                    });
                }

                const backupMetadata = await DataService.getGoogleBackupMetadata(request.app.locals.googleAuthClients[authState]);

                response.status(200).send(backupMetadata);

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                return;
        }
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error storing cocktail data');
    }
});

cocktailRouter.get('/backup/meta', async (request: Request, response: Response) => {
    try {
        const provider = request.query.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                try {
                    const result = DataService.getServerBackupMetadata(request.headers.authorization || '');
                    response.status(200).send(result);
                } catch (error) {
                    if (error instanceof Error) {
                        if (error.cause === 'AuthFailed') {
                            response.status(401).send(error.message);
                        } else if (error.cause === 'MissingFile') {
                            request.app.locals.logger.warn(error.message);
                            response.status(404).send('Backup file was not found');
                        }
                    }
                }

                break;
            }
            case DataProvider.GoogleDrive:
            {
                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    let msg: string;

                    if (authState) {
                        response.clearCookie(Constants.AUTH_STATE_COOKIE);
                        msg = `Could not find an authentication client for ID '${authState}'`;
                    } else {
                        msg = 'Missing authentication state cookie';
                    }

                    request.app.locals.logger.error(msg);
                    response.status(401).send('Authentication failed');

                    return;
                }

                const result = await DataService.getGoogleBackupMetadata(request.app.locals.googleAuthClients[authState]);

                if (result) {
                    response.status(200).send(result);
                } else {
                    response.status(404).send('Backup file was not found');
                }

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                break;
        }
    } catch (error) {
        request.app.locals.logger.error(error);

        if (error instanceof Error) {
            if (error.message === 'No refresh token is set.') {
                response.status(401).send('Authentication failed');
            }
        } else {
            response.status(500).send('Error retrieving metadata for cocktail data backup');
        }
    }
});

cocktailRouter.get('/samples', async (request: Request, response: Response) => {
    try {
        const cocktailDataJSON = await DataService.getSampleRecipes();

        response.status(200).send(cocktailDataJSON);
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error retrieving sample recipe data');
    }
});

export default cocktailRouter;
