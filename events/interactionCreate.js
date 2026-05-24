const { Events, ActionRowBuilder, UserSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const db = require('../utils/database.js');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {
        if (interaction.isButton()) {
            // just looking button
            if (interaction.customId === 'just_looking') {
                const roleId = process.env.ROLE_WIDZ_ID;
                if (!interaction.member.roles.cache.has(roleId)) {
                    await interaction.member.roles.add(roleId);
                    await interaction.reply({ content: 'Nadano rolę Widza! 👀', flags: MessageFlags.Ephemeral });
                } else {
                    await interaction.reply({ content: 'Jesteś już widzem.', flags: MessageFlags.Ephemeral });
                }
                return;
            }

            // registration buttons
            if (interaction.customId === 'apply_tournament' || interaction.customId === 'apply_tournament_viewer') {
                const player = await db.getPlayer(interaction.user.id);
                if (player && player.status === 'pending') {
                    return interaction.reply({ content: 'Twoje zgłoszenie oczekuje na weryfikację przez organizatorów.', flags: MessageFlags.Ephemeral });
                }
                if (interaction.member.roles.cache.has(process.env.ROLE_UCZESTNIK_ID)) {
                    return interaction.reply({ content: 'Posiadasz już status uczestnika.', flags: MessageFlags.Ephemeral });
                }

                const userSelect = new UserSelectMenuBuilder()
                    .setCustomId('tournament_partner_select')
                    .setPlaceholder('Wybierz swojego partnera z listy...')
                    .setMinValues(1)
                    .setMaxValues(1);

                const row = new ActionRowBuilder().addComponents(userSelect);

                await interaction.reply({
                    content: 'ETAP 1: Wskaż swojego partnera. Jeśli nie preferujesz żadnego partnera, wybierz **siebie** z listy.',
                    components: [row],
                    flags: MessageFlags.Ephemeral
                });
                return;
            }

            // mod panel buttons
            if (interaction.customId.startsWith('accept_') || interaction.customId.startsWith('reject_')) {
                const parts = interaction.customId.split('_');
                const action = parts[0];
                const userId = parts[1];

                const player = await db.getPlayer(userId);
                if (!player) {
                    return interaction.reply({ content: 'Nie znaleziono takiego gracza w bazie.', flags: MessageFlags.Ephemeral });
                }

                if (action === 'accept') {
                    const member = await interaction.guild.members.fetch(userId).catch(() => null);
                    if (member) {
                        await member.roles.add(process.env.ROLE_UCZESTNIK_ID);

                        if (member.roles.cache.has(process.env.ROLE_WIDZ_ID)) {
                            await member.roles.remove(process.env.ROLE_WIDZ_ID);
                        }
                        
                        await db.updatePlayerStatus(userId, 'accepted');
                        await member.send('Twoje zgłoszenie do turnieju zostało zaakceptowane! 🥳').catch(() => {});

                        const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
                            .setColor('Green')
                            .addFields({ name: 'Status', value: `✅ Zaakceptowane przez: ${interaction.user.tag}` });
                        
                        await interaction.update({ embeds: [updatedEmbed], components: [] });
                    }
                } else if (action === 'reject') {
                    await db.updatePlayerStatus(userId, 'rejected');
                    const member = await interaction.guild.members.fetch(userId).catch(() => null);
                    if (member) {
                        await member.send(`Twoje zgłoszenie zostało odrzucone. 🙁`).catch(() => {});
                    }
                    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
                        .setColor('Red')
                        .addFields({ name: 'Status', value: `❌ Odrzucone przez: ${interaction.user.tag}` });
                    await interaction.update({ embeds: [updatedEmbed], components: [] });
                }
            }
        }

        // etap 1
        if (interaction.isUserSelectMenu()) {
            if (interaction.customId === 'tournament_partner_select') {
                const selectedPartnerId = interaction.values[0];
                let preference = selectedPartnerId;

                if (selectedPartnerId === interaction.user.id) {
                    preference = 'Brak';
                }

                const modal = new ModalBuilder()
                    .setCustomId(`registration_modal_${preference}`)
                    .setTitle('ETAP 2: Podaj dane do rejestracji');

                const ggNickInput = new TextInputBuilder()
                    .setCustomId('ggNick')
                    .setLabel('Twój nick z Geoguessr')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                    .setPlaceholder('np. elimssmile');

                const ggProfileInput = new TextInputBuilder()
                    .setCustomId('ggProfile')
                    .setLabel('Link do profilu Geoguessr')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                    .setPlaceholder('np. https://www.geoguessr.com/user/65d7b709c2084279cf34b44e');

                modal.addComponents(
                    new ActionRowBuilder().addComponents(ggNickInput),
                    new ActionRowBuilder().addComponents(ggProfileInput)
                );

                await interaction.showModal(modal);
                // usuwanie wiadomosci etapowych (nie dziala)
                await interaction.message.delete().catch(() => {});
            }
        }

        // formularz etap 2
        if (interaction.isModalSubmit()) {
            if (interaction.customId.startsWith('registration_modal_')) {
                const preference = interaction.customId.replace('registration_modal_', '');
                const ggNick = interaction.fields.getTextInputValue('ggNick');
                const ggProfile = interaction.fields.getTextInputValue('ggProfile');

                if (!ggProfile.startsWith('https://www.geoguessr.com/user/') && !ggProfile.startsWith('https://geoguessr.com/user/')) {
                    return interaction.reply({ content: 'Podany link do profilu jest niepoprawny! (musi zaczynać się od https://www.geoguessr.com/user/).', flags: MessageFlags.Ephemeral });
                }

                await db.savePlayer(interaction.user.id, {
                    discordTag: interaction.user.tag,
                    ggNick: ggNick,
                    ggProfile: ggProfile,
                    teamPreference: preference,
                    status: 'pending',
                    hasTeam: false,
                    teamId: null
                });

                await interaction.reply({ content: 'Twoje zgłoszenie zostało wysłane do organizatorów!', flags: MessageFlags.Ephemeral });


                // modal
                const modChannel = await client.channels.fetch(process.env.CHANNEL_PANEL_MODERATORA_ID).catch(() => null);
                if (modChannel) {
                    let prefText = preference === 'Brak' ? 'Brak' : `<@${preference}>`;
                    const modEmbed = new EmbedBuilder()
                        .setTitle(`📥 NOWE ZGŁOSZENIE: ${interaction.user.tag}`)
                        .setColor('Blue')
                        .addFields(
                            { name: 'Konto Discord', value: `<@${interaction.user.id}> (ID: ${interaction.user.id})` },
                            { name: 'Nick Geoguessr', value: ggNick },
                            { name: 'Link do profilu', value: ggProfile },
                            { name: 'Preferencja drużyny', value: prefText }
                        );

                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`accept_${interaction.user.id}`).setLabel('Akceptuj').setStyle(ButtonStyle.Success),
                        new ButtonBuilder().setCustomId(`reject_${interaction.user.id}`).setLabel('Odrzuć').setStyle(ButtonStyle.Danger)
                    );

                    await modChannel.send({ content: '<@&1498350253793874172>', embeds: [modEmbed], components: [row] });
                }
            }
        }
    }
};
