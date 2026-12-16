/** @type {import('next').NextConfig} */
const nextConfig = {
	experimental: {
		agentUpgrade: 'security',
	},
	output: 'standalone',
	images: {
		unoptimized: true,
		remotePatterns: [
			{
				protocol: process.env.NEXT_PUBLIC_API_HOST?.split('://')[0] || 'http',
				hostname: process.env.NEXT_PUBLIC_API_HOST?.split('://')[1] || 'localhost',
				port: process.env.NEXT_PUBLIC_API_PORT || '8080',
				pathname: '/api/v1/**',
			},
		],
	},
}

module.exports = nextConfig