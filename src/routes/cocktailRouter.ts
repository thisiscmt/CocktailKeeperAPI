import express, {Request, Response} from 'express';
import { drive_v3, google } from 'googleapis';
import Schema$File = drive_v3.Schema$File;

import { DataProvider } from '../enums/enums.js';
import * as AuthService from '../services/userService.js';
import * as DataService from '../services/dataService.js';
import * as Constants from '../constants/constants.js';

const cocktailRouter = express.Router();

cocktailRouter.get('/backup', async (request: Request, response: Response) => {
    try {
        const provider = request.query.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                const user = AuthService.verifyUser(request.headers.authorization || '');

                if (user) {
                    const cocktailDataJSON = await DataService.getServerBackup(user);
                    response.status(200).send(cocktailDataJSON);
                } else {
                    response.status(401).send('Authentication failed');
                }

                break;
            }
            case DataProvider.GoogleDrive:
            {
                // if (request.cookies[Constants.AUTH_STATE_COOKIE] === undefined) {
                //     response.status(400).send('Missing state parameter');
                //     return;
                // }

                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    response.status(401).send('Could not find Google authentication client');
                    return;
                }

                const drive = google.drive({version: 'v3', auth: request.app.locals.googleAuthClients[authState] });
                let fileId: string;

                if (request.query.fileId) {
                    fileId = request.query.fileId as string;
                } else {
                    const result = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);

                    if (result.files !== undefined && result.files.length > 0 && result.files[0].id) {
                        fileId = result.files[0].id;
                    } else {
                        response.status(404).send('Unable to find current backup');
                        return;
                    }
                }

                const file = await drive.files.export({
                    fileId,
                    mimeType: 'application/json'
                });

                response.status(200).send(file.data);

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                break;
        }
    } catch (error) {
        // TODO: Log this somewhere
        console.log(error);

        response.status(500).send('Error retrieving cocktail data');
    }
});

cocktailRouter.post('/backup', async (request: Request, response: Response) => {
    try {
        const provider = request.body.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                const user = AuthService.verifyUser(request.headers.authorization || '');

                if (user) {
                    await DataService.createServerBackup(user, request.body.data);
                    response.status(200).send();
                } else {
                    response.status(401).send('Authentication failed');
                }

                break;
            }
            case DataProvider.GoogleDrive:
            {
                // if (request.cookies[Constants.AUTH_STATE_COOKIE] === undefined) {
                //     response.status(400).send('Missing state parameter');
                //     return;
                // }

                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    response.status(401).send('Could not find Google authentication client');
                    return;
                }

                const requestBody: Schema$File = { name: Constants.COCKTAIL_DATA_FILE };

                const media = {
                    mimeType: 'application/json',
                    body: request.body.data
                };

                const drive = google.drive({version: 'v3', auth: request.app.locals.googleAuthClients[authState] });
                let backup = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);

                if (backup.files !== undefined && backup.files.length > 0 && backup.files[0].id) {
                    await drive.files.update({
                        fileId: backup.files[0].id,
                        fields: 'id',
                        requestBody,
                        media
                    });
                } else {
                    // TODO: Add support for a dedicated folder for the backup
                    // requestBody.parents = ['appDataFolder'];

                    await drive.files.create({
                        fields: 'id',
                        requestBody,
                        media
                    });

                    backup = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);
                }

                response.status(200).send(backup);

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                return;
        }
    } catch (error) {
        // TODO: Log this somewhere
        console.log(error);

        response.status(500).send('Error storing cocktail data');
    }
});

cocktailRouter.get('/backup/meta', async (request: Request, response: Response) => {
    try {
        const provider = request.query.provider || '';

        switch (provider) {
            case DataProvider.Server:
            {
                // TODO: Send metadata for the backup file
                response.status(200).send({});

                break;
            }
            case DataProvider.GoogleDrive:
            {
                // if (request.cookies[Constants.AUTH_STATE_COOKIE] === undefined) {
                //     response.status(400).send('Missing state parameter');
                //     return;
                // }

                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    response.status(401).send('Could not find Google authentication client');
                    return;
                }

                const result = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);
                response.status(200).send(result);

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                break;
        }
    } catch (error) {
        // TODO: Log this somewhere
        console.log(error);

        response.status(500).send('Error retrieving metadata for cocktail data backup');
    }
});

export default cocktailRouter;
