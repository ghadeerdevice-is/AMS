import axios from "axios";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const api = axios.create({ baseURL: API_URL });

// Where the login tokens are kept. The admin page has its own login.
const USER_TOKEN = "ams-token";
const ADMIN_TOKEN = "ams-admin-token";

const onAdminPage = () => window.location.hash.startsWith("#/admin");

const readToken = (key) =>
    sessionStorage.getItem(key) || localStorage.getItem(key);

function saveToken(key, token, remember = true) {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);

    if (token) {
        (remember ? localStorage : sessionStorage).setItem(key, token);
    }
}

// Send the token with every request
api.interceptors.request.use((config) => {
    const token = readToken(onAdminPage() ? ADMIN_TOKEN : USER_TOKEN);

    if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Show the message sent by the server, and log out if the session ended
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config.url.endsWith("/login")) {
            const admin = onAdminPage();
            saveToken(admin ? ADMIN_TOKEN : USER_TOKEN, null);
            window.dispatchEvent(new CustomEvent("session-ended", { detail: { admin } }));
        }

        return Promise.reject(
            new Error(error.response?.data?.message || "Could not reach the server.")
        );
    }
);

export { API_URL, USER_TOKEN, ADMIN_TOKEN, api, saveToken, readToken };
