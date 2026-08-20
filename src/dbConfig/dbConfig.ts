import mongoose from 'mongoose';

const defaultMongoUri = 'mongodb://127.0.0.1:27017/pawbook';
let listenersRegistered = false;

function registerConnectionListeners() {
    if (listenersRegistered) {
        return;
    }

    mongoose.connection.on('connected', () => {
        console.log('MongoDB connected successfully');
    });

    mongoose.connection.on('error', (err) => {
        console.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
        console.warn('MongoDB disconnected');
    });

    listenersRegistered = true;
}

export async function connect() {
    registerConnectionListeners();

    if (mongoose.connection.readyState === 1) {
        return mongoose;
    }

    const mongoUri = process.env.MONGO_URI || defaultMongoUri;

    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000,
        });
        return mongoose;
    } catch (error) {
        console.error('MongoDB connection error:', error);
        throw error;
    }
}