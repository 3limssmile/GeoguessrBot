import { config } from 'dotenv';
config();

import { Client, GatewayIntentBits } from 'discord.js';
import * as fs from 'fs';
import * as path from 'path';
import mongoose from 'mongoose';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers
    ]
});

const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.ts') || file.endsWith('.js'));

for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const event = require(filePath).default || require(filePath);
    
    if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
    } else {
        client.on(event.name, (...args) => event.execute(...args, client));
    }
}

const mongoUri = process.env.MONGODB;
if (!mongoUri) {
    console.error('Brak zmiennej MONGODB w pliku .env!');
    process.exit(1);
}

const botToken = process.env.BOT_TOKEN;
if (!botToken) {
    console.error('Brak zmiennej BOT_TOKEN w pliku .env!');
    process.exit(1);
}

mongoose.connect(mongoUri)
    .then(() => {
        console.log('Połączono z bazą MongoDB.');
        client.login(botToken);
    })
    .catch(err => console.error('Błąd połączenia z MongoDB:', err));
