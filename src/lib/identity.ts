// socket-server/lib/identity.ts
import { Pool } from "pg";
import * as dotenv from "dotenv";

dotenv.config();

console.log("DB: " + process.env.DATABASE_URL);
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false, // needed for Neon's self-signed cert
    },
});

export type SocketIdentity = {
    userId: string | null;
    guestId: string | null;
    displayName: string;
    isAuthenticated: boolean;
};

export async function resolveIdentity(
    sessionToken: string | null,
    guestId: string | null,
    displayName: string,
): Promise<SocketIdentity | null> {
    // Authenticated user — look up Better Auth session
    if (sessionToken) {
        const result = await pool.query(
            `SELECT s.user_id, u.name
       FROM session s
       JOIN "user" u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW()`,
            [sessionToken],
        );
        if (result.rows.length > 0) {
            return {
                userId: result.rows[0].user_id,
                guestId: null,
                displayName: result.rows[0].name,
                isAuthenticated: true,
            };
        }
    }

    // Guest user — trust guestId from cookie (already set by middleware)
    if (guestId) {
        return {
            userId: null,
            guestId,
            displayName,
            isAuthenticated: false,
        };
    }

    return null;
}
