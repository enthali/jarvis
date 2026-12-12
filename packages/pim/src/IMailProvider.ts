export interface FolderMail {
    name: string;
    unread: number;
    flagged: boolean;
    checked: boolean;
}

export interface IMailProvider {
    readonly source: string;
    readActorMail(actorNames: string[]): Promise<FolderMail[]>;
}
