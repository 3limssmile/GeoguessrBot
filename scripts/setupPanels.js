require('dotenv').config();
const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

client.once('ready', async () => {
    console.log(`Zalogowano jako ${client.user.tag}`);

    try {
        // PANEL 1 (Dla nowych)
        const channelNowi = await client.channels.fetch(process.env.CHANNEL_ZAPISY_ID);
        if (channelNowi) {
            const embedNowi = new EmbedBuilder()
                .setTitle('🌎 Witamy na turnieju GeoGuessr!')
                .setDescription('Kliknij poniżej, aby się zapisać, lub jeśli chcesz tylko poobserwować zmagania, wybierz rolę widza.')
                .setColor('#2b2d31');

            const rowNowi = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('apply_tournament')
                        .setLabel('Aplikuj do turnieju 📍')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('just_looking')
                        .setLabel('Tylko się rozglądam 👀')
                        .setStyle(ButtonStyle.Secondary)
                );

            await channelNowi.send({ embeds: [embedNowi], components: [rowNowi] });
            console.log('Wysłano PANEL 1 na kanał nowych.');
        } else {
            console.log('Nie znaleziono kanału PANEL 1 (CHANNEL_ZAPISY_ID)');
        }

        // PANEL 2 (Dla widzów)
        const channelWidzowie = await client.channels.fetch(process.env.CHANNEL_WIDZOWIE_ID);
        if (channelWidzowie) {
            const embedWidzowie = new EmbedBuilder()
                .setTitle('Zmieniłeś zdanie? 📍')
                .setDescription('Jeśli posiadasz rolę widza, ale jednak chciałbyś wziąć udział w turnieju, kliknij poniższy przycisk.')
                .setColor('#2b2d31');

            const rowWidzowie = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('apply_tournament_viewer')
                        .setLabel('Aplikuj do turnieju 📍')
                        .setStyle(ButtonStyle.Success)
                );

            await channelWidzowie.send({ embeds: [embedWidzowie], components: [rowWidzowie] });
            console.log('Wysłano PANEL 2 na kanał widzów.');
        } else {
            console.log('Nie znaleziono kanału PANEL 2 (CHANNEL_WIDZOWIE_ID)');
        }
    } catch (error) {
        console.error('Błąd podczas ustawiania paneli:', error);
    }

    client.destroy();
});

client.login(process.env.BOT_TOKEN);
