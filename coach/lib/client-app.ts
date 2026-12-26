/** Where clients use Flames Coaching. Invite links have to open there, not in this app. */
export const inviteUrl = (code: string) => `${process.env.BARLOAD_URL!.replace(/\/+$/, "")}/join/${code}`;
