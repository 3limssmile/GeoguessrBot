import {
    Events,
    ActionRowBuilder,
    UserSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    Client,
    Interaction,
    GuildMember,
    TextChannel,
    ButtonInteraction,
    UserSelectMenuInteraction,
    ModalSubmitInteraction
} from 'discord.js';
import * as db from '../utils/database';

export default {
    name: Events.InteractionCreate,
    async execute(interaction: Interaction, client: Client) {
        if (interaction.isButton()) {
            const btnInteraction = interaction as ButtonInteraction;

            // just looking button
            if (btnInteraction.customId === 'just_looking') {
                const roleId = process.env.ROLE_WIDZ_ID;
                if (!roleId) return;

                const member = btnInteraction.member as GuildMember;

                if (!member.roles.cache.has(roleId)) {
                    await member.roles.add(roleId);
                    await btnInteraction.reply({ content: 'Nadano rolę Widza! 👀', flags: MessageFlags.Ephemeral });
                } else {
                    await btnInteraction.reply({ content: 'Jesteś już widzem.', flags: MessageFlags.Ephemeral });
                }
                return;
            }

            // registration buttons
            if (btnInteraction.customId === 'apply_tournament' || btnInteraction.customId === 'apply_tournament_viewer') {
                const player = await db.getPlayer(btnInteraction.user.id);
                if (player && player.status === 'pending') {
                    return btnInteraction.reply({ content: 'Twoje zgłoszenie oczekuje na weryfikację przez organizatorów.', flags: MessageFlags.Ephemeral });
                }

                const member = btnInteraction.member as GuildMember;
                const participantRoleId = process.env.ROLE_UCZESTNIK_ID;

                if (participantRoleId && member.roles.cache.has(participantRoleId)) {
                    return btnInteraction.reply({ content: 'Posiadasz już status uczestnika.', flags: MessageFlags.Ephemeral });
                }

                const userSelect = new UserSelectMenuBuilder()
                    .setCustomId('tournament_partner_select')
                    .setPlaceholder('Wybierz swojego partnera z listy...')
                    .setMinValues(1)
                    .setMaxValues(1);

                const row = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userSelect);

                await btnInteraction.reply({
                    content: 'ETAP 1: Wskaż swojego partnera. Jeśli nie preferujesz żadnego partnera, wybierz **siebie** z listy.',
                    components: [row],
                    flags: MessageFlags.Ephemeral
                });
                return;
            }

            // mod panel buttons
            if (btnInteraction.customId.startsWith('accept_') || btnInteraction.customId.startsWith('reject_')) {
                const parts = btnInteraction.customId.split('_');
                const action = parts[0];
                const userId = parts[1];

                const player = await db.getPlayer(userId);
                if (!player) {
                    return btnInteraction.reply({ content: 'Nie znaleziono takiego gracza w bazie.', flags: MessageFlags.Ephemeral });
                }

                if (action === 'accept') {
                    const member = await btnInteraction.guild?.members.fetch(userId).catch(() => null);
                    if (member) {
                        const participantRoleId = process.env.ROLE_UCZESTNIK_ID;
                        const viewerRoleId = process.env.ROLE_WIDZ_ID;

                        if (participantRoleId) await member.roles.add(participantRoleId);
                        if (viewerRoleId && member.roles.cache.has(viewerRoleId)) {
                            await member.roles.remove(viewerRoleId);
                        }

                        await db.updatePlayerStatus(userId, 'accepted');
                        await member.send('Twoje zgłoszenie do turnieju zostało zaakceptowane! 🥳').catch(() => { });

                        const embed = btnInteraction.message.embeds[0];
                        if (embed) {
                            const updatedEmbed = EmbedBuilder.from(embed)
                                .setColor('Green')
                                .addFields({ name: 'Status', value: `✅ Zaakceptowane przez: ${btnInteraction.user.tag}` });
                            await btnInteraction.update({ embeds: [updatedEmbed], components: [] });
                        }
                    }
                } else if (action === 'reject') {
                    await db.updatePlayerStatus(userId, 'rejected');
                    const member = await btnInteraction.guild?.members.fetch(userId).catch(() => null);
                    if (member) {
                        await member.send(`Twoje zgłoszenie zostało odrzucone. 🙁`).catch(() => { });
                    }

                    const embed = btnInteraction.message.embeds[0];
                    if (embed) {
                        const updatedEmbed = EmbedBuilder.from(embed)
                            .setColor('Red')
                            .addFields({ name: 'Status', value: `❌ Odrzucone przez: ${btnInteraction.user.tag}` });
                        await btnInteraction.update({ embeds: [updatedEmbed], components: [] });
                    }
                }
            }
        }

        // etap 1
        if (interaction.isUserSelectMenu()) {
            const selectInteraction = interaction as UserSelectMenuInteraction;

            if (selectInteraction.customId === 'tournament_partner_select') {
                const selectedPartnerId = selectInteraction.values[0];
                let preference = selectedPartnerId;

                if (selectedPartnerId === selectInteraction.user.id) {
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
                    .setRequired(false)
                    .setPlaceholder('np. https://www.geoguessr.com/user/65d7b709c2084279cf34b44e');

                modal.addComponents(
                    new ActionRowBuilder<TextInputBuilder>().addComponents(ggNickInput),
                    new ActionRowBuilder<TextInputBuilder>().addComponents(ggProfileInput)
                );

                await selectInteraction.showModal(modal);
            }
        }

        // modal submission - 2nd step
        if (interaction.isModalSubmit()) {
            const modalInteraction = interaction as ModalSubmitInteraction;

            if (modalInteraction.customId.startsWith('registration_modal_')) {
                const preference = modalInteraction.customId.replace('registration_modal_', '');
                const ggNick = modalInteraction.fields.getTextInputValue('ggNick');
                const ggProfile = modalInteraction.fields.getTextInputValue('ggProfile') || '';

                if (ggProfile && !ggProfile.startsWith('https://www.geoguessr.com/user/') && !ggProfile.startsWith('https://geoguessr.com/user/')) {
                    return modalInteraction.reply({ content: 'Podany link do profilu jest niepoprawny! (musi zaczynać się od https://www.geoguessr.com/user/).', flags: MessageFlags.Ephemeral });
                }

                await db.savePlayer(modalInteraction.user.id, {
                    discordTag: modalInteraction.user.tag,
                    ggNick: ggNick,
                    ggProfile: ggProfile,
                    teamPreference: preference,
                    status: 'pending',
                    hasTeam: false,
                    teamId: null
                });

                await modalInteraction.reply({ content: 'Twoje zgłoszenie zostało wysłane do organizatorów!', flags: MessageFlags.Ephemeral });

                // modal -> send to mod channel
                const modChannelId = process.env.CHANNEL_PANEL_MODERATORA_ID;
                if (modChannelId) {
                    const modChannel = await client.channels.fetch(modChannelId).catch(() => null) as TextChannel | null;
                    if (modChannel) {
                        let prefText = preference === 'Brak' ? 'Brak' : `<@${preference}>`;
                        const modEmbed = new EmbedBuilder()
                            .setTitle(`📥 NOWE ZGŁOSZENIE: ${modalInteraction.user.tag}`)
                            .setColor('Blue')
                            .addFields(
                                { name: 'Konto Discord', value: `<@${modalInteraction.user.id}> (ID: ${modalInteraction.user.id})` },
                                { name: 'Nick Geoguessr', value: ggNick },
                                { name: 'Link do profilu', value: ggProfile || 'Brak' },
                                { name: 'Preferencja drużyny', value: prefText }
                            );

                        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
                            new ButtonBuilder().setCustomId(`accept_${modalInteraction.user.id}`).setLabel('Akceptuj').setStyle(ButtonStyle.Success),
                            new ButtonBuilder().setCustomId(`reject_${modalInteraction.user.id}`).setLabel('Odrzuć').setStyle(ButtonStyle.Danger)
                        );

                        await modChannel.send({ content: '<@&1498350253793874172>', embeds: [modEmbed], components: [row] });
                    }
                }
            }
        }
    }
};
