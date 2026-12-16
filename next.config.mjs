import path from 'path';

process.env.NEXT_TEST_WASM_DIR = path.resolve('node_modules/@next/swc-wasm-nodejs');

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;