import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let activeConnectionPromise = null;
let listenersRegistered = false;

export function sanitizeMongoError(err) {
  const rawMessage = err?.message || String(err);
  return rawMessage.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb$1://[REDACTED]');
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(`MongoDB connected (database: ${mongoose.connection.name || env.mongodb.dbName})`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', sanitizeMongoError(err));
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    state: READY_STATE_LABELS[readyState] || 'unknown',
    isConnected: readyState === 1,
    dbName: mongoose.connection.name || env.mongodb.dbName,
  };
}

export async function connectDatabase(overrides = {}) {
  const uri = overrides.uri ?? env.mongodb.uri;
  const dbName = overrides.dbName ?? env.mongodb.dbName;
  const serverSelectionTimeoutMS =
    overrides.serverSelectionTimeoutMS ?? env.mongodb.serverSelectionTimeoutMS;
  const connectTimeoutMS = overrides.connectTimeoutMS ?? env.mongodb.connectTimeoutMS;
  const maxRetries = overrides.maxRetries ?? env.mongodb.maxRetries;
  const retryDelayMs = overrides.retryDelayMs ?? env.mongodb.retryDelayMs;

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not configured. Set MONGODB_URI in server/.env before starting the server.'
    );
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (activeConnectionPromise) {
    return activeConnectionPromise;
  }

  registerConnectionListeners();

  activeConnectionPromise = (async () => {
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
      try {
        await mongoose.connect(uri, {
          dbName,
          serverSelectionTimeoutMS,
          connectTimeoutMS,
          autoIndex: !env.isProduction,
        });
        return mongoose.connection;
      } catch (err) {
        lastError = err;
        const safeMsg = sanitizeMongoError(err);
        if (
          uri.startsWith('mongodb+srv://') &&
          safeMsg.includes('querySrv ECONNREFUSED')
        ) {
          dns.setServers(['1.1.1.1', '8.8.8.8']);
        }
        if (attempt <= maxRetries) {
          console.warn(
            `MongoDB connection attempt ${attempt}/${maxRetries + 1} failed (${safeMsg}). Retrying in ${retryDelayMs}ms...`
          );
          await wait(retryDelayMs);
        } else {
          console.error(
            `MongoDB connection failed after ${attempt} attempts: ${safeMsg}`
          );
        }
      }
    }

    throw new Error(
      `Unable to connect to MongoDB: ${sanitizeMongoError(lastError)}`
    );
  })();

  try {
    return await activeConnectionPromise;
  } finally {
    activeConnectionPromise = null;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }
  await mongoose.disconnect();
}
