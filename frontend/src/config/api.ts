/**
 * API Configuration
 * Centralized API endpoint configuration that reads from environment variables
 */

export const API_CONFIG = {
    host: process.env.NEXT_PUBLIC_API_HOST || 'http://localhost',
    port: process.env.NEXT_PUBLIC_API_PORT || '2222',
    basePath: process.env.NEXT_PUBLIC_API_BASE_PATH || '/api/v1',

    /**
     * Get the full base URL for API requests
     * @returns {string} Full API base URL like http://localhost:2222/api/v1
     */
    getBaseURL: (): string => {
        return `${API_CONFIG.host}:${API_CONFIG.port}${API_CONFIG.basePath}`;
    },

    /**
     * Get a full endpoint URL
     * @param {string} endpoint - The endpoint path (e.g., 'facilities', 'organizations')
     * @returns {string} Full URL for the endpoint
     */
    getEndpoint: (endpoint: string): string => {
        return `${API_CONFIG.getBaseURL()}/${endpoint}`;
    },
};
