const API_BASE_URL =
    import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:8080/api";

const TOKEN_STORAGE_KEY = "promotor_finder_jwt";

export function getAuthToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
    if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
}

export class ApiError extends Error {
    status: number;
    data?: Record<string, unknown>;

    constructor(message: string, status: number, data?: Record<string, unknown>) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = getAuthToken();
    const headers = new Headers(options.headers);

    if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
    }

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (!response.ok) {
        let errorMessage = `Błąd serwera (${response.status})`;
        let errorData: Record<string, unknown> | undefined;

        try {
            const parsed = await response.json();
            if (parsed && typeof parsed === "object") {
                errorData = parsed;
                if (typeof parsed.message === "string") {
                    errorMessage = parsed.message;
                }
            }
        } catch {
            const text = await response.text().catch(() => "");
            if (text) errorMessage = text;
        }

        throw new ApiError(errorMessage, response.status, errorData);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const text = await response.text();
    return text ? (JSON.parse(text) as T) : (undefined as T);
}

export const apiClient = {
    get: <T>(endpoint: string) => request<T>(endpoint, { method: "GET" }),

    post: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: "POST",
            body: body !== undefined ? JSON.stringify(body) : undefined,
        }),

    put: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: "PUT",
            body: body !== undefined ? JSON.stringify(body) : undefined,
        }),

    patch: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: "PATCH",
            body: body !== undefined ? JSON.stringify(body) : undefined,
        }),

    delete: <T>(endpoint: string) => request<T>(endpoint, { method: "DELETE" }),

    getBlob: async (endpoint: string): Promise<Blob> => {
        const token = getAuthToken();
        const headers = new Headers();
        if (token) {
            headers.set("Authorization", `Bearer ${token}`);
        }

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "GET",
            headers,
        });

        if (!response.ok) {
            throw new ApiError(`Nie udało się pobrać pliku (${response.status})`, response.status);
        }

        return response.blob();
    },
    postFormData: <T>(endpoint: string, formData: FormData) =>
        request<T>(endpoint, {
            method: "POST",
            body: formData,
        }),
};