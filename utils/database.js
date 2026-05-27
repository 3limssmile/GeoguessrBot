const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema({
    _id: { type: String, required: true }, // discord user ID
    discordTag: { type: String, required: true },
    ggNick: { type: String, required: true },
    ggProfile: { type: String, required: false },
    teamPreference: { type: String },
    status: { type: String, default: 'pending' },
    hasTeam: { type: Boolean, default: false },
    teamId: { type: String, default: null }
});

const Player = mongoose.model('Player', playerSchema);

async function getPlayers() {
    try {
        return await Player.find({});
    } catch (e) {
        console.error('Błąd podczas pobierania listy graczy z bazy:', e);
        return [];
    }
}

async function getPlayer(userId) {
    try {
        return await Player.findById(userId);
    } catch (e) {
        console.error('Błąd podczas pobierania gracza z bazy:', e);
        return null;
    }
}

async function savePlayer(userId, playerData) {
    try {
        const dataToSave = { ...playerData, _id: userId };
        await Player.findByIdAndUpdate(userId, dataToSave, { upsert: true, new: true });
    } catch (e) {
        console.error('Błąd podczas zapisu gracza do bazy:', e);
    }
}

async function updatePlayerStatus(userId, status) {
    try {
        await Player.findByIdAndUpdate(userId, { status: status });
    } catch (e) {
        console.error('Błąd podczas aktualizacji statusu gracza:', e);
    }
}

module.exports = {
    getPlayers,
    getPlayer,
    savePlayer,
    updatePlayerStatus,
    Player
};
