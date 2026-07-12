import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IPlayer {
    _id: string; // discord user ID
    discordTag: string;
    ggNick: string;
    ggProfile?: string;
    teamPreference?: string;
    status: string;
    hasTeam: boolean;
    teamId: string | null;
}

const playerSchema: Schema = new mongoose.Schema({
    _id: { type: String, required: true },
    discordTag: { type: String, required: true },
    ggNick: { type: String, required: true },
    ggProfile: { type: String, required: false },
    teamPreference: { type: String },
    status: { type: String, default: 'pending' },
    hasTeam: { type: Boolean, default: false },
    teamId: { type: String, default: null }
});

export const Player: Model<IPlayer> = mongoose.model<IPlayer>('Player', playerSchema);

export async function getPlayers(): Promise<IPlayer[]> {
    try {
        return await Player.find({});
    } catch (e) {
        console.error('Błąd podczas pobierania listy graczy z bazy:', e);
        return [];
    }
}

export async function getPlayer(userId: string): Promise<IPlayer | null> {
    try {
        return await Player.findById(userId);
    } catch (e) {
        console.error('Błąd podczas pobierania gracza z bazy:', e);
        return null;
    }
}

export async function savePlayer(userId: string, playerData: Partial<IPlayer>): Promise<void> {
    try {
        const dataToSave = { ...playerData, _id: userId };
        await Player.findByIdAndUpdate(userId, dataToSave, { upsert: true, returnDocument: 'after' });
    } catch (e) {
        console.error('Błąd podczas zapisu gracza do bazy:', e);
    }
}

export async function updatePlayerStatus(userId: string, status: string): Promise<void> {
    try {
        await Player.findByIdAndUpdate(userId, { status: status });
    } catch (e) {
        console.error('Błąd podczas aktualizacji statusu gracza:', e);
    }
}
