const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle, ChannelType, PermissionFlagsBits, StringSelectMenuBuilder, ComponentType } = require('discord.js');
const transcriptUtil = require('../utils/transcript');

class TicketHandler {
    async createGeneralTicket(interaction, client) {
        const problem = interaction.fields.getTextInputValue('problem_description');
        
        await this.createTicketChannel(interaction, client, 'general', {
            problem: problem
        });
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
        
        // Check if user already has an open ticket
        const existingTickets = client.db.getUserOpenTickets(interaction.user.id);
        if (existingTickets.length > 0) {
            return interaction.editReply({ 
                content: `❌ You already have an open ticket: <#${existingTickets[0].channel_id}>`, 
                ephemeral: true 
            });
        }
        
        const guild = interaction.guild;
        const ticketCategory = process.env.TICKET_CATEGORY_ID;
        
        // Create ticket channel
        const channelName = `🎫┃${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        
        const channel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
            parent: ticketCategory,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: interaction.user.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles]
                },
                {
                    id: client.user.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles]
                },
                {
                    id: process.env.STAFF_ROLE_ID,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles]
                }
            ]
        });
        
        // Save ticket to database
        const ticketTypeMap = {
            'general': 'General Support',
            'report': 'Player Report',
            'partner': 'Partnership Request'
        };
        
        const result = client.db.createTicket(channel.id, interaction.user.id, ticketTypeMap[type], formData);
        const ticketId = result.lastInsertRowid;
        
        // Store in memory
        client.activeTickets.set(channel.id, {
            userId: interaction.user.id,
            type: ticketTypeMap[type],
            claimedBy: null,
            ticketId: ticketId
        });
        
        // Create ticket embed
        let embedDescription = '';
        let embedColor = 0x5865F2;
        
        if (type === 'general') {
            embedColor = 0x5865F2;
            embedDescription = `**📋 Issue Description:**\n\`\`\`${formData.problem}\`\`\``;
        } else if (type === 'report') {
            embedColor = 0xED4245;
            embedDescription = `**🎮 Minecraft Username:** \`${formData.minecraftUsername}\`\n`;
            embedDescription += `**📝 Report Details:**\n\`\`\`${formData.reportDescription}\`\`\`\n`;
            embedDescription += `**📎 Proof Available:** ${formData.proofAvailable}`;
        } else if (type === 'partner') {
            embedColor = 0x57F287;
            embedDescription = `**👥 Active Members:** \`${formData.activeMembers}\`\n`;
            embedDescription += `**📋 Requirements:**\n\`\`\`${formData.requirements}\`\`\``;
        }
        
        const ticketEmbed = new EmbedBuilder()
            .setColor(embedColor)
            .setAuthor({ 
                name: `${ticketTypeMap[type]} - Ticket #${ticketId}`, 
                iconURL: interaction.user.displayAvatarURL({ dynamic: true }) 
            })
            .setDescription(
                `**👤 Created by:** ${interaction.user} (${interaction.user.tag})\n` +
                `**🆔 User ID:** \`${interaction.user.id}\`\n` +
                `**📅 Created:** <t:${Math.floor(Date.now() / 1000)}:R>\n\n` +
                `**━━━━━━━━━━━━━━━━━━━━**\n\n` +
                `${embedDescription}\n\n` +
                `**━━━━━━━━━━━━━━━━━━━━**\n\n` +
                `⏳ **Status:** Waiting for staff\n` +
                `🔒 **Claimed by:** Not claimed yet`
            )
            .setFooter({ text: `${interaction.guild.name} • Support System`, iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTimestamp();
        
        // Create control buttons with modern styling
        const claimButton = new ButtonBuilder()
            .setCustomId('claim_ticket')
            .setLabel('Claim')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('📌');
        
        const closeButton = new ButtonBuilder()
            .setCustomId('close_ticket')
            .setLabel('Close')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('🔒');
        
        const row = new ActionRowBuilder().addComponents(claimButton, closeButton);
        
        // Send ticket opening message
        const staffRole = guild.roles.cache.get(process.env.STAFF_ROLE_ID);
        await channel.send({
            content: `${staffRole} • New ticket from ${interaction.user}`,
            embeds: [ticketEmbed],
            components: [row]
        });
        
        await interaction.editReply({ 
            content: `✅ Ticket created successfully!\n📌 Your ticket: ${channel}`, 
            ephemeral: true 
        });
    }
    
    async handleClaim(interaction, client) {
        const channel = interaction.channel;
        const ticket = client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ This is not a valid ticket channel.', ephemeral: true });
        }
        
        if (ticket.claimed_by) {
            return interaction.reply({ 
                content: `❌ This ticket is already claimed by <@${ticket.claimed_by}>`, 
                ephemeral: true 
            });
        }
        
        // Check if user has staff role
        if (!interaction.member.roles.cache.has(process.env.STAFF_ROLE_ID)) {
            return interaction.reply({ content: '❌ Only staff members can claim tickets.', ephemeral: true });
        }
        
        // Claim the ticket
        client.db.claimTicket(channel.id, interaction.user.id);
        
        // Update memory
        const activeTicket = client.activeTickets.get(channel.id);
        if (activeTicket) {
            activeTicket.claimedBy = interaction.user.id;
            client.activeTickets.set(channel.id, activeTicket);
        }
        
        // Update ticket embed
        const messages = await channel.messages.fetch({ limit: 10 });
        const ticketMessage = messages.find(m => m.author.id === client.user.id && m.embeds.length > 0);
        
        if (ticketMessage) {
            const oldEmbed = ticketMessage.embeds[0];
            const newEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(0xFEE75C)
                .setDescription(oldEmbed.description.replace('🔒 **Claimed by:** Not claimed yet', `🔒 **Claimed by:** ${interaction.user}`).replace('⏳ **Status:** Waiting for staff', '🔄 **Status:** In Progress'));
            
            // Update buttons
            const claimButton = new ButtonBuilder()
                .setCustomId('claim_ticket')
                .setLabel('Claimed')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅')
                .setDisabled(true);
            
            const closeButton = new ButtonBuilder()
                .setCustomId('close_ticket')
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('🔒');
            
            const row = new ActionRowBuilder().addComponents(claimButton, closeButton);
            
            await ticketMessage.edit({ embeds: [newEmbed], components: [row] });
        }
        
        // Send claim confirmation
        const claimEmbed = new EmbedBuilder()
            .setColor(0x57F287)
            .setDescription(`✅ ${interaction.user} has claimed this ticket and will assist you shortly.`);
        
        await interaction.reply({ embeds: [claimEmbed] });
    }
    
    async handleClose(interaction, client) {
        const channel = interaction.channel;
        const ticket = client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ This is not a valid ticket channel.', ephemeral: true });
        }
        
        // Check permissions - only staff or ticket creator can close
        const isStaff = interaction.member.roles.cache.has(process.env.STAFF_ROLE_ID);
        const isCreator = interaction.user.id === ticket.user_id;
        
        if (!isStaff && !isCreator) {
            return interaction.reply({ content: '❌ You cannot close this ticket.', ephemeral: true });
        }
        
        // First ask about problem resolution
        const yesButton = new ButtonBuilder()
            .setCustomId('problem_solved_yes')
            .setLabel('Yes, Resolved')
            .setStyle(ButtonStyle.Success)
            .setEmoji('✅');
        
        const noButton = new ButtonBuilder()
            .setCustomId('problem_solved_no')
            .setLabel('No, Not Resolved')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('❌');
        
        const row = new ActionRowBuilder().addComponents(yesButton, noButton);
        
        const embed = new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle('🔒 Ticket Closure - Step 1/2')
            .setDescription('**Was the issue resolved successfully?**\n\nThis helps us track staff performance and improve our support quality.')
            .setFooter({ text: 'Select an option to continue' });
        
        await interaction.reply({
            embeds: [embed],
            components: [row]
        });
    }
    
    async handleProblemSolved(interaction, client, solved) {
        const channel = interaction.channel;
        const ticket = client.db.getTicketByChannel(channel.id);
        
        if (!ticket) {
            return interaction.reply({ content: '❌ Invalid ticket.', ephemeral: true });
        }
        
        // Only the staff member who claimed the ticket can mark as solved
        if (ticket.claimed_by && ticket.claimed_by !== interaction.user.id) {
            return interaction.reply({ 
                content: `❌ Only <@${ticket.claimed_by}> can mark this ticket as resolved.`, 
                ephemeral: true 
            });
        }
        
        // Store the resolution status for later use
        client.activeTickets.get(channel.id).problemSolved = solved;
        
        // Now ask about transcript
        const saveButton = new ButtonBuilder()
            .setCustomId('transcript_save')
            .setLabel('Save Transcript')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('💾');
        
        const deleteButton = new ButtonBuilder()
            .setCustomId('transcript_delete')
            .setLabel('Delete Transcript')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('🗑️');
        
        const row = new ActionRowBuilder().addComponents(saveButton, deleteButton);
        
        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('📝 Ticket Closure - Step 2/2')
            .setDescription('**Would you like to save the transcript of this ticket?**\n\n' +
                '💾 **Save** - Creates a permanent record for future reference\n' +
                '🗑️ **Delete** - No record will be kept (cannot be undone)')
            .setFooter({ text: 'Choose carefully - deletion is permanent' });
        
        await interaction.update({
            embeds: [embed],
            components: [row]
        });
        
        // Create a collector for the transcript choice
        const filter = i => i.user.id === interaction.user.id;
        const collector = channel.createMessageComponentCollector({ 
            filter, 
            time: 30000,
            max: 1 
        });
        
        collector.on('collect', async (i) => {
            if (i.customId === 'transcript_save') {
                await this.finalizeClosure(i, client, ticket, channel, true, solved);
            } else if (i.customId === 'transcript_delete') {
                await this.finalizeClosure(i, client, ticket, channel, false, solved);
            }
        });
        
        collector.on('end', async (collected, reason) => {
            if (reason === 'time') {
                // Default to saving transcript if no response
                await this.finalizeClosure(interaction, client, ticket, channel, true, solved);
            }
        });
    }
    
    async finalizeClosure(interaction, client, ticket, channel, saveTranscript, solved) {
        // Award points if solved and claimed
        if (solved && ticket.claimed_by) {
            client.db.addPoints(ticket.claimed_by, 1);
            const points = client.db.getStaffPoints(ticket.claimed_by);
            
            const pointsEmbed = new EmbedBuilder()
                .setColor(0x57F287)
                .setDescription(`🌟 <@${ticket.claimed_by}> earned **1 ticket point**!\n📊 **Total Points:** ${points}`);
            
            await channel.send({ embeds: [pointsEmbed] });
        }
        
        // Close the ticket in database
        client.db.closeTicket(channel.id, solved ? 1 : 0);
        client.activeTickets.delete(channel.id);
        
        // Handle transcript
        if (saveTranscript) {
            const processingEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setDescription('📄 Generating transcript... Please wait.');
            
            await interaction.update({ embeds: [processingEmbed], components: [] });
            
            // Generate and save transcript
            await transcriptUtil.generateTranscript(channel, ticket, client);
            
            const savedEmbed = new EmbedBuilder()
                .setColor(0x57F287)
                .setTitle('✅ Ticket Closed')
                .setDescription(
                    `**Closed by:** ${interaction.user}\n` +
                    `**Problem Solved:** ${solved ? 'Yes ✅' : 'No ❌'}\n` +
                    `**Transcript:** 💾 Saved for future reference\n\n` +
                    `*This channel will be deleted in 5 seconds...*`
                )
                .setTimestamp();
            
            await interaction.editReply({ embeds: [savedEmbed], components: [] });
        } else {
            const deletedEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('🗑️ Ticket Closed')
                .setDescription(
                    `**Closed by:** ${interaction.user}\n` +
                    `**Problem Solved:** ${solved ? 'Yes ✅' : 'No ❌'}\n` +
                    `**Transcript:** 🗑️ Deleted (no record kept)\n\n` +
                    `*This channel will be deleted in 5 seconds...*`
                )
                .setTimestamp();
            
            await interaction.update({ embeds: [deletedEmbed], components: [] });
        }
        
        // Delete channel after delay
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