/** Where clients use Barload. Invite links have to open there, not in this app. */
export const inviteUrl = (code: string) => `${process.env.BARLOAD_URL!.replace(/\/+$/, "")}/join/${code}`;
