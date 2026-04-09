const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');
const transcriptUtil = require('../utils/transcript');

class TicketHandler {
    async createGeneralTicket(interaction, client) {
        const problem = interaction.fields.getTextInputValue('problem_description');
        await this.createTicketChannel(interaction, client, 'general', { problem: problem });
    }
    
    async createReportTicket(interaction, client) {
        const minecraftUsername = interaction.fields.getTextInputValue('minecraft_username');
        const reportDescription = interaction.fields.getTextInputValue('report_description');
        const proofAvailable = interaction.fields.getTextInputValue('proof_available');
        await this.createTicketChannel(interaction, client, 'report', {
            minecraftUsername: minecraftUsername,
            reportDescription: reportDescription,
            proofAvailable: proofAvailable
        });
    }
    
    async createPartnerTicket(interaction, client) {
        const activeMembers = interaction.fields.getTextInputValue('active_members');
        const requirements = interaction.fields.getTextInputValue('partnership_requirements');
        await this.createTicketChannel(interaction, client, 'partner', {
            activeMembers: activeMembers,
            requirements: requirements
        });
    }
    
    async createTicketChannel(interaction, client, type, formData) {
        await interaction.deferReply({ ephemeral: true });
        
        const existingTickets = await client.db.getUserOpenTickets(interaction.user.id);
        if (existingTickets.length > 0) {
            return interaction.editReply({ 
                content: `❌ You already have an open ticket: <#${existingTickets[0].channel_id}>`, 
                ephemeral: true 
            });
        }
        
        const guild = interaction.guild;
        const ticketCategory = process.env.TICKET_CATEGORY_ID;
        const channelName = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        
        const channel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
            parent: ticketCategory,
            permissionOverwrites: [
                { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
                { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles] },
                { id: process.env.STAFF_ROLE_ID, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] }
            ]
        });
        
        const ticketTypeMap = {
            'general': 'General Support',
            'report': 'Player Report',
            'partner': 'Partnership Request'
        };
        
        const result = await client.db.createTicket(channel.id, interaction.user.id, ticketTypeMap[type], formData);
        const ticketId = result.lastInsertRowid;
        
        client.activeTickets.set(channel.id, {
            userId: interaction.user.id,
            type: ticketTypeMap[type],
            claimedBy: null,
            ticketId: ticketId
        });
        
        const embedColor = type === 'general' ? 0x5865F2 : type === 'report' ? 0xED4245 : 0x57F287;
        
        const ticketEmbed = new EmbedBuilder()
            .setColor(embedColor)
            .setAuthor({ 
                name: 'Zura Network', 
                iconURL: interaction.guild.iconURL({ dynamic: true }) 
            })
            .setTitle(`${ticketTypeMap[type]} Ticket`)
            .setDescription(`**Created by:** ${interaction.user}\n**Ticket ID:** \`${ticketId}\`\n**Status:** ⏳ Waiting for staff`)
            .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTimestamp();
        
        if (type === 'general') {
            ticketEmbed.addFields({ name: '📋 Problem Description', value: formData.problem });
        } else if (type === 'report') {
            ticketEmbed.addFields(
                { name: '🎮 Minecraft Username', value: formData.minecraftUsername, inline: true },
                { name: '📎 Proof Available', value: formData.proofAvailable, inline: true },
                { name: '📝 Report Details', value: formData.reportDescription }
            );
        } else if (type === 'partner') {
            ticketEmbed.addFields(
                { name: '👥 Active Members', value: formData.activeMembers, inline: true },
                { name: '📋 Partnership Requirements', value: formData.requirements }
            );
        }
        
        const claimButton = new ButtonBuilder()
            .setCustomId('claim_ticket')
            .setLabel('Claim Ticket')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('📌');
        
        const closeButton = new ButtonBuilder()
            .setCustomId('close_ticket')
            .setLabel('Close Ticket')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('🔒');
        
        const row = new ActionRowBuilder().addComponents(claimButton, closeButton);
        
        const staffRole = guild.roles.cache.get(process.env.STAFF_ROLE_ID);
        await channel.send({
            content: `${staffRole}`,
            embeds: [ticketEmbed],
            components: [row]
        });
        
        await interaction.editReply({ 
            content: `✅ Your ticket has been created: ${channel}`, 
            ephemeral: true 
        });
    }
    
    async handleClaim(interaction, client) {
        const channel = interaction.channel;
        const ticket = await client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ This is not a valid ticket channel.', ephemeral: true });
        }
        
        if (ticket.claimed_by) {
            return interaction.reply({ 
                content: `❌ This ticket is already claimed by <@${ticket.claimed_by}>`, 
                ephemeral: true 
            });
        }
        
        if (!interaction.member.roles.cache.has(process.env.STAFF_ROLE_ID)) {
            return interaction.reply({ content: '❌ Only staff members can claim tickets.', ephemeral: true });
        }
        
        await client.db.claimTicket(channel.id, interaction.user.id);
        
        const activeTicket = client.activeTickets.get(channel.id);
        if (activeTicket) {
            activeTicket.claimedBy = interaction.user.id;
            client.activeTickets.set(channel.id, activeTicket);
        }
        
        const messages = await channel.messages.fetch({ limit: 10 });
        const ticketMessage = messages.find(m => m.author.id === client.user.id && m.embeds.length > 0);
        
        if (ticketMessage) {
            const oldEmbed = ticketMessage.embeds[0];
            const newEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(0xFEE75C)
                .setDescription(oldEmbed.description.replace('⏳ Waiting for staff', `✅ Claimed by ${interaction.user}`));
            
            const claimButton = new ButtonBuilder()
                .setCustomId('claim_ticket')
                .setLabel('Claimed')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅')
                .setDisabled(true);
            
            const closeButton = new ButtonBuilder()
                .setCustomId('close_ticket')
                .setLabel('Close Ticket')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('🔒');
            
            const row = new ActionRowBuilder().addComponents(claimButton, closeButton);
            
            await ticketMessage.edit({ embeds: [newEmbed], components: [row] });
        }
        
        const claimEmbed = new EmbedBuilder()
            .setColor(0x57F287)
            .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setDescription(`✅ ${interaction.user} has claimed this ticket and will assist you shortly.`)
            .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) });
        
        await interaction.reply({ embeds: [claimEmbed] });
    }
    
    async handleClose(interaction, client) {
        const channel = interaction.channel;
        const ticket = await client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ This is not a valid ticket channel.', ephemeral: true });
        }
        
        const isStaff = interaction.member.roles.cache.has(process.env.STAFF_ROLE_ID);
        const isCreator = interaction.user.id === ticket.user_id;
        
        if (!isStaff && !isCreator) {
            return interaction.reply({ content: '❌ You cannot close this ticket.', ephemeral: true });
        }
        
        const closeEmbed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTitle('🔒 Close Ticket')
            .setDescription('Was the problem solved?')
            .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) });
        
        const yesButton = new ButtonBuilder()
            .setCustomId('problem_solved_yes')
            .setLabel('Yes')
            .setStyle(ButtonStyle.Success)
            .setEmoji('✅');
        
        const noButton = new ButtonBuilder()
            .setCustomId('problem_solved_no')
            .setLabel('No')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('❌');
        
        const row = new ActionRowBuilder().addComponents(yesButton, noButton);
        
        await interaction.reply({
            embeds: [closeEmbed],
            components: [row]
        });
    }
    
    async handleProblemSolved(interaction, client, solved) {
        const channel = interaction.channel;
        const ticket = await client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ Invalid ticket.', ephemeral: true });
        }
        
        if (ticket.claimed_by && ticket.claimed_by !== interaction.user.id) {
            return interaction.reply({ 
                content: `❌ Only <@${ticket.claimed_by}> can mark this ticket as resolved.`, 
                ephemeral: true 
            });
        }
        
        if (!client.activeTickets.has(channel.id)) {
            client.activeTickets.set(channel.id, {});
        }
        client.activeTickets.get(channel.id).problemSolved = solved;
        
        const transcriptEmbed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTitle('📝 Save Transcript')
            .setDescription('Would you like to save the transcript of this ticket?\n\n💾 **Save** - Keep a record for future reference\n🗑️ **Delete** - No record will be kept')
            .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) });
        
        const saveButton = new ButtonBuilder()
            .setCustomId('transcript_save')
            .setLabel('Save')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('💾');
        
        const deleteButton = new ButtonBuilder()
            .setCustomId('transcript_delete')
            .setLabel('Delete')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('🗑️');
        
        const row = new ActionRowBuilder().addComponents(saveButton, deleteButton);
        
        await interaction.update({
            embeds: [transcriptEmbed],
            components: [row]
        });
        
        const filter = i => i.user.id === interaction.user.id;
        const collector = channel.createMessageComponentCollector({ filter, time: 30000, max: 1 });
        
        collector.on('collect', async (i) => {
            if (i.customId === 'transcript_save') {
                await this.finalizeClosure(i, client, ticket, channel, true, solved);
            } else if (i.customId === 'transcript_delete') {
                await this.finalizeClosure(i, client, ticket, channel, false, solved);
            }
        });
        
        collector.on('end', async (collected, reason) => {
            if (reason === 'time') {
                await this.finalizeClosure(interaction, client, ticket, channel, true, solved);
            }
        });
    }
    
    async finalizeClosure(interaction, client, ticket, channel, saveTranscript, solved) {
        if (solved && ticket.claimed_by) {
            await client.db.addPoints(ticket.claimed_by, 1);
            const points = await client.db.getStaffPoints(ticket.claimed_by);
            
            const pointsEmbed = new EmbedBuilder()
                .setColor(0x57F287)
                .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
                .setDescription(`🌟 <@${ticket.claimed_by}> earned **1 ticket point**!\n📊 **Total Points:** ${points}`)
                .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) });
            
            await channel.send({ embeds: [pointsEmbed] });
        }
        
        await client.db.closeTicket(channel.id, solved ? 1 : 0);
        client.activeTickets.delete(channel.id);
        
        if (saveTranscript) {
            await interaction.update({ 
                content: '📄 Generating transcript...', 
                embeds: [], 
                components: [] 
            });
            await transcriptUtil.generateTranscript(channel, ticket, client);
            
            const savedEmbed = new EmbedBuilder()
                .setColor(0x57F287)
                .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
                .setTitle('✅ Ticket Closed')
                .setDescription(`**Closed by:** ${interaction.user}\n**Problem Solved:** ${solved ? 'Yes ✅' : 'No ❌'}\n**Transcript:** 💾 Saved\n\n*Channel will be deleted in 5 seconds...*`)
                .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) })
                .setTimestamp();
            
            await interaction.editReply({ embeds: [savedEmbed], components: [] });
        } else {
            const deletedEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setAuthor({ name: 'Zura Network', iconURL: interaction.guild.iconURL({ dynamic: true }) })
                .setTitle('✅ Ticket Closed')
                .setDescription(`**Closed by:** ${interaction.user}\n**Problem Solved:** ${solved ? 'Yes ✅' : 'No ❌'}\n**Transcript:** 🗑️ Deleted\n\n*Channel will be deleted in 5 seconds...*`)
                .setFooter({ text: 'Zura Network • Support System', iconURL: interaction.guild.iconURL({ dynamic: true }) })
                .setTimestamp();
            
            await interaction.update({ embeds: [deletedEmbed], components: [] });
        }
        
        setTimeout(async () => {
            try {
                await channel.delete();
            } catch (error) {
                console.error('Error deleting channel:', error);
            }
        }, 5000);
    }
}

module.exports = {
    ticketHandler: new TicketHandler()
};