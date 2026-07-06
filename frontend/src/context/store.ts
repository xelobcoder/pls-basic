export interface UserInformation {
    username: string;
    role: string;
    avatar: string;
    loginTime: Date;
    employeeid: number;
}

export interface AppMetadata {
    company: string;
    daysToExpiration: number;
}

export const userInformation: UserInformation = {
    username: 'Tiifu Hamza Kojo Hamza',
    role: 'Admin',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=John',
    loginTime: new Date(),
    employeeid: 12,
}

export const appMetadata: AppMetadata = {
    company: 'Prime Lab',
    daysToExpiration: 45,
};