import fs from 'fs';
import path from 'path';
import express, {Request, Response} from 'express';
import { drive_v3, google } from 'googleapis';
import Schema$File = drive_v3.Schema$File;

import { DataProvider } from '../enums/enums.js';
import * as AuthService from '../services/userService.js';
import * as DataService from '../services/dataService.js';
import * as Constants from '../constants/constants.js';
import {BackupMetadata} from '../models/models';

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
                const authState = request.cookies[Constants.AUTH_STATE_COOKIE] || '';

                if (!request.app.locals.googleAuthClients[authState]) {
                    response.status(401).send('Authentication failed');
                    request.app.locals.logger.error(`Could not find an authentication client for ID '${authState}'`);

                    return;
                }

                const drive = google.drive({version: 'v3', auth: request.app.locals.googleAuthClients[authState] });
                let fileId: string;

                if (request.query.fileId) {
                    fileId = request.query.fileId as string;
                } else {
                    const result = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);

                    if (result.id) {
                        fileId = result.id;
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
        request.app.locals.logger.error(error);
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
                let backup = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);

                if (backup.id) {
                    await drive.files.update({
                        fileId: backup.id,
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

                backup = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);
                response.status(200).send(backup);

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
        const backupMetadata: BackupMetadata = {
            id: '',
            name: '',
            size: '',
            modifiedTime: ''
        };

        switch (provider) {
            case DataProvider.Server:
            {
                const user = AuthService.verifyUser(request.headers.authorization || '');

                if (user) {
                    const dataFilePath = path.join(process.cwd(), Constants.APP_DATA_DIRECTORY, user.id, Constants.COCKTAIL_DATA_FILE);

                    try {
                        const stats = fs.statSync(dataFilePath);

                        backupMetadata.name = Constants.COCKTAIL_DATA_FILE;
                        backupMetadata.size = stats.size.toString();
                        backupMetadata.modifiedTime = stats.mtime.toISOString();
                    } catch (error) {
                        request.app.locals.logger.warning(`Unable to find the backup file at ${dataFilePath}`, error);
                    }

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

                const result = await DataService.getBackupFromGoogle(request.app.locals.googleAuthClients[authState]);

                backupMetadata.id = result.id;
                backupMetadata.name = result.name;
                backupMetadata.size = result.size;
                backupMetadata.modifiedTime = result.modifiedTime;

                response.status(200).send(backupMetadata);

                break;
            }
            default:
                response.status(400).send('Unsupported provider specified');
                break;
        }
    } catch (error) {
        request.app.locals.logger.error(error);
        response.status(500).send('Error retrieving metadata for cocktail data backup');
    }
});

export default cocktailRouter;
