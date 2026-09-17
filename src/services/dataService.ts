import path from 'path';
import fs from 'fs';
import { Auth, google } from 'googleapis';

import { User } from '../models/models.js';
import * as Constants from '../constants/constants.js';

export const getServerBackup = (user: User): Promise<string> => {
    return new Promise((resolve, reject) => {
        const dataFilePath = path.join(process.cwd(), 'app_data', user.id, Constants.COCKTAIL_DATA_FILE);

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
        const userPath = path.join(process.cwd(), 'app_data', user.id);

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

export const getBackupFromGoogle = async (authClient: Auth.OAuth2Client) => {
    const drive = google.drive({version: 'v3', auth: authClient });

    const result = await drive.files.list({
        q: `name = '${Constants.COCKTAIL_DATA_FILE}'`,
        pageSize: 10,
        fields: 'files(id, name, modifiedTime)',
        spaces: 'appDataFolder'
    });

    return result.data;
};

// export const getGoogleAppFolder = async (drive: Drive): Promise<{ id: string, isNew: boolean }> => {
//     let folderId: string;
//     let isNew = false;
//
//     const result = await drive.files.list({
//         q: `name = '${Constants.COCKTAIL_DATA_FOLDER}'`,
//         pageSize: 10,
//         fields: 'files(id, name)',
//         spaces: 'appDataFolder'
//     });
//
//     if (result.data.files === undefined  || result.data.files?.length === 0) {
//         const folder = await drive.files.create({
//             requestBody: {
//                 name: Constants.COCKTAIL_DATA_FOLDER,
//                 mimeType: "application/vnd.google-apps.folder"
//             }
//         });
//
//         folderId = folder.data.id || '';
//         isNew = true;
//     } else {
//         const result = await drive.files.list({
//             spaces: 'appDataFolder',
//             fields: 'files(id, name)',
//             pageSize: 10
//         });
//
//
//         const folderContents = await drive.files.list({
//             q: `name = '${Constants.COCKTAIL_DATA_FILE}'`,
//             pageSize: 10,
//             fields: 'files(id, name)',
//
//             spaces: 'appDataFolder'
//         });
//
//
//         folderId = result.data.files[0].id || '';
//     }
//
//     return { id: folderId, isNew };
// };
