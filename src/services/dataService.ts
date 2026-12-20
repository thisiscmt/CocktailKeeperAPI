import fs from 'fs';
import path from 'path';
import { Auth, google } from 'googleapis';

import { BackupMetadata, User } from '../models/models.js';
import * as Constants from '../constants/constants.js';
import * as UserService from './userService.js';
import {SAMPLE_RECIPE_DATA_FILE} from '../constants/constants.js';

export const getServerBackup = (user: User): Promise<string> => {
    return new Promise((resolve, reject) => {
        const dataFilePath = path.join(process.cwd(), Constants.APP_DATA_DIRECTORY, user.id, Constants.COCKTAIL_DATA_FILE);

        fs.readFile(dataFilePath, { encoding: 'utf8' }, (error, data) => {
            if (error) {
                reject(error);
            }

            resolve(data);
        });
    });
};

export const createServerBackup = (user: User, cocktailDataJSON: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        const userPath = path.join(process.cwd(), Constants.APP_DATA_DIRECTORY, user.id);

        fs.mkdir(userPath, () => {
            const dataFilePath = path.join(userPath, Constants.COCKTAIL_DATA_FILE);

            fs.writeFile(dataFilePath, cocktailDataJSON, { encoding: 'utf8' }, (error) => {
                if (error) {
                    reject(error);
                }

                resolve();
            });
        });
    });
};

export const getServerBackupMetadata = (authHeader: string) => {
    const user = UserService.verifyUser(authHeader);

    if (user) {
        const dataFilePath = path.join(process.cwd(), Constants.APP_DATA_DIRECTORY, user.id, Constants.COCKTAIL_DATA_FILE);

        try {
            const stats = fs.statSync(dataFilePath);

            const backupMetadata: BackupMetadata = {
                id: stats.ino.toString(),
                name: Constants.COCKTAIL_DATA_FILE,
                modifiedTime: stats.mtime.toISOString(),
                size: stats.size.toString()
            };

            return backupMetadata;
        } catch (_error) {
            throw new Error(`Unable to find the backup file at ${dataFilePath}`, { cause: 'MissingFile' });
        }
    } else {
        throw new Error('Authentication failed', { cause: 'AuthFailed' });
    }
};

export const getGoogleBackupMetadata = async (authClient: Auth.OAuth2Client): Promise<BackupMetadata | undefined> => {
    const drive = google.drive({version: 'v3', auth: authClient });

    const result = await drive.files.list({
        q: `name='${Constants.COCKTAIL_DATA_FILE}' and trashed=false`,
        pageSize: 10,
        fields: 'files(id, name, modifiedTime, size)',
        spaces: 'drive'
    });

    if (result.data.files && result.data.files.length > 0) {
        return {
            id: result.data.files[0].id || '',
            name: result.data.files[0].name || '',
            size: result.data.files[0].size || '',
            modifiedTime: result.data.files[0].modifiedTime || ''
        }
    }

    return;
};

export const getSampleRecipes = (): Promise<string> => {
    return new Promise((resolve, reject) => {
        const dataFilePath = path.join(process.cwd(), Constants.APP_DATA_DIRECTORY, Constants.SAMPLE_RECIPE_DATA_FILE);

        fs.readFile(dataFilePath, { encoding: 'utf8' }, (error, data) => {
            if (error) {
                reject(error);
            }

            resolve(data);
        });
    });
};
