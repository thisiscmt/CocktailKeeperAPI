export interface User {
    id: string;
    userName: string;
    password: string;
    role: string;
}

export interface BackupMetadata {
    id: string;
    name: string;
    size: string;
    modifiedTime: string;
}
