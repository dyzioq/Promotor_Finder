export const API_BASE_URL =
    import.meta.env.VITE_API_URL ?? "http://localhost:8080/api";

export class ApiError extends Error {
    status: number;
    data: unknown;

    constructor(status: number, message: string, data?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    const headers: HeadersInit = {
        "Content-Type": "application/json",
        ...options.headers,
    };

    const response = await fetch(url, {
        ...options,
        headers,
    });

    if (response.status === 204) {
        return null as T;
    }

    const contentType = response.headers.get("content-type");
    const isJson = contentType?.includes("application/json");
    const text = await response.text();
    const payload = text ? (isJson ? JSON.parse(text) : text) : null;

    if (!response.ok) {
        const errorMessage =
            typeof payload === "object" && payload !== null && "message" in payload
                ? String((payload as { message: unknown }).message)
                : `Błąd HTTP ${response.status}`;

        throw new ApiError(response.status, errorMessage, payload);
    }

    return payload as T;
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
};