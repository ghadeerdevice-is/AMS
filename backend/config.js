import mysql from "mysql2";

// Online the values come from environment variables; locally the XAMPP defaults apply
export const settings = {
    host: process.env.MYSQLHOST || "localhost",
    user: process.env.MYSQLUSER || "root",
    password: process.env.MYSQLPASSWORD || "",
    database: process.env.MYSQLDATABASE || "ams_db",
    port: Number(process.env.MYSQLPORT || 3306),
       dateStrings: true,
    allowPublicKeyRetrieval: (process.env.MYSQLHOST || "").endsWith(".railway.internal")
};

// A pool reconnects by itself if the database drops an idle connection
const db = mysql.createPool(settings);

export default db;
