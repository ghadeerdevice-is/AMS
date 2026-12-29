// Import Express to create our backend server
import express from "express";

// Import CORS to allow React to communicate with Node.js
import cors from "cors";

// Import crypto to hash the passwords
import crypto from "crypto";

// Import multer, path and fs to upload images
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// Import the database connection from config.js
import db from "./config.js";
import setup from "./setup.js";

// Create an Express application
const app = express();

// Render and Railway run the app behind a proxy, so trust it to report https
app.set("trust proxy", 1);


// MIDDLEWARE

// Allow requests from the React frontend
app.use(cors());

// Allow Node.js to receive JSON data from React
app.use(express.json());


// IMAGE UPLOAD

// Get the current backend directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create uploads folder if it does not exist
const uploadFolder = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadFolder)) {
    fs.mkdirSync(uploadFolder);
}

// Make uploaded images accessible through a URL
app.use("/uploads", express.static(uploadFolder));

// Multer storage configuration
const storage = multer.diskStorage({

    // Where to save uploaded images
    destination: (req, file, cb) => {
        cb(null, uploadFolder);
    },

    // What to name the uploaded image
    filename: (req, file, cb) => {
        const extension = "." + file.mimetype.split("/")[1];
        const uniqueName =
            Date.now() + "-" + Math.round(Math.random() * 1E9) + extension;

        cb(null, uniqueName);
    }

});

// Accept image files only
const fileFilter = (req, file, cb) => {

    if (["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only image files are allowed!"));
    }

};

// Configure Multer
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // Maximum 5 MB
    }
});


// Turn a password into a SHA-256 hash
const hashPassword = (password) =>
    crypto.createHash("sha256").update(password).digest("hex");


// VALIDATION HELPERS

const text = (value) => (typeof value === "string" ? value.trim() : "");

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;

const isPassword = (value) =>
    typeof value === "string" && value.trim() !== "" &&
    value.length >= 15 && value.length <= 128;

const isDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);

const between = (value, min, max) => value.length >= min && value.length <= max;

const badRequest = (res, message) => res.status(400).json({ message });


// AUTHENTICATION MIDDLEWARE
// React sends the login token in the Authorization header.
// The server finds the user (and the role) in the database, so the
// browser can never choose its own role.

const getToken = (req) => (req.headers.authorization || "").replace("Bearer ", "");

const readUser = (req, res, next) => {

    const q = `
        SELECT users.id, users.username, users.role
        FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token = ?
    `;

    db.query(q, [getToken(req)], (err, data) => {

        if (err) {
            console.log("Session error:", err);
            return res.status(500).json({ message: "Database error" });
        }

        req.user = data[0] || null;
        next();

    });

};

// Only logged in users
const requireLogin = [readUser, (req, res, next) => {

    if (!req.user) {
        return res.status(401).json({ message: "Please log in first" });
    }

    next();

}];

// Only the admin role
const requireAdmin = [requireLogin, (req, res, next) => {

    if (req.user.role !== "admin") {
        return res.status(403).json({ message: "Access denied!" });
    }

    next();

}];

// Create a login session and send the user to React
const startSession = (res, status, message, user) => {

    const token = crypto.randomBytes(32).toString("hex");

    db.query(
        "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
        [token, user.id],
        (err) => {

            if (err) {
                console.log("Session error:", err);
                return res.status(500).json({ message: "Database error" });
            }

            return res.status(status).json({
                message,
                token,
                id: user.id,
                username: user.username,
                fullName: user.full_name,
                phone: user.phone || "",
                role: user.role
            });

        }
    );

};


// Test API
app.get("/", (req, res) => {
    res.send("Airport Management System API is working!");
});


// AUTHENTICATION

// Register API
// This API adds a new user to the database

app.post("/register", (req, res) => {

    const fullName = text(req.body.fullName);
    const username = text(req.body.username).toLowerCase();
    const { password } = req.body;

    if (!between(fullName, 2, 100)) {
        return badRequest(res, "Enter your full name (2-100 characters)");
    }

    if (!isEmail(username)) {
        return badRequest(res, "Enter a valid email address");
    }

    if (!isPassword(password)) {
        return badRequest(res, "The password needs 15 to 128 characters");
    }

    const q = `
        INSERT INTO users (full_name, username, password, role)
        VALUES (?, ?, ?, 'passenger')
    `;

    db.query(q, [fullName, username, hashPassword(password)], (err, result) => {

        if (err) {

            if (err.code === "ER_DUP_ENTRY") {
                return res.status(409).json({ message: "This email is already used" });
            }

            console.log("Insert error:", err.code);
            return res.status(500).json({ message: "Error creating account" });
        }

        return startSession(res, 201, "Account created successfully", {
            id: result.insertId,
            username,
            full_name: fullName,
            role: "passenger"
        });

    });

});


// Login API
// This API checks if the username and password exist in the database

app.post("/login", (req, res) => {

    const username = text(req.body.username).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!username || !password) {
        return badRequest(res, "Please fill in all fields");
    }

    const sql = `
        SELECT * FROM users
        WHERE username = ? AND password = ?
    `;

    db.query(sql, [username, hashPassword(password)], (err, result) => {

        if (err) {
            return res.status(500).json({ message: "Database error" });
        }

        if (result.length === 0) {
            return res.status(401).json({ message: "Wrong username or password" });
        }

        return startSession(res, 200, "Login successful", result[0]);

    });

});


// Logout API
app.post("/logout", requireLogin, (req, res) => {

    db.query("DELETE FROM sessions WHERE token = ?", [getToken(req)], (err) => {

        if (err) {
            return res.status(500).json({ message: "Error logging out" });
        }

        return res.json({ message: "Logged out" });

    });

});


// Change password
app.put("/password", requireLogin, (req, res) => {

    const { current, next } = req.body;

    if (!isPassword(next)) {
        return badRequest(res, "The new password needs 15 to 128 characters");
    }

    const q = "UPDATE users SET password = ? WHERE id = ? AND password = ?";
    const values = [hashPassword(next), req.user.id, hashPassword(String(current || ""))];

    db.query(q, values, (err, result) => {

        if (err) {
            return res.status(500).json({ message: "Error changing password" });
        }

        if (result.affectedRows === 0) {
            return badRequest(res, "The current password is wrong");
        }

        // Sign out every other device
        db.query(
            "DELETE FROM sessions WHERE user_id = ? AND token <> ?",
            [req.user.id, getToken(req)],
            (err) => {

                if (err) {
                    console.log("Session error:", err);
                }

                return res.json({ message: "Password changed" });

            }
        );

    });

});


// Edit profile
app.put("/profile", requireLogin, (req, res) => {

    const fullName = text(req.body.fullName);
    const phone = text(req.body.phone);

    if (!between(fullName, 2, 100)) {
        return badRequest(res, "Enter your full name (2-100 characters)");
    }

    if (phone && !/^[+\d ()-]{7,30}$/.test(phone)) {
        return badRequest(res, "Enter a valid phone number");
    }

    const q = "UPDATE users SET full_name = ?, phone = ? WHERE id = ?";

    db.query(q, [fullName, phone, req.user.id], (err) => {

        if (err) {
            return res.status(500).json({ message: "Error saving profile" });
        }

        return res.json({ message: "Profile updated" });

    });

});


// AUTHORIZATION

// Dashboard API
// The role comes from the database, not from the URL

app.get("/dashboard", requireLogin, (req, res) => {

    if (req.user.role === "admin") {
        return res.json({ message: "Welcome Admin! You can manage the airport." });
    }

    return res.json({ message: "Welcome Passenger! You can view your bookings." });

});


// ==============================
// FLIGHTS
// ==============================

app.get("/flights", (req, res) => {

    const q = `
        SELECT *, DATE_ADD(CURDATE(), INTERVAL days_ahead DAY) AS flight_date
        FROM flights
    `;

    db.query(q, (err, data) => {

        if (err) {
            console.log("Flights error:", err);

            return res.status(500).json({
                message: "Error retrieving flights"
            });
        }

        const flights = data.map((row) => ({
            id: row.id,
            airlineCode: row.airline_code,
            flightNumber: row.flight_number,
            origin: row.origin,
            destination: row.destination,
            date: row.flight_date,
            departTime: row.depart_time,
            arriveTime: row.arrive_time,
            durationMin: row.duration_min,
            stops: row.stops,
            stopLabels: JSON.parse(row.stop_labels || "[]"),
            price: Number(row.price),
            refundable: Boolean(row.refundable),
            baggageIncluded: Boolean(row.baggage_included),
            carryOnKg: row.carry_on_kg,
            checkedBags: row.checked_bags,
            checkedKg: row.checked_kg,
            status: row.status,
            aircraft: row.aircraft,
            bookingClass: row.booking_class,
            meal: row.meal,
            gate: row.gate,
            cabinClasses: JSON.parse(row.cabin_classes || "[]"),
            amenities: JSON.parse(row.amenities || "{}"),
            legs: JSON.parse(row.legs || "[]")
        }));

        return res.json(flights);

    });

});


// Check the flight details before saving them
const checkFlight = (flight) => {

    if (!between(text(flight.flightNumber), 2, 20)) return "Enter a flight number";

    if (!/^[A-Z]{3}$/.test(flight.origin) || !/^[A-Z]{3}$/.test(flight.destination)) {
        return "Airport codes need 3 capital letters";
    }

    if (flight.origin === flight.destination) return "Origin and destination must differ";

    if (!isDate(flight.date)) return "Enter a valid date";

    const price = Number(flight.price);

    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
        return "The price must be between 0 and 100000";
    }

    return null;

};


app.post("/flights", requireAdmin, (req, res) => {

    const flight = req.body;

    const problem = !text(flight.id) ? "Missing flight id" : checkFlight(flight);

    if (problem) {
        return badRequest(res, problem);
    }

    const q = `
        INSERT INTO flights (
            id, airline_code, flight_number, origin, destination,
            days_ahead, depart_time, arrive_time, duration_min,
            stops, price, refundable, baggage_included,
            carry_on_kg, checked_bags, checked_kg, status,
            aircraft, booking_class, meal, gate,
            stop_labels, cabin_classes, amenities, legs
        )
        VALUES (?, ?, ?, ?, ?, DATEDIFF(?, CURDATE()), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        flight.id,
        flight.airlineCode || "",
        flight.flightNumber,
        flight.origin,
        flight.destination,
        flight.date,
        flight.departTime || "",
        flight.arriveTime || "",
        flight.durationMin || 0,
        flight.stops || 0,
        flight.price || 0,
        flight.refundable ? 1 : 0,
        flight.baggageIncluded ? 1 : 0,
        flight.carryOnKg || 0,
        flight.checkedBags || 0,
        flight.checkedKg || 0,
        flight.status || "Scheduled",
        flight.aircraft || null,
        flight.bookingClass || null,
        flight.meal || null,
        flight.gate || null,
        JSON.stringify(flight.stopLabels || []),
        JSON.stringify(flight.cabinClasses || []),
        JSON.stringify(flight.amenities || {}),
        JSON.stringify(flight.legs || [])
    ];

    db.query(q, values, (err) => {

        if (err) {
            console.log("Flight insert error:", err);

            return res.status(500).json({
                message: "Error adding flight"
            });
        }

        return res.status(201).json({
            message: "Flight added successfully"
        });

    });

});

// ==============================
// UPDATE FLIGHT
// ==============================

app.put("/flights/:id", requireAdmin, (req, res) => {

    const flight = req.body;
    const flightId = req.params.id;

    const problem = checkFlight(flight);

    if (problem) {
        return badRequest(res, problem);
    }

    const q = `
        UPDATE flights SET
            airline_code = ?,
            flight_number = ?,
            origin = ?,
            destination = ?,
            days_ahead = DATEDIFF(?, CURDATE()),
            depart_time = ?,
            arrive_time = ?,
            duration_min = ?,
            stops = ?,
            price = ?,
            refundable = ?,
            baggage_included = ?,
            carry_on_kg = ?,
            checked_bags = ?,
            checked_kg = ?,
            status = ?,
            aircraft = ?,
            booking_class = ?,
            meal = ?,
            gate = ?,
            stop_labels = ?,
            cabin_classes = ?,
            amenities = ?,
            legs = ?
        WHERE id = ?
    `;

    const values = [
        flight.airlineCode || "",
        flight.flightNumber,
        flight.origin,
        flight.destination,
        flight.date,
        flight.departTime || "",
        flight.arriveTime || "",
        flight.durationMin || 0,
        flight.stops || 0,
        flight.price || 0,
        flight.refundable ? 1 : 0,
        flight.baggageIncluded ? 1 : 0,
        flight.carryOnKg || 0,
        flight.checkedBags || 0,
        flight.checkedKg || 0,
        flight.status || "Scheduled",
        flight.aircraft || null,
        flight.bookingClass || null,
        flight.meal || null,
        flight.gate || null,
        JSON.stringify(flight.stopLabels || []),
        JSON.stringify(flight.cabinClasses || []),
        JSON.stringify(flight.amenities || {}),
        JSON.stringify(flight.legs || []),
        flightId
    ];

    db.query(q, values, (err, result) => {

        if (err) {
            console.log("Flight update error:", err);

            return res.status(500).json({
                message: "Error updating flight"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Flight not found"
            });
        }

        return res.json({
            message: "Flight updated successfully"
        });

    });

});


app.delete("/flights/:id", requireAdmin, (req, res) => {

    const q = "DELETE FROM flights WHERE id = ?";

    db.query(q, [req.params.id], (err, result) => {

        // The foreign key blocks deleting a flight that has bookings
        if (err && err.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                message: "This flight has bookings. Set its status to Cancelled instead."
            });
        }

        if (err) {
            return res.status(500).json({
                message: "Error deleting flight"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Flight not found"
            });
        }

        return res.json({
            message: "Flight deleted successfully"
        });

    });

});


// ==============================
// BOOKINGS
// ==============================

// Passengers see their own bookings, the admin sees all of them
app.get("/bookings", requireLogin, (req, res) => {

    const q = `
        SELECT b.*, p.id AS passenger_id,
               p.first_name, p.last_name, p.email,
               p.phone, p.date_of_birth
        FROM bookings b
        LEFT JOIN booking_passengers p
        ON b.id = p.booking_id
        WHERE ? = 'admin' OR b.owner_sub = ?
    `;

    db.query(q, [req.user.role, req.user.username], (err, data) => {

        if (err) {
            console.log("Bookings error:", err);

            return res.status(500).json({
                message: "Error retrieving bookings"
            });
        }

        const bookings = {};

        data.forEach((row) => {

            if (!bookings[row.id]) {
                bookings[row.id] = {
                    id: row.id,
                    reference: row.reference,
                    flightId: row.flight_id,
                    ownerSub: row.owner_sub,
                    cabinClass: row.cabin_class,
                    passengerCounts: {
                        adults: row.adults,
                        children: row.children,
                        infants: row.infants
                    },
                    total: Number(row.total),
                    status: row.status,
                    createdAt: row.created_at,
                    passengers: []
                };
            }

            if (row.passenger_id) {
                bookings[row.id].passengers.push({
                    id: row.passenger_id,
                    firstName: row.first_name,
                    lastName: row.last_name,
                    email: row.email,
                    phone: row.phone,
                    dateOfBirth: row.date_of_birth
                });
            }

        });

        return res.json(Object.values(bookings));

    });

});


const cabinMultiplier = {
    "Economy": 1,
    "Premium Economy": 1.6,
    "Business": 2.6,
    "First Class": 4
};

app.post("/bookings", requireLogin, (req, res) => {

    const booking = req.body;
    const counts = booking.passengerCounts || {};
    const adults = Number(counts.adults);
    const children = Number(counts.children || 0);
    const infants = Number(counts.infants || 0);
    const passengers = Array.isArray(booking.passengers) ? booking.passengers : [];

    if (!text(booking.id) || !text(booking.flightId)) {
        return badRequest(res, "Invalid booking details");
    }

    if (![adults, children, infants].every((n) => Number.isInteger(n) && n >= 0 && n <= 9) || adults < 1) {
        return badRequest(res, "Invalid number of passengers");
    }

    const validPassengers = passengers.length > 0 && passengers.every((p) =>
        p && text(p.firstName).length >= 2 && text(p.lastName).length >= 2 && isEmail(text(p.email))
    );

    if (!validPassengers) {
        return badRequest(res, "Enter a name and a valid email for each passenger");
    }

    // The flight must exist, and the server works out the price itself
    db.query("SELECT * FROM flights WHERE id = ?", [booking.flightId], (err, data) => {

        if (err) {
            return res.status(500).json({ message: "Database error" });
        }

        const flight = data[0];

        if (!flight) {
            return res.status(404).json({ message: "Flight not found" });
        }

        if (flight.status === "Cancelled") {
            return badRequest(res, "This flight is cancelled");
        }

        if (!JSON.parse(flight.cabin_classes || "[]").includes(booking.cabinClass)) {
            return badRequest(res, "This cabin is not available on this flight");
        }

        const base = Math.round(Number(flight.price) * cabinMultiplier[booking.cabinClass] * (adults + children));
        const total = base + Math.round(base * 0.12);

        const q = `
            INSERT INTO bookings (
                id, reference, flight_id, owner_sub,
                cabin_class, adults, children, infants,
                total, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')
        `;

        const values = [
            booking.id,
            text(booking.reference) || booking.id.slice(-6).toUpperCase(),
            booking.flightId,
            req.user.username,
            booking.cabinClass,
            adults,
            children,
            infants,
            total
        ];

        db.query(q, values, (err) => {

            if (err) {
                console.log("Booking error:", err);
                return res.status(500).json({ message: "Error saving booking" });
            }

            const rows = passengers.map((p) => [
                booking.id,
                text(p.firstName),
                text(p.lastName),
                text(p.email),
                text(p.phone),
                text(p.dateOfBirth)
            ]);

            const passengerQuery = `
                INSERT INTO booking_passengers
                (booking_id, first_name, last_name, email, phone, date_of_birth)
                VALUES ?
            `;

            db.query(passengerQuery, [rows], (err) => {

                if (err) {
                    console.log("Passenger error:", err);

                    // Do not keep a booking without passengers
                    return db.query("DELETE FROM bookings WHERE id = ?", [booking.id], () => {
                        res.status(500).json({ message: "Error saving passengers" });
                    });
                }

                return res.status(201).json({
                    message: "Booking created successfully",
                    total
                });

            });

        });

    });

});


// The admin can set any status. A passenger can only cancel their own booking.
app.put("/bookings/:id", requireLogin, (req, res) => {

    const id = req.params.id;
    const { status } = req.body;
    const allowed = req.user.role === "admin" ? ["Confirmed", "Cancelled"] : ["Cancelled"];

    if (!allowed.includes(status)) {
        return badRequest(res, "This status is not allowed");
    }

    const q = "UPDATE bookings SET status = ? WHERE id = ? AND (? = 'admin' OR owner_sub = ?)";

    db.query(q, [status, id, req.user.role, req.user.username], (err, result) => {

        if (err) {
            console.log("Booking update error:", err);
            return res.status(500).json({ message: "Error updating booking" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }

        return res.json({ message: "Booking updated successfully" });

    });

});


// The passengers are deleted automatically (ON DELETE CASCADE)
app.delete("/bookings/:id", requireLogin, (req, res) => {

    const q = "DELETE FROM bookings WHERE id = ? AND (? = 'admin' OR owner_sub = ?)";

    db.query(q, [req.params.id, req.user.role, req.user.username], (err, result) => {

        if (err) {
            return res.status(500).json({ message: "Error deleting booking" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }

        return res.json({ message: "Booking deleted successfully" });

    });

});


// ==============================
// LOST AND FOUND REPORTS
// ==============================

const reportCategories = [
    "Electronics", "Bags and Luggage", "Clothing", "Documents",
    "Jewelry", "Personal Accessories", "Other"
];

const reportStatuses = [
    "Submitted", "Under Review", "Potential Match", "Resolved", "Closed"
];

// Anyone can search reports, but contact details are only for the owner and the admin
app.get("/reports", readUser, (req, res) => {

    const q = "SELECT * FROM reports";

    db.query(q, (err, data) => {

        if (err) {
            return res.status(500).json({
                message: "Error retrieving reports"
            });
        }

        const isMine = (row) => Boolean(req.user) &&
            (req.user.role === "admin" || row.owner_sub === req.user.username);

        return res.json(data.map((row) => ({
            id: row.id,
            kind: row.kind,
            itemName: row.item_name,
            category: row.category,
            description: row.description,
            location: row.location,
            date: row.report_date,
            time: row.report_time,
            contact: isMine(row) ? row.contact : "",
            storage: row.storage,
            status: row.status,
            ownerSub: isMine(row) ? row.owner_sub || "" : "",
            createdAt: row.created_at,
            imageUrl: row.profile
                ? `${req.protocol}://${req.get("host")}/uploads/` + row.profile
                : ""
        })));

    });

});


app.post("/reports", readUser, upload.single("profile"), (req, res) => {

    const report = req.body;

    // Store the uploaded filename in the database (the photo is optional)
    const profile = req.file ? req.file.filename : null;

    let problem = null;

    if (!text(report.id)) problem = "Missing report id";
    else if (!["lost", "found"].includes(report.kind)) problem = "Choose lost or found";
    else if (!between(text(report.itemName), 3, 80)) problem = "Describe the item (3-80 characters)";
    else if (!reportCategories.includes(report.category)) problem = "Pick a category";
    else if (!between(text(report.description), 10, 600)) problem = "The description needs 10-600 characters";
    else if (!between(text(report.location), 3, 80)) problem = "Enter the location (3-80 characters)";
    else if (!isDate(report.date)) problem = "Pick a valid date";
    else if (report.kind === "lost" && !between(text(report.contact), 5, 120)) problem = "Enter your contact details";

    if (problem) {

        // Do not keep the photo of a rejected report
        if (req.file) {
            fs.unlinkSync(req.file.path);
        }

        return badRequest(res, problem);
    }

    const q = `
        INSERT INTO reports (
            id, kind, item_name, category,
            description, location, report_date,
            report_time, contact, storage,
            status, owner_sub, profile
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        report.id,
        report.kind,
        report.itemName,
        report.category || "",
        report.description || "",
        report.location || "",
        report.date,
        report.time || "",
        report.contact || "",
        report.storage || "",
        "Submitted",
        req.user ? req.user.username : null,
        profile
    ];

    db.query(q, values, (err) => {

        if (err) {
            console.log("Report error:", err);

            // Delete uploaded file if database insertion fails
            if (req.file) {
                fs.unlinkSync(req.file.path);
            }

            return res.status(500).json({
                message: "Error saving report"
            });
        }

        return res.status(201).json({
            message: "Report submitted successfully",
            report,
            profile: profile
        });

    });

});


app.put("/reports/:id", requireAdmin, (req, res) => {

    const id = req.params.id;
    const { status } = req.body;

    if (!reportStatuses.includes(status)) {
        return badRequest(res, "Please provide a valid status");
    }

    const q = "UPDATE reports SET status = ? WHERE id = ?";

    db.query(q, [status, id], (err, result) => {

        if (err) {
            console.log("Report update error:", err);

            return res.status(500).json({
                message: "Error updating report"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Report not found"
            });
        }

        return res.json({
            message: "Report updated successfully"
        });

    });

});


app.delete("/reports/:id", requireAdmin, (req, res) => {

    const q = "DELETE FROM reports WHERE id = ?";

    db.query(q, [req.params.id], (err, result) => {

        if (err) {
            console.log("Delete report error:", err);

            return res.status(500).json({
                message: "Error deleting report"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Report not found"
            });
        }

        return res.json({
            message: "Report deleted successfully"
        });

    });

});


// ==============================
// ADMIN DATA
// ==============================

// Only the admin role can see the user list
app.get("/admin/users", requireAdmin, (req, res) => {

    const q = `
        SELECT id, full_name, username, phone, role, created_at
        FROM users
    `;

    db.query(q, (err, data) => {

        if (err) {
            return res.status(500).json({
                message: "Error retrieving users"
            });
        }

        const users = data.map((user) => ({
            id: user.id,
            fullName: user.full_name,
            email: user.username,
            phone: user.phone,
            role: user.role,
            createdAt: user.created_at
        }));

        return res.json(users);

    });

});


// Delete an account. Its bookings, reports and sessions are deleted too (CASCADE).
app.delete("/admin/users/:id", requireAdmin, (req, res) => {

    if (Number(req.params.id) === req.user.id) {
        return badRequest(res, "You cannot delete your own account");
    }

    db.query("DELETE FROM users WHERE id = ?", [req.params.id], (err, result) => {

        if (err) {
            console.log("Delete user error:", err);
            return res.status(500).json({ message: "Error deleting account" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Account not found" });
        }

        return res.json({ message: "Account deleted successfully" });

    });

});


// Handle upload errors
app.use((err, req, res, next) => {

    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            message: err.message
        });
    }

    if (err) {
        return res.status(400).json({
            message: err.message
        });
    }

    next();

});


// ==============================
// START SERVER
// ==============================

const port = process.env.PORT || 5000;

setup()
    .then(() => app.listen(port, () => console.log("Server running on port " + port)))
    .catch((err) => {
        console.log("Database setup failed:", err);
        process.exit(1);
    });
