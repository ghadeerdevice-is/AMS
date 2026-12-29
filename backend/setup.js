import fs from "fs";
import crypto from "crypto";
import mysql from "mysql2/promise";
import { settings } from "./config.js";

// Create the tables and sample flights on first run, then the admin account
export default async function setup() {
    const db = await mysql.createConnection({ ...settings, multipleStatements: true });

    try {
        const [tables] = await db.query("SHOW TABLES LIKE 'users'");

        if (tables.length === 0) {
            const script = fs.readFileSync(new URL("./DatabaseCode.sql", import.meta.url), "utf8");
            // The database already exists, so start at the first table
            await db.query(script.slice(script.indexOf("CREATE TABLE")));
            console.log("Database tables created.");
        }

        const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

        if (ADMIN_EMAIL && ADMIN_PASSWORD) {
            const hash = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest("hex");
            await db.query(
                "INSERT IGNORE INTO users (full_name, username, password, role) VALUES ('Administrator', ?, ?, 'admin')",
                [ADMIN_EMAIL.trim().toLowerCase(), hash]
            );
        }
    } finally {
        await db.end();
    }
}
