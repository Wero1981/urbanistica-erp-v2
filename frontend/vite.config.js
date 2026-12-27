import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {

    const env = loadEnv(mode, process.cwd(), "");

    return {
        plugins: [
            react(),
            tailwindcss(),
        ],

        build: {
            rolldownOptions: {
                output: {
                    codeSplitting: {
                        groups: [
                            { name: "react", test: /node_modules\/(react|react-dom|scheduler)\// },
                            { name: "chart-math", test: /node_modules\/(d3-[^/]+|victory-vendor)\// },
                        ],
                    },
                },
            },
        },

        server: {
            host: "0.0.0.0",
            port: 5173,

            proxy: {
                "/api": {
                    target: env.API_PROXY_TARGET || "http://127.0.0.1:8000",
                    changeOrigin: true,
                },
            },
        },
    };
});
