// server.ts
// Express server setup for URL Shortener Microservice

import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';
import mongoose from 'mongoose';


const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 4000;
const MONGO_URI = 'mongodb+srv://tanujaiswal1626_db_user:9ZBvp3yVpvdCWAB0@cluster0.kcpsli9.mongodb.net/';
const DB_NAME = 'urlShortenerDB';
const COLLECTION_NAME = 'shorturls';

let collection: any;

MongoClient.connect(MONGO_URI)
    .then(client => {
        const db = client.db(DB_NAME);
        collection = db.collection(COLLECTION_NAME);
        app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
            console.log(`Connected to MongoDB at ${MONGO_URI}`);
        });
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB', err);
    });

function generateShortcode(length = 6) {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < length; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

import type { Request, Response } from 'express';

app.post('/shorturls', async (req: Request, res: Response) => {
    try {
        const { url, validity, shortcode } = req.body;
        if (!url || typeof url !== 'string' || !/^https?:\/\/.+/.test(url)) {
            return res.status(400).json({ error: 'Invalid or missing URL' });
        }
        let validMinutes = typeof validity === 'number' && validity > 0 ? validity : 30;
        let code = shortcode && typeof shortcode === 'string' ? shortcode : generateShortcode();
        const exists = await collection.findOne({ shortcode: code });
        if (exists) {
            return res.status(409).json({ error: 'Shortcode already exists' });
        }
        const createdAt = new Date().toISOString();
        const expiry = new Date(Date.now() + validMinutes * 60000).toISOString();
        await collection.insertOne({ shortcode: code, url, expiry, createdAt, clicks: [] });
        res.status(201).json({ shortLink: `http://localhost:${PORT}/${code}`, expiry });
    } catch (err) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

app.get('/:shortcode', async (req, res) => {
    try {
        const { shortcode } = req.params;
        const entry = await collection.findOne({ shortcode });
        if (!entry) {
            return res.status(404).json({ error: 'Shortcode not found' });
        }
        if (new Date() > new Date(entry.expiry)) {
            return res.status(410).json({ error: 'Short link expired' });
        }
        await collection.updateOne(
            { shortcode },
            { $push: { clicks: { timestamp: new Date().toISOString(), referrer: req.get('referer') || '' } } }
        );
        res.redirect(entry.url);
    } catch (err) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

app.get('/shorturls/:shortcode', async (req, res) => {
    try {
        const { shortcode } = req.params;
        const entry = await collection.findOne({ shortcode });
        if (!entry) {
            return res.status(404).json({ error: 'Shortcode not found' });
        }
        res.json({
            url: entry.url,
            createdAt: entry.createdAt,
            expiry: entry.expiry,
            totalClicks: entry.clicks.length,
            clicks: entry.clicks
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// To run the server, use the following command:
// npx ts-node --loader ts-node/esm server.ts
