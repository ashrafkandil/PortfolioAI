// Production startup always requires Turso, including on self-hosted Node hosts.
process.env.NODE_ENV = 'production';
await import('../server/index.js');
